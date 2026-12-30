'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, CheckCircle2, Sparkles, ArrowLeft } from 'lucide-react';
import { useStore } from '@/components/StoreContext';

const OLD_MODELS = [
  { name: 'iPhone 15 Pro Max', base: 3400 },
  { name: 'iPhone 15 / 15 Plus', base: 2300 },
  { name: 'iPhone 14 Pro Max', base: 2600 },
  { name: 'iPhone 13 Pro / 13', base: 1550 },
  { name: 'Samsung Galaxy S24 Ultra', base: 3100 },
  { name: 'Samsung Galaxy S23 Ultra', base: 2250 },
  { name: 'Samsung Galaxy A54 / A53', base: 720 },
  { name: 'Xiaomi 14 / 13 Pro', base: 1850 },
  { name: 'Redmi Note 13 Pro / 12 Pro', base: 650 },
  { name: 'Google Pixel 8 Pro', base: 1950 },
  { name: 'OnePlus 12 / 11', base: 1900 },
];

export default function TradeInPage() {
  const { setTradeIn, tradeIn, formatMoney, showToast } = useStore();
  const [model, setModel] = useState(OLD_MODELS[0].name);
  const [storage, setStorage] = useState<'128GB' | '256GB' | '512GB'>('256GB');
  const [condition, setCondition] = useState<'excellent' | 'good' | 'fair'>('excellent');
  const [battery, setBattery] = useState<'90+' | '80-89' | '<80'>('90+');

  const estimatedCredit = useMemo(() => {
    const found = OLD_MODELS.find((m) => m.name === model) || OLD_MODELS[0];
    const storageMult = storage === '512GB' ? 1.15 : storage === '256GB' ? 1.05 : 0.94;
    const condMult = condition === 'excellent' ? 1.0 : condition === 'good' ? 0.84 : 0.62;
    const batMult = battery === '90+' ? 1.0 : battery === '80-89' ? 0.92 : 0.82;
    return Math.round((found.base * storageMult * condMult * batMult) / 10) * 10;
  }, [model, storage, condition, battery]);

  const condLabel = condition === 'excellent' ? 'ممتازة (كالجديد)' : condition === 'good' ? 'جيدة (خدوش خفيفة)' : 'متوسطة (تحتاج صيانة بسيطة)';

  const handleSave = () => {
    setTradeIn({ model, storage, condition: condLabel, credit: estimatedCredit });
    showToast(`♻️ تم حفظ رصيد الاستبدال (${formatMoney(estimatedCredit)}) لعرض الصافي على كل الهواتف!`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/70 via-teal-50/30 to-white dark:from-[#041410] dark:via-slate-950 dark:to-slate-950 pb-14">
      {/* Eco-Emerald & Mint Sustainability Exchange Studio Banner */}
      <section className="relative overflow-hidden bg-gradient-to-l from-emerald-950 via-teal-900 to-emerald-800 text-white border-b border-emerald-400/25">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_25%,rgba(52,211,153,0.28),transparent_45%),radial-gradient(circle_at_85%_75%,rgba(45,212,191,0.22),transparent_42%)]" />
        <div className="relative max-w-4xl mx-auto px-4 py-10 text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-300/40 text-emerald-200 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            برنامج الترقية والاستبدال الأخضر — Eco Trade-In Studio
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold flex items-center justify-center gap-2.5">
            <RefreshCw className="w-8 h-8 text-emerald-300" />
            استبدل هاتفك القديم بخصم فوري
          </h1>
          <p className="text-sm text-emerald-100/85 max-w-xl mx-auto">
            قيّم جهازك الحالي في 4 خطوات سريعة واحصل على قسيمة استبدال فورية تُخصم تلقائياً من أسعار جميع هواتف المتجر.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 pt-8 space-y-6">
      <div className="grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-7 bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 rounded-3xl p-6 space-y-5 shadow-md shadow-emerald-900/5">
          <label className="block text-xs font-bold space-y-2">
            <span>1. اختر موديل هاتفك الحالي</span>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
            >
              {OLD_MODELS.map((m) => (
                <option key={m.name} value={m.name}>{m.name}</option>
              ))}
            </select>
          </label>

          <div className="space-y-2">
            <span className="block text-xs font-bold">2. سعة التخزين</span>
            <div className="grid grid-cols-3 gap-2">
              {(['128GB', '256GB', '512GB'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStorage(st)}
                  className={`py-2.5 rounded-xl border text-xs font-extrabold ${
                    storage === st ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'border-emerald-200 dark:border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold">3. حالة الشاشة والهيكل</span>
            <div className="grid gap-2">
              {[
                { id: 'excellent' as const, t: 'ممتازة (كالجديد)', d: 'بدون خدوش أو كسور، يعمل 100%' },
                { id: 'good' as const, t: 'جيدة جداً', d: 'خدوش استخدام خفيفة جداً غير مؤثرة' },
                { id: 'fair' as const, t: 'متوسطة', d: 'خدوش واضحة أو أثر سقوط بسيط' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCondition(c.id)}
                  className={`p-3 rounded-xl border text-right ${
                    condition === c.id
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                  }`}
                >
                  <strong className="block text-xs">{c.t}</strong>
                  <span className="text-[11px] text-slate-500">{c.d}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold">4. صحة البطارية</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: '90+' as const, l: '90% فأكثر' },
                { id: '80-89' as const, l: '80% - 89%' },
                { id: '<80' as const, l: 'أقل من 80%' },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBattery(b.id)}
                  className={`py-2 rounded-xl border text-xs font-bold ${
                    battery === b.id ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {b.l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="md:col-span-5 bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 text-white border-2 border-dashed border-emerald-400/50 rounded-3xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300 border-b border-dashed border-emerald-400/30 pb-3">
            <span>🎟️ قسيمة تقييم استبدال فورية</span>
            <span className="font-mono">ECO-TRADE</span>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-emerald-200">قيمة الاستبدال التقديرية</span>
            <div className="text-4xl font-extrabold text-emerald-300">{formatMoney(estimatedCredit)}</div>
            <p className="text-xs text-emerald-100/75">
              {model} • {storage} • {condLabel}
            </p>
          </div>

          <ul className="space-y-2 text-xs text-slate-200">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> فحص سريع عند التسليم خلال 5 دقائق</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> نقل مجاني وآمن لبياناتك للجهاز الجديد</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> يُخصم المبلغ مباشرةً من سعر الهاتف الجديد</li>
          </ul>

          <button
            type="button"
            onClick={handleSave}
            className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition"
          >
            ♻️ اعتماد القيمة وحساب الصافي في المتجر
          </button>

          {tradeIn && (
            <div className="p-3 rounded-2xl bg-white/10 text-xs flex items-center justify-between gap-2">
              <span>معتمد حالياً: <strong>{formatMoney(tradeIn.credit)}</strong></span>
              <button type="button" onClick={() => setTradeIn(null)} className="text-rose-300 underline">إلغاء</button>
            </div>
          )}

          <Link
            href="/"
            className="w-full py-2.5 rounded-xl border border-white/20 hover:bg-white/10 text-center text-xs font-bold flex items-center justify-center gap-1.5"
          >
            تصفح الهواتف الجديدة بالصافي
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </aside>
      </div>
      </div>
    </div>
  );
}
