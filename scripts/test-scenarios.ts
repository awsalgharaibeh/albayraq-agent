// Runs the 15 synthetic Jordanian-Arabic scenarios through the full agent
// (understand → plan → search → check → approval → export) and prints a report.
//
//   npm run test:agent             (live store lookups on)
//   LIVE_STORE_SEARCH=off npm run test:agent   (offline, estimates only)
//
// Exit code is non-zero if any scenario misses its expectations.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideRun, startRun } from '../agent/orchestrator.ts';
import { EXPORT_KINDS, buildExport } from '../agent/exporter.ts';

interface Scenario {
  id: string;
  request: string;
  expect: {
    robot_type: string | null;
    budget_jod: number | null;
    status: string;
    needs_role?: string;
    owned_role?: string;
    over_budget_flagged?: boolean;
  };
}

const here = path.dirname(fileURLToPath(import.meta.url));
const { scenarios } = JSON.parse(fs.readFileSync(path.join(here, '../agent/scenarios.json'), 'utf8')) as { scenarios: Scenario[] };

let failed = 0;
const rows: string[] = [];

for (const s of scenarios) {
  const started = Date.now();
  const problems: string[] = [];
  const run = await startRun({ message: s.request });
  const u = run.understanding;

  if (u.robot_type !== s.expect.robot_type) problems.push(`type ${u.robot_type} ≠ ${s.expect.robot_type}`);
  if (u.budget_jod !== s.expect.budget_jod) problems.push(`budget ${u.budget_jod} ≠ ${s.expect.budget_jod}`);
  if (run.status !== s.expect.status) problems.push(`status ${run.status} ≠ ${s.expect.status}`);

  if (run.status === 'needs_input' && !run.question_ar) problems.push('asked nothing');

  if (run.status === 'awaiting_approval') {
    if (s.expect.needs_role && !run.items.some((i) => i.role === s.expect.needs_role || (s.expect.needs_role === 'telemetry' && run.wiring?.family === 'esp32'))) {
      problems.push(`missing ${s.expect.needs_role}`);
    }
    if (s.expect.owned_role && !run.items.some((i) => i.role === s.expect.owned_role && i.owned)) problems.push(`${s.expect.owned_role} not credited as owned`);
    const hardFails = run.checks.filter((c) => c.status === 'fail' && c.id !== 'budget');
    if (hardFails.length) problems.push(`unresolved: ${hardFails.map((c) => c.id).join(',')}`);
    const over = run.totals.parts_jod > (run.budget_jod ?? 0);
    const budgetCheck = run.checks.find((c) => c.id === 'budget');
    if (over && budgetCheck?.status !== 'fail') problems.push('over budget but not flagged');
    if (s.expect.over_budget_flagged && !over) problems.push('expected an over-budget flag');
    if (!run.code) problems.push('no starter code');
    if (!run.wiring) problems.push('no wiring');
    // The exporter must refuse to run before approval at the API layer; here we
    // check it produces every file once the owner approves.
    decideRun(run.id, 'approved', 'scenario test');
    const files = EXPORT_KINDS.map((k) => buildExport(run, k)).filter(Boolean);
    if (files.length < 5) problems.push(`only ${files.length} export files`);
  }

  const ok = problems.length === 0;
  if (!ok) failed += 1;
  rows.push(
    `${ok ? 'PASS' : 'FAIL'}  ${s.id}  ${s.request}\n      → ${run.status} · ${u.robot_type ?? '—'} · ${u.budget_jod ?? '—'} JD` +
      (run.status !== 'needs_input'
        ? ` · ${run.items.length} parts · ${run.totals.parts_jod.toFixed(2)} JD · ${run.totals.live_priced} live / ${run.totals.estimated} est · ` +
          `checks ${run.checks.filter((c) => c.status === 'pass').length}✓ ${run.checks.filter((c) => c.status === 'warn').length}! ${run.checks.filter((c) => c.status === 'fail').length}✗ · ` +
          `fixes: ${run.trace.filter((t) => t.step === 'fix').map((t) => t.title_en).join(' | ') || 'none'}`
        : ` · asked: ${run.question_ar}`) +
      ` · ${Date.now() - started} ms` +
      (ok ? '' : `\n      ✗ ${problems.join('; ')}`),
  );
}

console.log(rows.join('\n'));
console.log(`\n${scenarios.length - failed}/${scenarios.length} scenarios passed`);
process.exit(failed ? 1 : 0);
