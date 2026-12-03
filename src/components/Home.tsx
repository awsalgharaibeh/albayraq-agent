import { useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, ClipboardList, Search, ShieldCheck } from 'lucide-react';
import { useLang } from '@/src/lib/i18n';

const EXAMPLES = [
  'بدي روبوت متبع خط بأقل من 60 دينار',
  'بدي سيارة بتتحكم فيها من التلفون، ميزانيتي 40',
  'روبوت بيبعد عن الحيطان لمشروع تخرج',
];

const COPY = {
  ar: {
    title: 'عرض سعر كامل لأي روبوت، بدقائق',
    lead: 'اكتب طلب الزبون زي ما حكاه. البيرق بيختار القطع على قد الميزانية، بيقارن الأسعار، بيفحص إنها بتشتغل مع بعض، وبيجهز التوصيل والكود والهيكل. وإنت بتوافق قبل أي إشي نهائي.',
    placeholder: 'مثلاً: بدي روبوت متبع خط بأقل من 60 دينار',
    go: 'جهّز العرض',
    examples: 'أمثلة:',
    steps: [
      { title: 'اكتب الطلب', desc: 'بالعامية أو بالإنجليزي، مع الميزانية بالدينار.' },
      { title: 'الوكيل بيشتغل', desc: 'بيختار القطع، بيقارن المتاجر، وبيفحص الفولتية والتيار والأطراف.' },
      { title: 'راجع ووافق', desc: 'بتعدّل إذا بدك، وبعد الموافقة بتنزّل العرض والمخطط والكود وملف الطباعة.' },
    ],
    note: 'ما في أي طلب شراء أو دفع. الأسعار تقديرية لحد ما تتأكد مع المتجر.',
  },
  en: {
    title: 'A complete robot quote in minutes',
    lead: "Type the customer's request as they said it. Albayraq picks parts within the budget, compares prices, checks they work together, and prepares wiring, code and a printable chassis. You approve before anything is final.",
    placeholder: 'e.g. a line-following robot under 60 JD',
    go: 'Prepare the quote',
    examples: 'Examples:',
    steps: [
      { title: 'Type the request', desc: 'In Jordanian Arabic or English, with the budget in JOD.' },
      { title: 'The agent works', desc: 'Picks parts, compares stores, checks voltage, current and pins.' },
      { title: 'Review and approve', desc: 'Edit if needed; after approval, download the quote, schematic, code and print file.' },
    ],
    note: 'No orders or payments are made. Prices are estimates until confirmed with the store.',
  },
};

export function Home({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang } = useLang();
  const c = COPY[lang];
  const [text, setText] = useState('');
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const go = (q: string) => q.trim().length >= 3 && onNavigate(`/agent?q=${encodeURIComponent(q.trim())}`);
  const icons = [ClipboardList, Search, ShieldCheck];

  return (
    <div className="space-y-14 py-6">
      <section className="mx-auto max-w-3xl text-center space-y-5">
        <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{c.title}</h1>
        <p className="text-muted leading-relaxed">{c.lead}</p>
        <div className="rounded-xl border border-white/10 bg-surface p-3 text-start">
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
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-faint">{c.examples}</span>
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" dir="rtl" onClick={() => setText(ex)} className="rounded-full border border-white/12 px-3 py-1 text-muted hover:text-ink hover:border-signal/50 cursor-pointer">
                  {ex}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={text.trim().length < 3}
              onClick={() => go(text)}
              className="inline-flex items-center gap-2 rounded-lg bg-signal px-5 py-2.5 font-semibold text-signal-ink hover:brightness-105 disabled:opacity-40 cursor-pointer"
            >
              {c.go}
              <Arrow className="size-4" />
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {c.steps.map((s, i) => {
          const Icon = icons[i];
          return (
            <div key={s.title} className="rounded-xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center gap-2 text-signal">
                <Icon className="size-5" />
                <span className="text-sm font-semibold">{i + 1}</span>
              </div>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted leading-relaxed">{s.desc}</p>
            </div>
          );
        })}
      </section>

      <p className="flex items-center justify-center gap-2 text-xs text-faint">
        <CircleCheck className="size-3.5" />
        {c.note}
      </p>
    </div>
  );
}
