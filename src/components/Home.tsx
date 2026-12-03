import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, ClipboardList, Clock, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useLang } from '@/src/lib/i18n';
import { agentApi, type RunSummary } from '@/src/lib/agentApi';
import { robotLabel } from '@/src/lib/labels';

const EXAMPLES = [
  { img: '/examples/line-follower.webp', ar: 'بدي روبوت متبع خط بأقل من 60 دينار', en: 'A line-following robot under 60 JD', tag_ar: 'متبع خط', tag_en: 'Line follower' },
  { img: '/examples/phone-car.webp', ar: 'بدي سيارة بتتحكم فيها من التلفون، ميزانيتي 40', en: 'A car I control from my phone, budget 40', tag_ar: 'سيارة بلوتوث', tag_en: 'Phone RC car' },
  { img: '/examples/obstacle.webp', ar: 'روبوت بيتجنب العوائق ب 45 دينار', en: 'An obstacle-avoiding robot for 45 JD', tag_ar: 'تجنب عوائق', tag_en: 'Obstacle avoider' },
  { img: '/examples/robot-arm.webp', ar: 'ابني بده ذراع روبوت صغير يمسك اغراض، معنا ميه دينار', en: 'My son wants a small robot arm that grabs things, we have 100', tag_ar: 'ذراع روبوت', tag_en: 'Robot arm' },
];

const COPY = {
  ar: {
    badge: 'وكيل ذكي لمحلات الروبوتات',
    title: 'عرض سعر كامل لأي روبوت، بدقائق',
    lead: 'اكتب طلب الزبون زي ما حكاه. البيرق بيختار القطع على قد الميزانية، بيقارن الأسعار، بيفحص إنها بتشتغل مع بعض، وبيجهز التوصيل والكود والهيكل. وإنت بتوافق قبل أي إشي نهائي.',
    placeholder: 'مثلاً: بدي روبوت متبع خط بأقل من 60 دينار',
    go: 'جهّز العرض',
    examples: 'جرّب مثال بكبسة وحدة',
    recent: 'آخر العروض',
    steps: [
      { title: 'اكتب الطلب', desc: 'بالعامية أو بالإنجليزي، مع الميزانية بالدينار.' },
      { title: 'الوكيل بيشتغل', desc: 'بيختار القطع، بيقارن المتاجر، وبيفحص الفولتية والتيار والأطراف.' },
      { title: 'راجع ووافق', desc: 'بتعدّل إذا بدك، وبعد الموافقة بتنزّل العرض والمخطط والكود وملف الطباعة.' },
    ],
    note: 'ما في أي طلب شراء أو دفع. الأسعار تقديرية لحد ما تتأكد مع المتجر.',
    status: { awaiting_approval: 'بانتظار موافقتك', approved: 'موافق عليه', rejected: 'مرفوض', needs_input: 'بحاجة جواب' } as Record<string, string>,
  },
  en: {
    badge: 'An AI agent for robotics shops',
    title: 'A complete robot quote in minutes',
    lead: "Type the customer's request as they said it. Albayraq picks parts within the budget, compares prices, checks they work together, and prepares wiring, code and a printable chassis. You approve before anything is final.",
    placeholder: 'e.g. a line-following robot under 60 JD',
    go: 'Prepare the quote',
    examples: 'Try an example in one click',
    recent: 'Recent quotes',
    steps: [
      { title: 'Type the request', desc: 'In Jordanian Arabic or English, with the budget in JOD.' },
      { title: 'The agent works', desc: 'Picks parts, compares stores, checks voltage, current and pins.' },
      { title: 'Review and approve', desc: 'Edit if needed; after approval, download the quote, schematic, code and print file.' },
    ],
    note: 'No orders or payments are made. Prices are estimates until confirmed with the store.',
    status: { awaiting_approval: 'Awaiting approval', approved: 'Approved', rejected: 'Rejected', needs_input: 'Needs an answer' } as Record<string, string>,
  },
};

