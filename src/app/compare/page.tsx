'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Scale, ShoppingCart, Plus, X, Trophy } from 'lucide-react';
import type { PublicPhone } from '@/lib/types';
import { useStore } from '@/components/StoreContext';
import { PhoneVisual } from '@/components/PhoneVisual';

export default function ComparePage() {
  const { compareSlugs, toggleCompare, clearCompare, addToCart, formatMoney } = useStore();
  const [allPhones, setAllPhones] = useState<PublicPhone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/phones')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setAllPhones(d.phones);
      })
      .finally(() => setLoading(false));
  }, []);

  const selected = useMemo(() => {
    const chosen = compareSlugs
      .map((slug) => allPhones.find((p) => p.slug === slug))
      .filter((p): p is PublicPhone => Boolean(p));
    if (chosen.length >= 2) return chosen;
    return chosen.length ? chosen : allPhones.slice(0, 3);
  }, [allPhones, compareSlugs]);

  const lowestPrice = selected.length ? Math.min(...selected.map((p) => Math.min(...p.variants.map((v) => v.price)))) : 0;
  const maxCamera = selected.length ? Math.max(...selected.map((p) => p.cameraMainMp)) : 0;
  const maxBattery = selected.length ? Math.max(...selected.map((p) => p.batteryMah)) : 0;
  const maxCharge = selected.length ? Math.max(...selected.map((p) => p.chargingWatts)) : 0;
  const maxRam = selected.length ? Math.max(...selected.map((p) => p.ramGb)) : 0;
  const maxWarranty = selected.length ? Math.max(...selected.map((p) => p.warrantyMonths)) : 0;

  return (
    <div className="min-h-screen bg-violet-50/40 dark:bg-[#090814] pb-12">
      {/* Cyber Cyan & Violet Spec Arena Banner */}
      <section className="relative overflow-hidden bg-gradient-to-l from-indigo-950 via-violet-950 to-cyan-950 text-white border-b border-cyan-400/25">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'linear-gradient(to right, rgba(34,211,238,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.22) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-400/15 border border-cyan-300/35 text-cyan-200 text-xs font-bold">
              ⚡ مختبر المقارنة التقنية — VS Arena
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold flex items-center gap-2.5">
              <Scale className="w-8 h-8 text-cyan-300" />
              مقارنة حتى 3 أجهزة جنباً إلى جنب
            </h1>
            <p className="text-sm text-violet-200">
              يتم إبراز الأفضل في كل معيار تلقائياً مع أشرطة قياس بصرية للأداء والبطارية والكاميرا.
            </p>
          </div>
          {compareSlugs.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-rose-500/30 border border-white/20 text-xs font-bold"
            >
              مسح اختياراتي
            </button>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
      {/* اختيار سريع للأجهزة */}
      <div className="bg-white dark:bg-slate-900/90 border border-violet-200/80 dark:border-violet-900/60 rounded-2xl p-4 shadow-sm">
        <p className="text-xs font-bold text-violet-700 dark:text-cyan-300 mb-2">اختر أو استبدل حتى 3 أجهزة داخل حلبة المقارنة:</p>
        <div className="flex flex-wrap gap-2">
          {allPhones.map((p) => {
            const active = compareSlugs.includes(p.slug);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleCompare(p.slug, p.name)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition ${
                  active
                    ? 'bg-gradient-to-l from-violet-600 to-cyan-600 text-white border-transparent shadow-sm'
                    : 'bg-violet-50/50 dark:bg-slate-800 border-violet-200 dark:border-slate-700 hover:border-cyan-500'
                }`}
              >
                {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                {p.name}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-500">جاري تحميل المقارنة…</div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm">
          <table className="w-full text-sm border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="p-4 text-right w-40 bg-slate-50 dark:bg-slate-800/60 font-extrabold">المعيار</th>
                {selected.map((p) => {
                  const v = p.variants.find((x) => x.stockQty > 0) || p.variants[0];
                  return (
                    <th key={p.id} className="p-4 text-center align-top">
                      <Link href={`/phones/${p.slug}`} className="block group">
                        <PhoneVisual name={p.name} brand={p.brandName} colorHex={v.colorHex} layout={p.cameraLayout} size="sm" />
                        <span className="block mt-2 text-xs text-blue-600 font-bold">{p.brandName}</span>
                        <strong className="block text-base group-hover:text-blue-600">{p.name}</strong>
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">السعر الابتدائي</td>
                {selected.map((p) => {
                  const minP = Math.min(...p.variants.map((v) => v.price));
                  const win = minP === lowestPrice;
                  return (
                    <td key={p.id} className={`p-3.5 text-center font-extrabold ${win ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : ''}`}>
                      {win && <Trophy className="w-3.5 h-3.5 inline ml-1" />}
                      {formatMoney(minP)}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">المعالج</td>
                {selected.map((p) => <td key={p.id} className="p-3.5 text-center">{p.chipset}</td>)}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">الشاشة</td>
                {selected.map((p) => <td key={p.id} className="p-3.5 text-center">{p.displaySize}&quot; {p.displayType} ({p.refreshRateHz}Hz)</td>)}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">الذاكرة (RAM)</td>
                {selected.map((p) => (
                  <td key={p.id} className={`p-3.5 text-center font-bold ${p.ramGb === maxRam ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : ''}`}>
                    {p.ramGb} GB
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">السعات المتوفرة</td>
                {selected.map((p) => (
                  <td key={p.id} className="p-3.5 text-center">
                    {[...new Set(p.variants.map((v) => `${v.storageGb}GB`))].join(' / ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-violet-50/70 dark:bg-violet-950/30">الكاميرا الرئيسية</td>
                {selected.map((p) => (
                  <td key={p.id} className={`p-3.5 text-center ${p.cameraMainMp === maxCamera ? 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-800 dark:text-cyan-300 font-bold' : ''}`}>
                    {p.cameraMainMp === maxCamera && <Trophy className="w-3.5 h-3.5 inline ml-1 text-amber-500" />}
                    {p.cameraMainMp} MP
                    <div className="mx-auto mt-1.5 h-1.5 w-24 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-l from-violet-500 to-cyan-400" style={{ width: `${Math.round((p.cameraMainMp / Math.max(1, maxCamera)) * 100)}%` }} />
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 mt-1">{p.cameraDetailsAr}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-violet-50/70 dark:bg-violet-950/30">البطارية</td>
                {selected.map((p) => (
                  <td key={p.id} className={`p-3.5 text-center font-bold ${p.batteryMah === maxBattery ? 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-800 dark:text-cyan-300' : ''}`}>
                    {p.batteryMah === maxBattery && <Trophy className="w-3.5 h-3.5 inline ml-1 text-amber-500" />}
                    {p.batteryMah} mAh
                    <div className="mx-auto mt-1.5 h-1.5 w-24 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-l from-emerald-500 to-cyan-400" style={{ width: `${Math.round((p.batteryMah / Math.max(1, maxBattery)) * 100)}%` }} />
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-violet-50/70 dark:bg-violet-950/30">سرعة الشحن</td>
                {selected.map((p) => (
                  <td key={p.id} className={`p-3.5 text-center font-bold ${p.chargingWatts === maxCharge ? 'bg-cyan-50 dark:bg-cyan-950/30 text-cyan-800 dark:text-cyan-300' : ''}`}>
                    {p.chargingWatts === maxCharge && <Trophy className="w-3.5 h-3.5 inline ml-1 text-amber-500" />}
                    {p.chargingWatts}W
                    <div className="mx-auto mt-1.5 h-1.5 w-24 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-l from-amber-500 to-cyan-400" style={{ width: `${Math.round((p.chargingWatts / Math.max(1, maxCharge)) * 100)}%` }} />
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">الضمان الرسمي</td>
                {selected.map((p) => (
                  <td key={p.id} className={`p-3.5 text-center font-bold ${p.warrantyMonths === maxWarranty ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : ''}`}>
                    {p.warrantyMonths} شهراً
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-3.5 font-bold bg-slate-50 dark:bg-slate-800/40">المخزون والشراء</td>
                {selected.map((p) => {
                  const v = p.variants.find((x) => x.stockQty > 0) || p.variants[0];
                  return (
                    <td key={p.id} className="p-4 text-center">
                      <button
                        type="button"
                        disabled={v.stockQty < 1}
                        onClick={() => addToCart(p, v, 1)}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        {v.stockQty < 1 ? 'نفد المخزون' : 'أضف للسلة'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
