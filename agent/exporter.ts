// Tool 2 — quote & design exporter. Runs only after the owner approves.
// Produces the customer quote package: parts list with store links (CSV),
// wiring schematic (SVG + CSV), starter code, a formatted cost report (HTML),
// and one ZIP holding all of them.

import zlib from 'node:zlib';
import { getDesign, recordVerification, type AgentRun } from './orchestrator.ts';
import { chassisStl } from './mechanical.ts';
import type { Connection, Wiring } from './engine.ts';

export interface ExportFile {
  filename: string;
  contentType: string;
  body: Buffer;
}

export const EXPORT_KINDS = ['quote-csv', 'wiring-svg', 'wiring-csv', 'code', 'chassis-stl', 'report-html', 'package-zip'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'robot';
}

function baseName(run: AgentRun): string {
  return `albayraq-${slug(run.robot_name)}-${run.id.slice(0, 8)}`;
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const escapeHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export function quoteCsv(run: AgentRun): string {
  const rows: unknown[][] = [
    ['#', 'Role', 'Part', 'Model', 'Qty to buy', 'Unit JOD', 'Line JOD', 'Store', 'Price source', 'Stock', 'Link'],
  ];
  run.items.forEach((item, idx) => {
    rows.push([
      idx + 1,
      item.role,
      item.name,
      item.model,
      item.purchase_quantity,
      item.unit_jod.toFixed(2),
      item.line_jod.toFixed(2),
      item.owned ? 'Customer-owned' : item.offer?.label ?? '',
      item.price_source,
      item.offer?.availability ?? '',
      item.offer?.product_url ?? '',
    ]);
  });
  rows.push([]);
  rows.push(['', '', 'Total (JOD)', '', '', '', run.totals.parts_jod.toFixed(2)]);
  rows.push(['', '', 'Budget (JOD)', '', '', '', (run.budget_jod ?? 0).toFixed(2)]);
  rows.push(['', '', 'Headroom (JOD)', '', '', '', run.totals.headroom_jod.toFixed(2)]);
  rows.push([]);
  rows.push(['', '', `Approved by the shop owner on ${run.approval?.at ?? '—'}. Prices are estimates until confirmed with each store. No order has been placed.`]);
  // BOM so Excel opens Arabic text correctly.
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function wiringCsv(wiring: Wiring): string {
  const rows: unknown[][] = [['Net', 'From', 'From pin', 'To', 'To pin', 'Kind', 'Note']];
  for (const c of wiring.connections) rows.push([c.net, c.from_ref, c.from_pin, c.to_ref, c.to_pin, c.kind, c.note ?? '']);
  rows.push([]);
  rows.push(['Pin map']);
  for (const [k, v] of Object.entries(wiring.pin_map)) rows.push([k, v]);
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const KIND_COLOR: Record<Connection['kind'], string> = {
  power: '#d9480f',
  ground: '#495057',
  signal: '#1c7ed6',
  bus: '#7048e8',
  motor: '#e67700',
};

/** Pin-level block schematic: every box lists the pins that are wired. */
export function wiringSvg(run: AgentRun, wiring: Wiring): string {
  const label = new Map(wiring.nodes.map((n) => [n.ref, n]));
  if (wiring.connections.some((c) => c.from_ref === 'F1' || c.to_ref === 'F1')) {
    label.set('F1', { ref: 'F1', role: 'fuse', label: 'Inline fuse 3–5 A', model: 'FUSE' });
  }
  const pinsOf = new Map<string, string[]>();
  const addPin = (ref: string, pin: string) => {
    const list = pinsOf.get(ref) ?? [];
    if (!list.includes(pin)) list.push(pin);
    pinsOf.set(ref, list);
  };
  for (const c of wiring.connections) {
    addPin(c.from_ref, c.from_pin);
    addPin(c.to_ref, c.to_pin);
  }

  const column = (ref: string): number => {
    const role = label.get(ref)?.role ?? '';
    if (ref.startsWith('U')) return 1;
    if (['battery', 'regulator', 'fuse'].includes(role)) return 0;
    if (role === 'motor_driver') return 2;
    if (role === 'drive_motor') return 3;
    if (role === 'servo') return 3;
    return 0; // sensors and modules sit under the power column
  };
  const columns: string[][] = [[], [], [], []];
  const order = [/^BT\d/, /^F\d/, /^VR\d/];
  const refs = [...pinsOf.keys()].sort((a, b) => {
    const ia = order.findIndex((p) => p.test(a));
    const ib = order.findIndex((p) => p.test(b));
    return (ia === -1 ? 9 : ia) - (ib === -1 ? 9 : ib) || a.localeCompare(b, 'en', { numeric: true });
  });
  for (const ref of refs) columns[column(ref)].push(ref);

  const colX = [40, 400, 720, 1000];
  const boxW = [250, 230, 210, 220];
  const rowH = 15;
  const pos = new Map<string, { x: number; y: number; w: number; h: number; col: number }>();
  let height = 0;
  columns.forEach((list, col) => {
    let y = 110;
    for (const ref of list) {
      const h = 34 + (pinsOf.get(ref)?.length ?? 0) * rowH;
      pos.set(ref, { x: colX[col], y, w: boxW[col], h, col });
      y += h + 26;
    }
    height = Math.max(height, y);
  });
  const W = 1260;
  const H = Math.max(520, height + 90);

  const pinPoint = (ref: string, pin: string, towardX: number) => {
    const p = pos.get(ref)!;
    const idx = pinsOf.get(ref)!.indexOf(pin);
    const y = p.y + 34 + idx * rowH - 4;
    const right = towardX > p.x + p.w / 2;
    return { x: right ? p.x + p.w : p.x, y, right };
  };

  const wires = wiring.connections
    .filter((c) => pos.has(c.from_ref) && pos.has(c.to_ref))
    .map((c) => {
      const a = pos.get(c.from_ref)!;
      const b = pos.get(c.to_ref)!;
      const p1 = pinPoint(c.from_ref, c.from_pin, b.x + b.w / 2);
      const p2 = pinPoint(c.to_ref, c.to_pin, a.x + a.w / 2);
      const dx = Math.max(40, Math.abs(p2.x - p1.x) / 2);
      const c1 = p1.x + (p1.right ? dx : -dx);
      const c2 = p2.x + (p2.right ? dx : -dx);
      return `<path d="M${p1.x},${p1.y} C${c1},${p1.y} ${c2},${p2.y} ${p2.x},${p2.y}" fill="none" stroke="${KIND_COLOR[c.kind]}" stroke-width="${c.kind === 'power' || c.kind === 'motor' ? 2 : 1.4}" stroke-opacity="0.85"><title>${escapeHtml(`${c.net}: ${c.from_ref}.${c.from_pin} → ${c.to_ref}.${c.to_pin}${c.note ? ` (${c.note})` : ''}`)}</title></path>`;
    })
    .join('\n');

  const boxes = [...pos.entries()]
    .map(([ref, p]) => {
      const node = label.get(ref);
      const pins = pinsOf.get(ref) ?? [];
      const title = `${ref} · ${node?.label ?? ref}`;
      const pinRows = pins
        .map((pin, i) => {
          const y = p.y + 34 + i * rowH;
          const conn = wiring.connections.find((c) => (c.from_ref === ref && c.from_pin === pin) || (c.to_ref === ref && c.to_pin === pin));
          return `<text x="${p.x + 10}" y="${y}" font-size="11" fill="#212529">${escapeHtml(pin)}</text><text x="${p.x + p.w - 10}" y="${y}" font-size="10" fill="#868e96" text-anchor="end">${escapeHtml(conn?.net ?? '')}</text>`;
        })
        .join('');
      return `<g><rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="6" fill="#fff" stroke="#343a40" stroke-width="1.2"/><rect x="${p.x}" y="${p.y}" width="${p.w}" height="22" rx="6" fill="${p.col === 1 ? '#18070e' : '#f1f3f5'}"/><text x="${p.x + 10}" y="${p.y + 15}" font-size="11.5" font-weight="700" fill="${p.col === 1 ? '#FFCF94' : '#212529'}">${escapeHtml(title.length > 38 ? title.slice(0, 37) + '…' : title)}</text>${pinRows}</g>`;
    })
    .join('\n');

  const legend = (Object.keys(KIND_COLOR) as Array<Connection['kind']>)
    .map((k, i) => `<g transform="translate(${40 + i * 120},${H - 40})"><line x1="0" y1="0" x2="26" y2="0" stroke="${KIND_COLOR[k]}" stroke-width="3"/><text x="32" y="4" font-size="11" fill="#495057">${k}</text></g>`)
    .join('');

  const notes = wiring.connections
    .filter((c) => c.note)
    .map((c) => `${c.net}: ${c.note}`)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 10);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + notes.length * 16}" viewBox="0 0 ${W} ${H + notes.length * 16}" font-family="Helvetica, Arial, sans-serif">
<rect width="100%" height="100%" fill="#f8f9fa"/>
<text x="40" y="40" font-size="20" font-weight="700" fill="#18070e">${escapeHtml(run.robot_name)} — wiring schematic</text>
<text x="40" y="62" font-size="12" fill="#495057">${escapeHtml(wiring.controller_label)} · ${wiring.logic_v} V logic · ${wiring.connections.length} connections · generated by Albayraq${run.approval?.decision === 'approved' ? `, approved ${escapeHtml(run.approval.at.slice(0, 10))}` : ' — draft, waiting for approval'}</text>
<text x="40" y="80" font-size="11" fill="#868e96">Hover a wire for its net and pins. Verify against each module's datasheet before power-on.</text>
${wires}
${boxes}
${legend}
${notes.map((n, i) => `<text x="40" y="${H - 10 + i * 16}" font-size="11" fill="#495057">• ${escapeHtml(n)}</text>`).join('\n')}
</svg>
`;
}

export function reportHtml(run: AgentRun): string {
  const status = (s: string) => ({ pass: '✓', warn: '!', fail: '✗' })[s] ?? s;
  const statusColor = (s: string) => ({ pass: '#2b8a3e', warn: '#e67700', fail: '#c92a2a' })[s] ?? '#495057';
  const rows = run.items
    .map(
      (i, idx) => `<tr><td>${idx + 1}</td><td><b>${escapeHtml(i.name)}</b><br><span class="muted">${escapeHtml(i.model)} · ${escapeHtml(i.role)}</span>${i.added_by_agent ? `<br><span class="agent">${escapeHtml(i.added_by_agent)}</span>` : ''}</td><td class="num">${i.purchase_quantity}</td><td class="num">${i.unit_jod.toFixed(2)}</td><td class="num"><b>${i.line_jod.toFixed(2)}</b></td><td>${i.owned ? 'عند الزبون / owned' : i.offer ? `<a href="${escapeHtml(i.offer.product_url)}">${escapeHtml(i.offer.label)}</a>` : '—'}<br><span class="tag ${i.price_source}">${i.price_source === 'live' ? 'سعر مباشر / live' : i.price_source === 'owned' ? 'owned' : 'تقديري / estimate'}</span></td></tr>`,
    )
    .join('');
  const checks = run.checks
    .map((c) => `<li><span class="st" style="background:${statusColor(c.status)}">${status(c.status)}</span><b>${escapeHtml(c.title_ar)}</b> — ${escapeHtml(c.detail_ar)}<br><span class="muted" dir="ltr">${escapeHtml(c.title_en)}: ${escapeHtml(c.detail_en)}</span></li>`)
    .join('');
  const over = run.totals.parts_jod > (run.budget_jod ?? 0);
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(run.robot_name)} — عرض سعر</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;color:#212529;margin:0;background:#f8f9fa}
.page{max-width:900px;margin:24px auto;background:#fff;padding:36px 40px;border:1px solid #e9ecef}
h1{margin:0 0 4px;font-size:24px;color:#18070e}h2{font-size:16px;margin:28px 0 10px;border-bottom:2px solid #FFCF94;padding-bottom:4px}
.muted{color:#868e96;font-size:12px}.agent{color:#7048e8;font-size:11px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:8px 6px;border-bottom:1px solid #e9ecef;text-align:right;vertical-align:top}th{background:#18070e;color:#FFCF94;font-weight:600}
.num{text-align:left;font-variant-numeric:tabular-nums;white-space:nowrap}
.tag{display:inline-block;font-size:10px;padding:1px 6px;border-radius:8px;background:#f1f3f5;margin-top:2px}.tag.live{background:#d3f9d8;color:#2b8a3e}
.totals{display:flex;gap:12px;margin-top:14px}.totals div{flex:1;border:1px solid #e9ecef;padding:10px 12px;border-radius:6px}.totals b{display:block;font-size:20px}
.over{color:#c92a2a}.ok{color:#2b8a3e}
ul.checks{list-style:none;padding:0;font-size:13px}ul.checks li{margin:0 0 10px}.st{display:inline-block;width:18px;height:18px;border-radius:9px;color:#fff;text-align:center;font-size:12px;line-height:18px;margin-left:8px}
.stamp{border:2px solid #2b8a3e;color:#2b8a3e;padding:8px 14px;display:inline-block;border-radius:6px;font-weight:700}
.request{background:#fff9db;border-right:4px solid #FFCF94;padding:10px 14px;font-size:15px}
footer{margin-top:28px;font-size:11px;color:#868e96;line-height:1.7}
@media print{body{background:#fff}.page{border:0;margin:0}}
</style></head><body><div class="page">
<div class="muted">Albayraq · البيرق — عرض سعر وتصميم هندسي</div>
<h1>${escapeHtml(run.robot_name)}</h1>
<div class="muted">رقم العرض ${escapeHtml(run.id.slice(0, 8).toUpperCase())} · ${escapeHtml(new Date(run.created_at).toLocaleDateString('en-GB'))}</div>
<h2>طلب الزبون</h2><div class="request">${escapeHtml(run.messages.filter((m) => m.from === 'owner').map((m) => m.text).join(' — '))}</div>
<h2>قائمة القطع</h2>
<table><thead><tr><th>#</th><th>القطعة</th><th>الكمية</th><th>سعر الوحدة (د.أ)</th><th>المجموع (د.أ)</th><th>المتجر</th></tr></thead><tbody>${rows}</tbody></table>
<div class="totals"><div>المجموع<b class="${over ? 'over' : 'ok'}">${run.totals.parts_jod.toFixed(2)} د.أ</b></div><div>الميزانية<b>${(run.budget_jod ?? 0).toFixed(2)} د.أ</b></div><div>${over ? 'الزيادة' : 'المتبقي'}<b class="${over ? 'over' : 'ok'}">${Math.abs(run.totals.headroom_jod).toFixed(2)} د.أ</b></div></div>
<p class="muted">${run.totals.live_priced} أسعار مباشرة من متاجر محلية · ${run.totals.estimated} تقديرية · ${run.totals.owned} قطع عند الزبون</p>
<h2>فحوصات التوافق</h2><ul class="checks">${checks}</ul>
${run.wiring ? `<h2>التوصيل والكود</h2><p>الكنترولر: <b>${escapeHtml(run.wiring.controller_label)}</b> (منطق ${run.wiring.logic_v} فولت) · ${run.wiring.connections.length} توصيلة · ملف الكود: <b dir="ltr">${escapeHtml(run.code?.filename ?? '—')}</b></p><ul class="muted">${run.wiring.notes.map((n) => `<li dir="ltr">${escapeHtml(n)}</li>`).join('')}</ul>` : ''}
${run.mechanical ? `<h2>الهيكل المطبوع</h2><p>صفيحة ${run.mechanical.plate.length_mm} × ${run.mechanical.plate.width_mm} ملم · ${run.mechanical.print.weight_g} غرام ${run.mechanical.print.material} · حوالي ${run.mechanical.print.hours} ساعة طباعة · تكلفة الطباعة التقديرية ${run.mechanical.print.cost_jod.toFixed(2)} د.أ</p><ul class="muted">${run.mechanical.notes_ar.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>` : ''}
<h2>الموافقة</h2>
<div class="stamp">✓ تمت الموافقة من صاحب المحل · ${escapeHtml(run.approval?.at?.replace('T', ' ').slice(0, 16) ?? '')} UTC</div>
${run.approval?.note ? `<p>${escapeHtml(run.approval.note)}</p>` : ''}
<footer>الأسعار تقديرية لحد ما تتأكد مع كل متجر، والأسعار المحلية المباشرة مأخوذة وقت إعداد العرض. ما انعمل أي طلب شراء أو دفع. هذا العرض جهّزه وكيل البيرق الذكي وراجعه ووافق عليه صاحب المحل.<br>
<span dir="ltr">Prices are estimates until confirmed with each store. No order or payment has been made. Prepared by the Albayraq agent and approved by the shop owner.</span></footer>
</div></body></html>
`;
}

// ---------------------------------------------------------------------------
// Minimal ZIP writer (deflate), no dependencies.
// ---------------------------------------------------------------------------

function crc32(buf: Buffer): number {
  const fn = (zlib as unknown as { crc32?: (b: Buffer) => number }).crc32;
  if (fn) return fn(buf) >>> 0;
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

export function zip(files: Array<{ name: string; data: Buffer }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const compressed = zlib.deflateRawSync(file.data);
    const crc = crc32(file.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(file.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + compressed.length;
  }
  const centralSize = centrals.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

export function buildExport(run: AgentRun, kind: ExportKind): ExportFile | null {
  const base = baseName(run);
  switch (kind) {
    case 'quote-csv':
      return { filename: `${base}-quote.csv`, contentType: 'text/csv; charset=utf-8', body: Buffer.from(quoteCsv(run), 'utf8') };
    case 'wiring-csv':
      return run.wiring ? { filename: `${base}-wiring.csv`, contentType: 'text/csv; charset=utf-8', body: Buffer.from(wiringCsv(run.wiring), 'utf8') } : null;
    case 'wiring-svg':
      return run.wiring ? { filename: `${base}-schematic.svg`, contentType: 'image/svg+xml; charset=utf-8', body: Buffer.from(wiringSvg(run, run.wiring), 'utf8') } : null;
    case 'code':
      return run.code ? { filename: run.code.filename, contentType: 'text/plain; charset=utf-8', body: Buffer.from(run.code.content, 'utf8') } : null;
    case 'chassis-stl': {
      const design = getDesign(run.id);
      return design ? { filename: `${base}-chassis.stl`, contentType: 'model/stl', body: Buffer.from(chassisStl(slug(run.robot_name), design), 'utf8') } : null;
    }
    case 'report-html':
      return { filename: `${base}-cost-report.html`, contentType: 'text/html; charset=utf-8', body: Buffer.from(reportHtml(run), 'utf8') };
    case 'package-zip': {
      const parts = (['quote-csv', 'wiring-svg', 'wiring-csv', 'code', 'chassis-stl', 'report-html'] as ExportKind[])
        .map((k) => buildExport(run, k))
        .filter(Boolean) as ExportFile[];
      const readme = `Albayraq quote package — ${run.robot_name}\nQuote ${run.id}\nApproved by the shop owner: ${run.approval?.at}\n\nFiles:\n${parts.map((p) => `- ${p.filename}`).join('\n')}\n\nPrices are estimates until confirmed with each store. No order or payment was made.\n${run.code ? `\nUpload steps:\n${run.code.upload_steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n` : ''}`;
      const body = zip([
        ...parts.map((p) => ({ name: p.filename, data: p.body })),
        { name: 'README.txt', data: Buffer.from(readme, 'utf8') },
      ]);
      return { filename: `${base}-package.zip`, contentType: 'application/zip', body };
    }
  }
}

// ---------------------------------------------------------------------------
// Verify the action: rebuild the package, re-open every file and check it
// says what the approved quote says.
// ---------------------------------------------------------------------------

export interface VerifyResult {
  ok: boolean;
  checks: Array<{ file: string; ok: boolean; detail: string }>;
}

function readZip(buf: Buffer): Array<{ name: string; data: Buffer; crcOk: boolean }> {
  const out: Array<{ name: string; data: Buffer; crcOk: boolean }> = [];
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) return out;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    const lNameLen = buf.readUInt16LE(local + 26);
    const lExtra = buf.readUInt16LE(local + 28);
    const start = local + 30 + lNameLen + lExtra;
    const data = zlib.inflateRawSync(buf.subarray(start, start + csize));
    out.push({ name, data, crcOk: crc32(data) === crc });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export function verifyPackage(run: AgentRun): VerifyResult {
  const checks: VerifyResult['checks'] = [];
  const add = (file: string, ok: boolean, detail: string) => checks.push({ file, ok, detail });
  const pkg = buildExport(run, 'package-zip');
  if (!pkg) {
    add('package', false, 'package could not be built');
    return { ok: false, checks };
  }
  const entries = readZip(pkg.body);
  const expected = (['quote-csv', 'wiring-svg', 'wiring-csv', 'code', 'chassis-stl', 'report-html'] as ExportKind[]).filter((k) => buildExport(run, k)).length + 1;
  add(pkg.filename, entries.length === expected && entries.every((x) => x.crcOk), `${entries.length}/${expected} files, CRC ${entries.every((x) => x.crcOk) ? 'ok' : 'MISMATCH'}`);
  const byExt = (re: RegExp) => entries.find((x) => re.test(x.name));

  const csv = byExt(/-quote\.csv$/);
  if (csv) {
    const rows = csv.data.toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => /^\d+,/.test(l));
    const sum = rows.reduce((s, l) => {
      const cells = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '')) ?? [];
      return s + Number(cells[6] ?? 0);
    }, 0);
    const ok = rows.length === run.items.length && Math.abs(sum - run.totals.parts_jod) < 0.02;
    add(csv.name, ok, `${rows.length}/${run.items.length} parts, total ${sum.toFixed(2)} vs ${run.totals.parts_jod.toFixed(2)} JD`);
  }
  const stl = byExt(/\.stl$/);
  if (stl) {
    const text = stl.data.toString('utf8');
    const facets = (text.match(/facet normal/g) ?? []).length;
    const vertices = (text.match(/vertex /g) ?? []).length;
    const xs = [...text.matchAll(/vertex (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[1]));
    const span = xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
    const plate = run.mechanical?.plate.length_mm ?? 0;
    add(stl.name, facets > 0 && vertices === facets * 3 && span + 1 >= Math.min(plate, 150), `${facets} triangles, X span ${span.toFixed(0)} mm`);
  }
  const code = entries.find((x) => /\.(ino|py|txt)$/.test(x.name) && x.name !== 'README.txt');
  if (code && run.wiring) {
    const body = code.data.toString('utf8');
    const literal = (pin: string) => pin.replace(/^(D|GPIO|GP)(?=\d)/, '');
    const motorPins = Object.entries(run.wiring.pin_map).filter(([k]) => /^(LEFT|RIGHT)_/.test(k));
    const missing = motorPins.filter(([, v]) => !new RegExp(`=\\s*${literal(v)}\\b`).test(body)).map(([k]) => k);
    add(code.name, missing.length === 0, missing.length ? `pins missing in code: ${missing.join(', ')}` : `${motorPins.length} drive pins match the wiring`);
  }
  const svg = byExt(/\.svg$/);
  if (svg && run.wiring) {
    const paths = (svg.data.toString('utf8').match(/<path /g) ?? []).length;
    add(svg.name, paths > 0, `${paths} wires drawn for ${run.wiring.connections.length} connections`);
  }
  const report = byExt(/\.html$/);
  if (report) {
    const html = report.data.toString('utf8');
    add(report.name, html.includes(run.totals.parts_jod.toFixed(2)) && html.includes('تمت الموافقة'), 'total and approval stamp present');
  }
  const ok = checks.every((c) => c.ok);
  recordVerification(run, ok, checks.map((c) => `${c.ok ? '✓' : '✗'} ${c.file}: ${c.detail}`));
  return { ok, checks };
}