const STATUS_TONE: Record<string, string> = {
  awaiting_approval: 'bg-amber-300/15 text-amber-200',
  approved: 'bg-emerald-400/15 text-emerald-200',
  rejected: 'bg-red-400/15 text-red-200',
  needs_input: 'bg-sky-400/15 text-sky-200',
};

export function Home({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang } = useLang();
  const c = COPY[lang];
  const ar = lang === 'ar';
  const [text, setText] = useState('');
  const [recent, setRecent] = useState<RunSummary[]>([]);
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const go = (q: string) => q.trim().length >= 3 && onNavigate(`/agent?q=${encodeURIComponent(q.trim())}`);
  const icons = [ClipboardList, Search, ShieldCheck];

  useEffect(() => {
    agentApi
      .list()
      .then((r) => setRecent(r.items.filter((x) => x.status !== 'needs_input').slice(0, 6)))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-14 py-4 sm:py-8">
      <section className="fade-up mx-auto max-w-3xl space-y-5 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-signal/25 bg-signal/[0.07] px-3 py-1 text-xs text-signal">
          <Sparkles className="size-3.5" />
          {c.badge}
        </span>
        <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
          <span className="bg-gradient-to-l from-signal via-white to-signal bg-clip-text text-transparent">{c.title}</span>
        </h1>
        <p className="mx-auto max-w-2xl leading-relaxed text-muted">{c.lead}</p>
        <div className="glass-card rounded-2xl p-3 text-start transition-colors focus-within:border-signal/40">
          <textarea
            dir="auto"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                go(text);
              }
            }}
            placeholder={c.placeholder}
            className="w-full resize-none bg-transparent px-2 py-1 text-lg text-white placeholder:text-faint focus:outline-none"
          />
          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={text.trim().length < 3}
              onClick={() => go(text)}
              className="btn-glow inline-flex items-center gap-2 rounded-xl bg-signal px-6 py-3 font-bold text-signal-ink disabled:opacity-40 cursor-pointer"
            >
              {c.go}
              <Arrow className="size-4" />
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-center text-sm font-semibold text-muted">{c.examples}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {EXAMPLES.map((ex, i) => (
            <button
              key={ex.img}
              type="button"
              onClick={() => go(ex.ar)}
              className="glass-card card-lift fade-up group overflow-hidden rounded-2xl text-start cursor-pointer"
              style={{ animationDelay: `${120 + i * 80}ms` }}
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#3a1626] to-[#140509]">
                <img src={ex.img} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute top-2 start-2 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] text-signal backdrop-blur">{ar ? ex.tag_ar : ex.tag_en}</span>
              </div>
              <div className="flex items-end justify-between gap-2 p-3">
                <p dir="rtl" className="text-xs leading-relaxed text-muted line-clamp-2 sm:text-sm">{ex.ar}</p>
                <Arrow className="size-4 shrink-0 text-signal opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {c.steps.map((s, i) => {
          const Icon = icons[i];
          return (
            <div key={s.title} className="glass-card rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-signal/12 text-signal">
                  <Icon className="size-5" />
                </span>
                <span className="text-3xl font-bold text-white/10">{i + 1}</span>
              </div>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{s.desc}</p>
            </div>
          );
        })}
      </section>

      {recent.length ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Clock className="size-4" />
            {c.recent}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onNavigate(`/agent?run=${r.id}`)}
                className="glass-card card-lift flex flex-col gap-1.5 rounded-xl p-4 text-start cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{r.robot_type ? robotLabel(r.robot_type, lang) : r.robot_label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_TONE[r.status] ?? 'bg-white/10'}`}>{c.status[r.status] ?? r.status}</span>
                </div>
                <p dir="auto" className="text-xs text-faint line-clamp-1">{r.request}</p>
                <div className="text-sm tabular-nums text-signal" dir="ltr" style={{ textAlign: ar ? 'right' : 'left' }}>
                  {r.total_jod.toFixed(2)} JD{r.budget_jod ? <span className="text-faint"> / {r.budget_jod}</span> : null}
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <p className="flex items-center justify-center gap-2 text-center text-xs text-faint">
        <CircleCheck className="size-3.5 shrink-0" />
        {c.note}
      </p>
    </div>
  );
}
