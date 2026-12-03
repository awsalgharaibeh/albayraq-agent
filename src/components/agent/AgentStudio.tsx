import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Bot,
  Box,
  Brain,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  ListChecks,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Waypoints,
  Wrench,
} from 'lucide-react';
import { Viewer3D, type ViewerPart } from '@/src/components/agent/Viewer3D';
import { agentApi, type AgentCheck, type AgentRunView, type AgentStep, type ItemEdit } from '@/src/lib/agentApi';
import { useLang } from '@/src/lib/i18n';
import { robotLabel, roleLabel } from '@/src/lib/labels';
import { cn } from '@/src/lib/utils';
import type { StoreName } from '@/src/types';

const T = {
  ar: {
    placeholder: 'اكتب طلب الزبون، مثلاً: بدي روبوت متبع خط بأقل من 60 دينار',
    run: 'جهّز العرض',
    working: 'الوكيل شغّال…',
    examples: 'أمثلة:',
    question: 'الوكيل محتاج جواب قبل ما يبحث',
    answer: 'جاوب',
    jd: 'دينار',
    tabs: { quote: 'العرض', checks: 'الفحوصات', wiring: 'التوصيل', code: 'الكود', design: 'التصميم 3D', steps: 'خطوات الوكيل' },
    total: 'المجموع',
    budget: 'الميزانية',
    left: 'المتبقي',
    over: 'زيادة عن الميزانية',
    prices: 'الأسعار',
    live: 'مباشر',
    estimate: 'تقديري',
    owned: 'عند الزبون',
    part: 'القطعة',
    qty: 'الكمية',
    store: 'المتجر',
    price: 'السعر',
    edit: 'تعديل القائمة',
    doneEdit: 'خلّص التعديل',
    keep: 'نفس القطعة',
    swapTo: 'بدّل إلى',
    apply: 'طبّق التعديلات وأعد الفحص',
    discard: 'تراجع',
    note: 'ملاحظة على العرض (اختياري)',
    approve: 'موافقة على العرض',
    reject: 'رفض',
    waiting: 'بانتظار موافقتك',
    approved: 'تمت الموافقة',
    rejected: 'مرفوض',
    exportsLocked: 'الملفات بتنفتح بعد الموافقة.',
    downloads: 'تنزيل الملفات',
    kinds: {
      'package-zip': 'كل الملفات (ZIP)',
      'quote-csv': 'قائمة القطع والروابط (CSV)',
      'report-html': 'تقرير التكلفة للطباعة',
      'wiring-svg': 'مخطط التوصيل (SVG)',
      'wiring-csv': 'جدول التوصيل (CSV)',
      code: 'ملف الكود',
      'chassis-stl': 'ملف طباعة الهيكل (STL)',
      'robot-render': 'صورة الروبوت',
    } as Record<string, string>,
    agentAdded: 'الوكيل',
    removedByAgent: 'شالها الوكيل:',
    applyOption: 'طبّق هالخيار',
    pinMap: 'توزيع الأطراف',
    signal: 'الإشارة',
    pin: 'الطرف',
    wiringNotes: 'ملاحظات التوصيل',
    libraries: 'المكتبات',
    upload: 'طريقة الرفع',
    copy: 'نسخ',
    copied: 'انسخ',
    render: 'صورة الروبوت',
    whole: '3D تفاعلي',
    printedOnly: 'القطع المطبوعة بس',
    loading3d: 'تحميل التصميم…',
    reset: 'إعادة',
    hint3d: 'اسحب للتدوير، والعجلة للتكبير',
    plate: 'الصفيحة',
    weight: 'الوزن',
    printTime: 'وقت الطباعة',
    printCost: 'تكلفة الطباعة',
    hours: 'ساعة',
    grams: 'غرام',
    mm: 'ملم',
    printedParts: 'القطع اللي بتنطبع',
    stlLocked: 'ملف STL بينزل بعد الموافقة على العرض.',
    tool: 'الأداة',
    basedOn: 'بناءً على',
    output: 'النتيجة',
    engine: 'المحرك',
    rules: 'قواعد الوكيل',
    progress: ['فهم الطلب', 'تخطيط القطع والميزانية', 'البحث بالمتاجر', 'فحص التوافق', 'التوصيل والكود والهيكل'],
    error: 'صار خطأ',
  },
  en: {
    placeholder: "Type the customer's request, e.g. a line-following robot under 60 JD",
    run: 'Prepare the quote',
    working: 'Agent is working…',
    examples: 'Examples:',
    question: 'The agent needs an answer before it searches',
    answer: 'Answer',
    jd: 'JD',
    tabs: { quote: 'Quote', checks: 'Checks', wiring: 'Wiring', code: 'Code', design: '3D design', steps: 'Agent steps' },
    total: 'Total',
    budget: 'Budget',
    left: 'Left',
    over: 'Over budget',
    prices: 'Prices',
    live: 'live',
    estimate: 'estimate',
    owned: 'customer-owned',
    part: 'Part',
    qty: 'Qty',
    store: 'Store',
    price: 'Price',
    edit: 'Edit list',
    doneEdit: 'Done editing',
    keep: 'Keep part',
    swapTo: 'Swap to',
    apply: 'Apply edits & re-check',
    discard: 'Discard',
    note: 'Note for the quote (optional)',
    approve: 'Approve quote',
    reject: 'Reject',
    waiting: 'Waiting for your approval',
    approved: 'Approved',
    rejected: 'Rejected',
    exportsLocked: 'Files unlock after approval.',
    downloads: 'Downloads',
    kinds: {
      'package-zip': 'Everything (ZIP)',
      'quote-csv': 'Parts list with links (CSV)',
      'report-html': 'Printable cost report',
      'wiring-svg': 'Wiring schematic (SVG)',
      'wiring-csv': 'Wiring table (CSV)',
      code: 'Code file',
      'chassis-stl': 'Chassis print file (STL)',
      'robot-render': 'Robot image',
    } as Record<string, string>,
    agentAdded: 'Agent',
    removedByAgent: 'Removed by the agent:',
    applyOption: 'Apply this option',
    pinMap: 'Pin map',
    signal: 'Signal',
    pin: 'Pin',
    wiringNotes: 'Wiring notes',
    libraries: 'Libraries',
    upload: 'How to upload',
    copy: 'Copy',
    copied: 'Copy',
    render: 'Robot image',
    whole: 'Interactive 3D',
    printedOnly: 'Printed parts only',
    loading3d: 'Loading design…',
    reset: 'Reset',
    hint3d: 'Drag to rotate, scroll to zoom',
    plate: 'Deck',
    weight: 'Weight',
    printTime: 'Print time',
    printCost: 'Print cost',
    hours: 'h',
    grams: 'g',
    mm: 'mm',
    printedParts: 'Printed parts',
    stlLocked: 'The STL file downloads after the quote is approved.',
    tool: 'Tool',
    basedOn: 'Based on',
    output: 'Returned',
    engine: 'Engine',
    rules: 'agent rules',
    progress: ['Understanding the request', 'Planning parts and budget', 'Searching the stores', 'Checking compatibility', 'Wiring, code and chassis'],
    error: 'Something went wrong',
  },
};

const EXAMPLES = [
  'بدي روبوت متبع خط بأقل من 60 دينار',
  'بدي سيارة بتتحكم فيها من التلفون، ميزانيتي 40',
  'روبوت بيبعد عن الحيطان لمشروع تخرج',
  'بدنا روبوت سومو للمسابقة بحدود ١٢٠ دينار',
  'ابني بده ذراع روبوت صغير يمسك اغراض، معنا ميه دينار',
];

type TabKey = 'quote' | 'checks' | 'wiring' | 'code' | 'design' | 'steps';

const STEP_ICON: Record<AgentStep['step'], typeof Bot> = {
  understand: Brain,
  plan: ClipboardCheck,
  search: Search,
  check: ShieldCheck,
  fix: Wrench,
  approval: Lock,
  export: Download,
  edit: Pencil,
};

function StatusIcon({ status }: { status: AgentCheck['status'] }) {
  if (status === 'pass') return <CircleCheck className="size-4 shrink-0 text-emerald-300" />;
  if (status === 'warn') return <TriangleAlert className="size-4 shrink-0 text-amber-300" />;
  return <CircleX className="size-4 shrink-0 text-red-300" />;
}

export function AgentStudio() {
  const { lang } = useLang();
  const t = T[lang];
  const ar = lang === 'ar';
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('');
  const [run, setRun] = useState<AgentRunView | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, ItemEdit>>({});
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [tab, setTab] = useState<TabKey>('quote');
  const [assembly, setAssembly] = useState<ViewerPart[] | null>(null);
  const [printedOnly, setPrintedOnly] = useState(false);
  const [designView, setDesignView] = useState<'render' | 'whole' | 'printed'>('render');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('run');
    const q = params.get('q');
    if (id) agentApi.get(id).then(setRun).catch(() => undefined);
    else if (q) {
      setMessage(q);
      act(() => agentApi.start(q));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!busy) return;
    setProgress(0);
    const timer = window.setInterval(() => setProgress((p) => Math.min(p + 1, 4)), 800);
    return () => window.clearInterval(timer);
  }, [busy]);

  useEffect(() => {
    setAssembly(null);
    if (run && run.mechanical && tab === 'design') {
      agentApi.assembly(run.id).then((a) => setAssembly(a.parts)).catch(() => setAssembly([]));
    }
  }, [run?.id, run?.trace.length, tab]);

  function remember(next: AgentRunView) {
    setRun(next);
    setEdits({});
    const url = new URL(window.location.href);
    url.searchParams.set('run', next.id);
    url.searchParams.delete('q');
    window.history.replaceState({}, '', url.toString());
  }

  async function act(fn: () => Promise<AgentRunView>) {
    setBusy(true);
    setError(null);
    try {
      remember(await fn());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const pending = Object.values(edits);
  const setEdit = (id: string, patch: Partial<ItemEdit>) => setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] ?? { id }), ...patch } }));
  const checks = useMemo(() => {
    const order = { fail: 0, warn: 1, pass: 2 };
    return (run?.checks ?? []).slice().sort((a, b) => order[a.status] - order[b.status]);
  }, [run]);
  const over = run ? run.totals.parts_jod > (run.budget_jod ?? 0) : false;
  const ready = run && run.status !== 'needs_input' && run.items.length > 0;
  const fails = checks.filter((c) => c.status === 'fail').length;
  const warns = checks.filter((c) => c.status === 'warn').length;

  // ---------------------------------------------------------------- input
  if (!run) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-xl border border-white/10 bg-surface p-3">
          <textarea
            dir="auto"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && message.trim().length >= 3) {
                e.preventDefault();
                act(() => agentApi.start(message.trim()));
              }
            }}
            placeholder={t.placeholder}
            className="w-full resize-none bg-transparent px-2 py-1 text-lg text-white placeholder:text-faint focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-faint">{t.examples}</span>
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" dir="rtl" onClick={() => setMessage(ex)} className="rounded-full border border-white/12 px-3 py-1 text-muted hover:text-ink hover:border-signal/50 cursor-pointer">
                  {ex}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy || message.trim().length < 3}
              onClick={() => act(() => agentApi.start(message.trim()))}
              className="inline-flex items-center gap-2 rounded-lg bg-signal px-5 py-2.5 font-semibold text-signal-ink hover:brightness-105 disabled:opacity-40 cursor-pointer"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {busy ? t.working : t.run}
            </button>
          </div>
        </div>
        {busy ? <Progress steps={t.progress} at={progress} /> : null}
        {error ? <ErrorBox text={`${t.error}: ${error}`} /> : null}
      </div>
    );
  }

  // ---------------------------------------------------------------- result
  return (
    <div className="space-y-5">
      {/* Conversation */}
      <div className="space-y-2">
        {run.messages.map((m, i) => (
          <div key={i} className={cn('flex gap-3 rounded-lg px-4 py-3', m.from === 'owner' ? 'bg-white/[0.04]' : 'bg-signal/[0.06] border border-signal/15')}>
            <div className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', m.from === 'owner' ? 'bg-white/10' : 'bg-signal/15 text-signal')}>
              {m.from === 'owner' ? <MessageSquare className="size-3.5" /> : <Bot className="size-3.5" />}
            </div>
            <p dir="auto" className={cn('text-sm leading-relaxed whitespace-pre-line', m.from === 'owner' ? 'text-ink' : 'text-muted')}>
              {m.from === 'agent' && !ar && m.text_en ? m.text_en : m.text}
            </p>
          </div>
        ))}
      </div>

      {run.status === 'needs_input' ? (
        <div className="rounded-xl border border-signal/40 bg-signal/5 p-5 space-y-3">
          <p className="text-sm font-semibold text-signal">{t.question}</p>
          <p dir="auto" className="text-ink">{ar ? run.question_ar : run.question_en}</p>
          <div className="flex flex-wrap gap-2">
            {['30', '50', '80', '120', '200'].map((v) => (
              <button key={v} type="button" onClick={() => setAnswer(v)} className="rounded-full border border-white/12 px-3 py-1 text-xs text-muted hover:text-ink cursor-pointer">
                {v} {t.jd}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              dir="auto"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && answer.trim()) act(() => agentApi.answer(run.id, answer.trim()));
              }}
              className="flex-1 rounded-md border border-white/12 bg-canvas px-3 py-2 text-white focus:border-signal focus:outline-none"
            />
            <button type="button" disabled={busy || !answer.trim()} onClick={() => act(() => agentApi.answer(run.id, answer.trim()))} className="inline-flex items-center gap-2 rounded-md bg-signal px-4 py-2 font-semibold text-signal-ink disabled:opacity-40 cursor-pointer">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {t.answer}
            </button>
          </div>
          {busy ? <Progress steps={t.progress} at={progress} /> : null}
        </div>
      ) : null}

      {error ? <ErrorBox text={`${t.error}: ${error}`} /> : null}

      {ready ? (
        <>
          {/* Summary + decision bar */}
          <div className="rounded-xl border border-white/10 bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs text-faint">{t.tabs.quote}</div>
                <h1 className="text-xl font-bold">{robotLabel(run.robot_type, lang)}</h1>
                <StatusPill status={run.status} t={t} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat label={t.total} value={run.totals.parts_jod.toFixed(2)} unit={t.jd} tone={over ? 'bad' : 'good'} />
                <Stat label={t.budget} value={(run.budget_jod ?? 0).toFixed(0)} unit={t.jd} />
                <Stat label={over ? t.over : t.left} value={Math.abs(run.totals.headroom_jod).toFixed(2)} unit={t.jd} tone={over ? 'bad' : 'good'} />
              </div>
            </div>

            {run.status === 'awaiting_approval' ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                <input dir="auto" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.note} className="min-w-[200px] flex-1 rounded-md border border-white/12 bg-canvas px-3 py-2 text-sm text-white placeholder:text-faint focus:border-signal focus:outline-none" />
                <button type="button" disabled={busy || pending.length > 0} onClick={() => act(() => agentApi.approve(run.id, note))} className="inline-flex items-center gap-2 rounded-md bg-signal px-4 py-2 font-semibold text-signal-ink disabled:opacity-40 cursor-pointer">
                  <CircleCheck className="size-4" />
                  {t.approve}
                </button>
                <button type="button" disabled={busy} onClick={() => act(() => agentApi.reject(run.id, note))} className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-muted hover:text-ink cursor-pointer">
                  <Ban className="size-4" />
                  {t.reject}
                </button>
              </div>
            ) : null}

            {run.status === 'approved' ? (
              <div className="mt-4 border-t border-white/[0.06] pt-4">
                <div className="mb-2 text-sm font-semibold">{t.downloads}</div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {run.exports.map((e) => (
                    <a key={e.kind} href={e.url} className={cn('flex items-center gap-2 rounded-md border px-3 py-2.5 text-sm', e.kind === 'package-zip' ? 'border-signal/60 bg-signal/10 text-signal font-semibold' : 'border-white/12 text-muted hover:text-ink')}>
                      <Download className="size-4 shrink-0" />
                      {t.kinds[e.kind] ?? e.kind}
                    </a>
                  ))}
                </div>
              </div>
            ) : run.status === 'awaiting_approval' ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-faint">
                <Lock className="size-3.5" />
                {t.exportsLocked}
              </p>
            ) : null}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-white/10">
            {(
              [
                ['quote', FileText, t.tabs.quote, null],
                ['checks', ListChecks, t.tabs.checks, fails ? `${fails}✗` : warns ? `${warns}!` : '✓'],
                ['wiring', Waypoints, t.tabs.wiring, null],
                ['code', Cpu, t.tabs.code, null],
                ['design', Box, t.tabs.design, null],
                ['steps', Bot, t.tabs.steps, String(run.trace.length)],
              ] as Array<[TabKey, typeof Bot, string, string | null]>
            ).map(([key, Icon, label, badge]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn('inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm cursor-pointer', tab === key ? 'border-signal text-signal font-semibold' : 'border-transparent text-muted hover:text-ink')}
              >
                <Icon className="size-4" />
                {label}
                {badge ? <span className="rounded bg-white/[0.08] px-1.5 text-[11px] text-faint">{badge}</span> : null}
              </button>
            ))}
          </div>

          {tab === 'quote' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-faint">
                <span>
                  {t.prices}: {run.totals.live_priced} {t.live} · {run.totals.estimated} {t.estimate}
                  {run.totals.owned ? ` · ${run.totals.owned} ${t.owned}` : ''}
                </span>
                {run.status === 'awaiting_approval' ? (
                  <button type="button" onClick={() => setEditing((v) => !v)} className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-muted hover:text-ink cursor-pointer">
                    <Pencil className="size-3.5" />
                    {editing ? t.doneEdit : t.edit}
                  </button>
                ) : null}
              </div>
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-surface">
                {run.items.map((item) => {
                  const edit = edits[item.id];
                  const removed = edit?.remove;
                  return (
                    <div key={item.id} className={cn('flex flex-wrap items-center gap-3 px-4 py-3', removed && 'opacity-40')}>
                      <div className="min-w-[180px] flex-1">
                        <div className="text-xs text-faint">{roleLabel(item.role, lang)}</div>
                        <div className="font-medium" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>{item.name}</div>
                        {item.added_by_agent ? <div className="mt-0.5 text-[11px] text-violet-300" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>{t.agentAdded}: {item.added_by_agent}</div> : null}
                      </div>
                      <div className="text-sm text-muted">× {editing && !item.owned ? (
                        <input type="number" min={0} max={50} value={edit?.quantity ?? item.purchase_quantity} onChange={(e) => setEdit(item.id, { quantity: Number(e.target.value) })} className="w-14 rounded border border-white/12 bg-canvas px-1.5 py-0.5" />
                      ) : item.purchase_quantity}</div>
                      <div className="w-[190px] text-sm">
                        {item.owned ? <span className="text-muted">{t.owned}</span> : editing ? (
                          <select value={edit?.use_store ?? item.offer?.store ?? ''} onChange={(e) => setEdit(item.id, { use_store: e.target.value as StoreName })} className="w-full rounded border border-white/12 bg-canvas px-2 py-1 text-xs">
                            {item.offers.map((o) => (
                              <option key={o.store} value={o.store}>{o.label} · {Number(o.price_jod).toFixed(2)} · {o.is_estimate ? t.estimate : t.live}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            {item.offer?.label}
                            <span className={cn('rounded px-1.5 text-[10px]', item.price_source === 'live' ? 'bg-emerald-400/15 text-emerald-200' : 'bg-white/[0.06] text-faint')}>{item.price_source === 'live' ? t.live : t.estimate}</span>
                            {item.offer?.product_url ? <a href={item.offer.product_url} target="_blank" rel="noreferrer" className="text-signal"><ExternalLink className="size-3.5" /></a> : null}
                          </span>
                        )}
                      </div>
                      <div className="w-20 text-end font-semibold tabular-nums" dir="ltr">{item.line_jod.toFixed(2)}</div>
                      {editing && !item.owned ? (
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                          {(run.alternatives[item.role] ?? []).length ? (
                            <select value={edit?.swap_to_model ?? ''} onChange={(e) => setEdit(item.id, { swap_to_model: e.target.value || undefined })} className="rounded border border-white/12 bg-canvas px-2 py-1 text-xs">
                              <option value="">{t.keep}</option>
                              {run.alternatives[item.role].map((a) => <option key={a.model} value={a.model}>{t.swapTo} {a.name} (~{a.catalog_price_jod.toFixed(1)})</option>)}
                            </select>
                          ) : null}
                          <button type="button" aria-label="remove" onClick={() => setEdit(item.id, { remove: !removed })} className="text-faint hover:text-red-300 cursor-pointer"><Trash2 className="size-4" /></button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {pending.length ? (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => act(() => agentApi.edit(run.id, pending))} className="inline-flex items-center gap-2 rounded-md bg-signal px-4 py-2 text-sm font-semibold text-signal-ink cursor-pointer">
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Pencil className="size-4" />}
                    {t.apply} ({pending.length})
                  </button>
                  <button type="button" onClick={() => setEdits({})} className="rounded-md px-3 py-2 text-sm text-muted cursor-pointer">{t.discard}</button>
                </div>
              ) : null}
              {run.removed.length ? <p className="text-xs text-faint">{t.removedByAgent} <span dir="ltr">{run.removed.map((r) => r.name).join(' · ')}</span></p> : null}
            </div>
          ) : null}

          {tab === 'checks' ? (
            <ul className="space-y-2">
              {checks.map((c) => (
                <li key={c.id} className="flex gap-3 rounded-lg border border-white/[0.08] bg-surface px-4 py-3">
                  <StatusIcon status={c.status} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium" dir="auto">{ar ? c.title_ar : c.title_en}</div>
                    <div className="text-sm text-muted leading-relaxed" dir="auto">{ar ? c.detail_ar : c.detail_en}</div>
                    {c.fix?.action === 'use_store' && run.status === 'awaiting_approval' ? (
                      <button type="button" disabled={busy} onClick={() => {
                        const item = run.items.find((i) => i.role === c.fix?.role);
                        if (item && c.fix?.store) act(() => agentApi.edit(run.id, [{ id: item.id, use_store: c.fix!.store }]));
                      }} className="mt-1 text-sm text-signal hover:underline cursor-pointer">{t.applyOption}</button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          {tab === 'wiring' && run.wiring ? <WiringTab run={run} ar={ar} t={t} /> : null}

          {tab === 'code' && run.code ? <CodeTab code={run.code} ar={ar} t={t} /> : null}

          {tab === 'design' && run.mechanical ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {([['render', t.render], ['whole', t.whole], ['printed', t.printedOnly]] as Array<['render' | 'whole' | 'printed', string]>).map(([v, label]) => (
                  <button key={v} type="button" onClick={() => { setDesignView(v); setPrintedOnly(v === 'printed'); }} className={cn('rounded-md border px-3 py-1.5 text-sm cursor-pointer', designView === v ? 'border-signal bg-signal/10 text-signal' : 'border-white/15 text-muted')}>{label}</button>
                ))}
              </div>
              {designView === 'render' ? (
                <a href={agentApi.robotRenderUrl(run.id, run.trace.length)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-white/10">
                  <img src={agentApi.robotRenderUrl(run.id, run.trace.length)} alt={t.render} className="w-full" />
                </a>
              ) : (
                <Viewer3D parts={assembly} printedOnly={printedOnly} labels={{ loading: t.loading3d, reset: t.reset, hint: t.hint3d }} />
              )}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label={t.plate} value={`${run.mechanical.plate.length_mm}×${run.mechanical.plate.width_mm}`} unit={t.mm} />
                <Stat label={t.weight} value={String(run.mechanical.print.weight_g)} unit={t.grams} />
                <Stat label={t.printTime} value={String(run.mechanical.print.hours)} unit={t.hours} />
                <Stat label={t.printCost} value={run.mechanical.print.cost_jod.toFixed(2)} unit={t.jd} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-surface p-4 text-sm">
                  <div className="mb-2 font-semibold">{t.printedParts}</div>
                  <ul className="space-y-1 text-muted">
                    {run.mechanical.printed.map((p) => <li key={p.name} className="flex justify-between gap-3"><span>{ar ? p.name_ar : p.name}</span><span className="tabular-nums" dir="ltr">{p.volume_cm3} cm³</span></li>)}
                  </ul>
                  {run.status !== 'approved' ? <p className="mt-3 flex items-center gap-1.5 text-xs text-faint"><Lock className="size-3.5" />{t.stlLocked}</p> : null}
                </div>
                <div className="rounded-xl border border-white/10 bg-surface p-4">
                  <ul className="list-disc space-y-1.5 ps-5 text-sm text-muted">
                    {(ar ? run.mechanical.notes_ar : run.mechanical.notes_en).map((n) => <li key={n}>{n}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'steps' ? (
            <div>
              <div className="mb-3 text-xs text-faint" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>{t.engine}: {run.engine === 'rules' ? t.rules : run.engine}</div>
              <ol className="relative space-y-4 border-s border-white/10 ps-6">
                {run.trace.map((s, i) => {
                  const Icon = STEP_ICON[s.step] ?? Bot;
                  return (
                    <li key={i} className="relative">
                      <span className="absolute -start-[35px] top-0 grid size-[22px] place-items-center rounded-full border border-white/15 bg-elevated"><Icon className="size-3 text-signal" /></span>
                      <div className="font-medium" dir="auto">{ar ? s.title_ar : s.title_en}</div>
                      <p className="mt-0.5 text-sm text-muted leading-relaxed" dir="auto">{ar ? s.decided_ar : s.decided_en}</p>
                      <details className="mt-1 text-xs text-faint">
                        <summary className="cursor-pointer select-none hover:text-muted">{s.tool ? `${t.tool}: ` : `${t.basedOn}: `}<span dir="ltr">{s.tool ?? s.based_on}</span> · {s.ms} ms</summary>
                        <div className="mt-1 space-y-1 break-words" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>
                          <div>{t.basedOn}: {s.based_on}</div>
                          <div>{t.output}: {s.output}</div>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        window.setTimeout(() => setDone(false), 1200);
      }}
      className="shrink-0 rounded border border-white/15 px-2 py-0.5 text-[11px] text-muted hover:text-ink cursor-pointer"
    >
      {done ? '✓' : label}
    </button>
  );
}

function CodeTab({ code, ar, t }: { code: NonNullable<AgentRunView['code']>; ar: boolean; t: (typeof T)['ar'] }) {
  const tc = code.toolchain;
  return (
    <div className="space-y-4">
      {tc ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-surface p-4 text-sm space-y-2">
            <div className="font-semibold">{ar ? '1. جهّز اللوحة' : '1. Set up the board'}: <span dir="ltr">{tc.board.name}</span></div>
            <ol className="list-decimal space-y-1 ps-5 text-muted">{(ar ? tc.board.steps_ar : tc.board.steps_en).map((s) => <li key={s}>{s}</li>)}</ol>
            {tc.board.board_manager_url ? (
              <div className="flex items-center gap-2 rounded-md bg-black/30 px-2 py-1.5">
                <code dir="ltr" className="min-w-0 flex-1 truncate text-[11px] text-signal">{tc.board.board_manager_url}</code>
                <CopyButton text={tc.board.board_manager_url} label={t.copy} />
              </div>
            ) : null}
          </div>
          <div className="rounded-xl border border-white/10 bg-surface p-4 text-sm space-y-2">
            <div className="font-semibold">{ar ? '2. ركّب المكتبات' : '2. Install the libraries'}</div>
            {tc.libraries.length ? (
              <ul className="space-y-2">
                {tc.libraries.map((l) => (
                  <li key={l.name} className="rounded-md border border-white/[0.06] px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-signal hover:underline" dir="ltr">
                        {l.name}
                        <ExternalLink className="size-3" />
                      </a>
                      <span className={cn('rounded px-1.5 text-[10px]', l.builtin ? 'bg-emerald-400/15 text-emerald-200' : 'bg-amber-400/15 text-amber-200')}>
                        {l.builtin ? (ar ? 'موجودة جاهزة' : 'built in') : (ar ? 'بدها تركيب' : 'install')}
                      </span>
                    </div>
                    {l.note_ar || l.note_en ? <div className="mt-0.5 text-xs text-muted">{ar ? l.note_ar : l.note_en}</div> : null}
                    {!l.builtin && l.manager_name ? (
                      <div className="mt-1 text-xs text-faint">
                        {ar ? 'من Arduino IDE: Tools ← Manage Libraries ← ابحث عن' : 'Arduino IDE: Tools → Manage Libraries → search'} <span dir="ltr" className="font-mono text-ink">"{l.manager_name}"</span>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{ar ? 'ما في مكتبات إضافية، الكود بيشتغل على طول.' : 'No extra libraries; the code builds as is.'}</p>
            )}
          </div>
        </div>
      ) : null}
      {tc && tc.arduino_cli.length ? (
        <details className="rounded-xl border border-white/10 bg-surface p-4 text-sm">
          <summary className="cursor-pointer font-semibold">{ar ? 'أوامر جاهزة (arduino-cli) — اختياري' : 'Ready commands (arduino-cli) — optional'}</summary>
          <div className="mt-2 flex items-start gap-2">
            <pre dir="ltr" className="min-w-0 flex-1 overflow-auto rounded-md bg-black/40 p-3 text-[11.5px] text-muted">{tc.arduino_cli.join('\n')}</pre>
            <CopyButton text={tc.arduino_cli.join('\n')} label={t.copy} />
          </div>
          {tc.platformio_ini ? <p className="mt-2 text-xs text-faint">{ar ? 'ملف platformio.ini وملف LIBRARIES.md موجودين جوا ملف الـZIP بعد الموافقة.' : 'platformio.ini and LIBRARIES.md are included in the ZIP after approval.'}</p> : null}
        </details>
      ) : null}
      <div className="rounded-xl border border-white/10 bg-surface p-4 text-sm">
        <div className="mb-1 font-semibold">{ar ? '3. ارفع الكود' : '3. Upload'}</div>
        <ol className="list-decimal space-y-1 ps-5 text-muted" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>{code.upload_steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <div className="overflow-hidden rounded-xl border border-white/10">
        <div className="flex items-center justify-between bg-white/[0.04] px-4 py-2 text-xs text-faint">
          <span dir="ltr">{code.filename}</span>
          <CopyButton text={code.content} label={t.copy} />
        </div>
        <pre dir="ltr" className="max-h-[560px] overflow-auto bg-black/40 p-4 text-[12px] leading-relaxed text-muted">{code.content}</pre>
      </div>
    </div>
  );
}

function WiringTab({ run, ar, t }: { run: AgentRunView; ar: boolean; t: (typeof T)['ar'] }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [active, setActive] = useState<number[]>([]);
  const [step, setStep] = useState<number | null>(null);
  const guide = run.wiring_guide;
  useEffect(() => {
    let live = true;
    fetch(agentApi.wiringPreviewUrl(run.id))
      .then((r) => r.text())
      .then((text) => live && setSvg(text.replace(/^<\?xml[^>]*>/, '')))
      .catch(() => live && setSvg(''));
    return () => {
      live = false;
    };
  }, [run.id, run.trace.length]);
  const byId = new Map((guide?.wires ?? []).map((w) => [w.id, w]));
  const highlight = active.length
    ? `.wiring-svg .wire{opacity:.1}${active.map((id) => `.wiring-svg .w-${id}`).join(',')}{opacity:1}`
    : '';
  const chip = (id: number) => {
    const w = byId.get(id);
    if (!w) return null;
    const light = w.color === '#fab005' || w.color === '#66d9e8';
    return (
      <button
        key={id}
        type="button"
        onMouseEnter={() => setActive([id])}
        onMouseLeave={() => setActive(step !== null && guide ? guide.steps[step].wires : [])}
        title={`${w.from_ref}.${w.from_pin} → ${w.to_ref}.${w.to_pin}`}
        className="inline-grid size-6 place-items-center rounded-full text-[10px] font-bold cursor-pointer ring-1 ring-white/30"
        style={{ background: w.color, color: light ? '#212529' : '#fff' }}
      >
        {id}
      </button>
    );
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-2 xl:max-h-[760px] xl:overflow-y-auto xl:pe-1">
        <div className="text-sm font-semibold">{ar ? 'ترتيب التوصيل خطوة بخطوة' : 'Wiring order, step by step'}</div>
        <p className="text-xs text-faint">{ar ? 'اضغط على خطوة عشان تضوّي أسلاكها بالمخطط، أو مرّر على رقم السلك.' : 'Click a step to highlight its wires, or hover a wire number.'}</p>
        {(guide?.steps ?? []).map((s, i) => (
          <div
            key={s.title_en}
            onClick={() => {
              const next = step === i ? null : i;
              setStep(next);
              setActive(next === null ? [] : s.wires);
            }}
            className={cn('cursor-pointer rounded-lg border px-3 py-2.5', step === i ? 'border-signal bg-signal/10' : 'border-white/10 bg-surface hover:border-white/25')}
          >
            <div className="flex items-center gap-2 font-medium">
              <span className="grid size-5 place-items-center rounded-full bg-white/10 text-[11px]">{i + 1}</span>
              {ar ? s.title_ar : s.title_en}
            </div>
            <p className="mt-1 text-xs text-muted leading-relaxed">{ar ? s.tip_ar : s.tip_en}</p>
            <div className="mt-2 flex flex-wrap gap-1">{s.wires.map(chip)}</div>
            {step === i ? (
              <ul className="mt-2 space-y-1 text-[11px] text-muted" dir="ltr">
                {s.wires.map((id) => {
                  const w = byId.get(id);
                  return w ? (
                    <li key={id} className="flex items-center gap-1.5">
                      <span className="inline-block size-2.5 rounded-full" style={{ background: w.color }} />
                      <span className="font-mono">{id}</span>
                      <span className="font-mono">{w.from_ref}.{w.from_pin} → {w.to_ref}.{w.to_pin}</span>
                      <span className="text-faint">({ar ? w.color_name_ar : w.color_name_en})</span>
                    </li>
                  ) : null;
                })}
              </ul>
            ) : null}
          </div>
        ))}
        <div className="rounded-lg border border-white/10 bg-surface p-3 text-xs text-muted">
          <div className="mb-1 font-semibold text-ink">{t.wiringNotes}</div>
          <ul className="list-disc space-y-1 ps-4">{(ar ? run.wiring!.notes_ar ?? run.wiring!.notes : run.wiring!.notes).map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      </div>
      <div className="min-w-0 overflow-auto rounded-xl border border-white/10 bg-white">
        {highlight ? <style>{highlight}</style> : null}
        {svg === null ? (
          <div className="grid h-64 place-items-center text-sm text-[#495057]"><Loader2 className="size-4 animate-spin" /></div>
        ) : (
          <div className="wiring-svg [&_svg]:h-auto [&_svg]:max-w-none" dir="ltr" dangerouslySetInnerHTML={{ __html: svg }} />
        )}
      </div>
    </div>
  );
}

function Progress({ steps, at }: { steps: string[]; at: number }) {
  return (
    <ol className="space-y-2 rounded-xl border border-white/10 bg-surface p-4">
      {steps.map((s, i) => (
        <li key={s} className={cn('flex items-center gap-2 text-sm', i < at ? 'text-muted' : i === at ? 'text-signal' : 'text-faint')}>
          {i < at ? <CircleCheck className="size-4" /> : i === at ? <Loader2 className="size-4 animate-spin" /> : <span className="size-4 rounded-full border border-white/15" />}
          {s}
        </li>
      ))}
    </ol>
  );
}

function ErrorBox({ text }: { text: string }) {
  return <div className="rounded-md border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{text}</div>;
}

function Stat({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-lg bg-white/[0.04] px-3 py-2">
      <div className="text-[11px] text-faint">{label}</div>
      <div className={cn('text-lg font-bold tabular-nums', tone === 'bad' ? 'text-red-300' : tone === 'good' ? 'text-emerald-200' : 'text-ink')}>
        <span dir="ltr">{value}</span> <span className="text-xs font-normal text-faint">{unit}</span>
      </div>
    </div>
  );
}

function StatusPill({ status, t }: { status: AgentRunView['status']; t: (typeof T)['ar'] }) {
  const map = {
    awaiting_approval: { cls: 'border-signal/50 text-signal', label: t.waiting, Icon: Lock },
    approved: { cls: 'border-emerald-400/50 text-emerald-200', label: t.approved, Icon: CircleCheck },
    rejected: { cls: 'border-red-400/50 text-red-200', label: t.rejected, Icon: Ban },
    needs_input: { cls: 'border-white/20 text-muted', label: t.question, Icon: MessageSquare },
  }[status];
  return (
    <span className={cn('mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs', map.cls)}>
      <map.Icon className="size-3.5" />
      {map.label}
    </span>
  );
}
