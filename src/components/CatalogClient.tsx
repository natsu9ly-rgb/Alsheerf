'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search, SlidersHorizontal, Scale, ShoppingCart, Sparkles, Battery, Camera, Cpu, ShieldCheck, RotateCcw, Heart, Flame, Clock, X,
} from 'lucide-react';
import type { Brand, PublicPhone } from '@/lib/types';
import { useStore } from './StoreContext';
import { PhoneVisual } from './PhoneVisual';
import { trackEvent } from '@/lib/tracker';
import { triggerHaptic } from './MobileEnhancements';

interface Props {
  phones: PublicPhone[];
  brands: Brand[];
}

export function CatalogClient({ phones, brands }: Props) {
  const { addToCart, toggleCompare, compareSlugs, wishlistSlugs, toggleWishlist, tradeIn, openChatWithPrompt, formatMoney } = useStore();

  const [countdown, setCountdown] = useState('04:32:18');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setCountdown(`${h}:${m}:${s}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const flashDeals = useMemo(
    () => phones.filter((p) => p.variants.some((v) => v.stockQty > 0 && v.compareAtPrice && v.compareAtPrice > v.price)).slice(0, 4),
    [phones]
  );

  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('all');
  const [maxPrice, setMaxPrice] = useState<number>(8000);
  const [minRam, setMinRam] = useState<number>(0);
  const [minStorage, setMinStorage] = useState<number>(0);
  const [minCamera, setMinCamera] = useState<number>(0);
  const [minBattery, setMinBattery] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'battery' | 'camera' | 'rating'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [sheetDragY, setSheetDragY] = useState(0);
  const sheetRef = useRef<{ y: number; t: number } | null>(null);
  const activeFilterCount =
    (brand !== 'all' ? 1 : 0) +
    (maxPrice < 8000 ? 1 : 0) +
    (minRam > 0 ? 1 : 0) +
    (minStorage > 0 ? 1 : 0) +
    (minCamera > 0 ? 1 : 0) +
    (minBattery > 0 ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return phones
      .filter((p) => {
        const activeVars = p.variants;
        const minVarPrice = Math.min(...activeVars.map((v) => v.price));
        const maxVarStorage = Math.max(...activeVars.map((v) => v.storageGb));
        const maxVarRam = Math.max(...activeVars.map((v) => v.ramGb), p.ramGb);
        const totalStock = activeVars.reduce((a, v) => a + v.stockQty, 0);

        if (brand !== 'all' && p.brandSlug !== brand) return false;
        if (minVarPrice > maxPrice) return false;
        if (minRam > 0 && maxVarRam < minRam) return false;
        if (minStorage > 0 && maxVarStorage < minStorage) return false;
        if (minCamera > 0 && p.cameraMainMp < minCamera) return false;
        if (minBattery > 0 && p.batteryMah < minBattery) return false;
        if (inStockOnly && totalStock < 1) return false;
        if (query) {
          const hay = `${p.name} ${p.brandName} ${p.chipset} ${p.descriptionAr} ${p.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = Math.min(...a.variants.map((v) => v.price));
        const pb = Math.min(...b.variants.map((v) => v.price));
        if (sortBy === 'price-asc') return pa - pb;
        if (sortBy === 'price-desc') return pb - pa;
        if (sortBy === 'battery') return b.batteryMah - a.batteryMah;
        if (sortBy === 'camera') return b.cameraMainMp - a.cameraMainMp;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        return Number(b.isFeatured) - Number(a.isFeatured) || b.ratingAvg - a.ratingAvg;
      });
  }, [phones, q, brand, maxPrice, minRam, minStorage, minCamera, minBattery, inStockOnly, sortBy]);

  useEffect(() => {
    const clean = q.trim();
    if (clean.length < 2) return;
    const t = setTimeout(() => {
      trackEvent('search', { query: clean, resultsCount: filtered.length });
    }, 900);
    return () => clearTimeout(t);
  }, [q, filtered.length]);

  useEffect(() => {
    if (brand && brand !== 'all') {
      const bObj = brands.find((x) => x.slug === brand);
      trackEvent('brand_filter', { brand: bObj ? bObj.name : brand });
    }
  }, [brand, brands]);

  const resetFilters = () => {
    setQ('');
    setBrand('all');
    setMaxPrice(8000);
    setMinRam(0);
    setMinStorage(0);
    setMinCamera(0);
    setMinBattery(0);
    setInStockOnly(false);
    setSortBy('featured');
  };

  return (
    <div>
      {/* Futuristic Bento-Grid Cyber Hardware Hero (100% Distinct from Al-Sharif Editorial) */}
      <section className="max-w-7xl mx-auto px-4 pt-6 pb-4">
        <div className="grid lg:grid-cols-12 gap-4">
          {/* البطاقة الرئيسية السوداء بتدرج نيون سيبراني */}
          <div className="lg:col-span-7 relative overflow-hidden rounded-[28px] bg-[#070b17] text-white p-7 sm:p-10 border border-indigo-500/30 shadow-2xl flex flex-col justify-between gap-6">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(99,102,241,0.38),transparent_48%),radial-gradient(circle_at_85%_85%,rgba(6,182,212,0.28),transparent_45%)] pointer-events-none" />
            <div
              className="absolute inset-0 opacity-[0.14] pointer-events-none"
              style={{
                backgroundImage: 'linear-gradient(to right, rgba(34,211,238,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.4) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }}
            />
            <div className="relative z-10 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                NEXT-GEN MOBILE LAB • LIVE STOCK &amp; AI
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold leading-[1.18] tracking-tight">
                أحدث الهواتف الرائدة… <span className="text-transparent bg-clip-text bg-gradient-to-l from-cyan-300 via-indigo-300 to-violet-400">بمواصفات دقيقة</span>
              </h1>
              <p className="text-slate-300 text-sm sm:text-base max-w-xl leading-relaxed">
                قارن المعالجات والكاميرات والبطاريات بالأرقام الفعلية، احسب قيمة استبدال جهازك القديم، واحصل على ترشيح ذكي فوري خلال ثوانٍ.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href="#catalog"
                  className="px-6 py-3 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-400/25 transition"
                >
                  تصفح الكتالوج ({phones.length})
                </a>
                <button
                  type="button"
                  onClick={() => openChatWithPrompt('أريد هاتفاً جديداً، ساعدني أختار حسب ميزانيتي واستخدامي')}
                  className="px-5 py-3 rounded-full bg-indigo-600/80 hover:bg-indigo-500 border border-indigo-400/50 text-white font-bold text-sm transition flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-cyan-300" />
                  تشغيل مستشار المبيعات AI
                </button>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2 pt-3 border-t border-white/10 text-[11px]">
              <span className="text-cyan-300 font-mono">AI PROMPTS:</span>
              {[
                'أفضل 3 هواتف للألعاب تحت 2500 د.ل',
                'أقوى كاميرا تحت 5000 د.ل',
                'Best battery phone under 2000',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => openChatWithPrompt(prompt)}
                  className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-cyan-400/20 border border-white/15 text-slate-200 transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* عمود Bento الأيسر: أجهزة الفلاجشيب + بطاقات المزايا التقنية */}
          <div className="lg:col-span-5 grid grid-rows-[1fr_auto] gap-4">
            <div className="grid grid-cols-2 gap-4">
              {phones.slice(0, 2).map((ph) => {
                const v = ph.variants[0];
                return (
                  <Link
                    key={ph.id}
                    href={`/phones/${ph.slug}`}
                    className="group p-4 rounded-[26px] bg-white dark:bg-[#0d1222] border border-slate-200 dark:border-indigo-500/25 hover:border-indigo-500 shadow-sm hover:shadow-xl transition flex flex-col items-center justify-between text-center"
                  >
                    <span className="self-start px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-300 font-mono text-[10px] font-bold">
                      {ph.brandName}
                    </span>
                    <div className="my-2">
                      <PhoneVisual name={ph.name} brand={ph.brandName} colorHex={v.colorHex} layout={ph.cameraLayout} size="sm" />
                    </div>
                    <div>
                      <strong className="block text-sm group-hover:text-indigo-600 dark:group-hover:text-cyan-300 transition">{ph.name}</strong>
                      <span className="block text-[11px] font-mono text-slate-500 mt-0.5">{ph.cameraMainMp}MP • {ph.batteryMah}mAh</span>
                      <span className="block mt-1 font-extrabold text-indigo-600 dark:text-cyan-400 text-sm">{formatMoney(v.price)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3.5 rounded-[22px] bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
                <strong className="block font-mono text-base">0%</strong>
                <span className="text-[11px] text-indigo-100">تقسيط ميسّر</span>
              </div>
              <div className="p-3.5 rounded-[22px] bg-slate-900 dark:bg-[#0d1222] text-white border border-cyan-400/30">
                <strong className="block font-mono text-base text-cyan-300">24M</strong>
                <span className="text-[11px] text-slate-300">ضمان رسمي</span>
              </div>
              <Link href="/trade-in" className="p-3.5 rounded-[22px] bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition">
                <strong className="block font-mono text-base">♻️</strong>
                <span className="text-[11px] font-bold">استبدل جهازك</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* شريط عروض الفلاش السيبراني (Cyber Neon Ticker) */}
      {flashDeals.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 pt-4">
          <div className="rounded-[26px] bg-[#080d1b] text-white p-5 border border-cyan-500/30 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 grid place-items-center">
                  <Flame className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-bold text-base sm:text-lg flex items-center gap-2">
                    عروض الفلاش السريعة
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300">LIVE DROP</span>
                  </h2>
                  <p className="text-xs text-slate-400">تخفيضات حصرية محدودة الوقت على أجهزة الفلاجشيب</p>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] border border-cyan-400/40 text-cyan-300 font-mono font-bold text-sm" dir="ltr">
                <Clock className="w-4 h-4 text-rose-400" />
                {countdown}
              </div>
            </div>
            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {flashDeals.map((ph) => {
                const v = ph.variants.find((x) => x.stockQty > 0 && x.compareAtPrice && x.compareAtPrice > x.price) || ph.variants[0];
                const off = v.compareAtPrice ? Math.round((1 - v.price / v.compareAtPrice) * 100) : 0;
                return (
                  <Link
                    key={ph.id}
                    href={`/phones/${ph.slug}`}
                    className="min-w-[260px] sm:min-w-0 shrink-0 snap-start p-3.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] active:scale-[0.98] border border-white/10 hover:border-cyan-400/50 flex items-center gap-3 transition"
                  >
                    <PhoneVisual name={ph.name} brand={ph.brandName} colorHex={v.colorHex} layout={ph.cameraLayout} size="sm" />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-mono text-[10px] font-extrabold mb-1">-{off}% OFF</span>
                      <strong className="block text-sm truncate text-white">{ph.name}</strong>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <strong className="text-sm text-cyan-300">{formatMoney(v.price)}</strong>
                        {v.compareAtPrice && <del className="text-[11px] text-slate-400">{formatMoney(v.compareAtPrice)}</del>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* شريط الفلاتر والكتالوج */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-extrabold">جميع الهواتف النقالة</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              عرض {filtered.length} من أصل {phones.length} جهاز متاح — فلترة فورية بالمواصفات الفعلية
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ابحث بالاسم أو المعالج…"
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold"
              aria-label="ترتيب"
            >
              <option value="featured">الأكثر تميزاً</option>
              <option value="price-asc">السعر: الأقل أولاً</option>
              <option value="price-desc">السعر: الأعلى أولاً</option>
              <option value="camera">أقوى كاميرا</option>
              <option value="battery">أكبر بطارية</option>
              <option value="rating">الأعلى تقييماً</option>
            </select>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowFiltersMobile(true);
              }}
              className="lg:hidden relative px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
            >
              <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
              فلترة
              {activeFilterCount > 0 && (
                <span className="min-w-4 h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold grid place-items-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* أزرار الماركات السريعة مع توسيط تلقائي سلس على الجوال */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x snap-proximity pb-3 mb-4">
          <button
            type="button"
            onClick={(e) => {
              triggerHaptic(6);
              setBrand('all');
              e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }}
            className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 snap-center border transition active:scale-95 ${
              brand === 'all'
                ? 'bg-slate-900 dark:bg-indigo-600 text-white border-transparent shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500'
            }`}
          >
            كل الماركات
          </button>
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={(e) => {
                triggerHaptic(6);
                setBrand(b.slug);
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 snap-center border transition active:scale-95 ${
                brand === b.slug
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white border-transparent shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* خلفية Bottom Sheet للفلاتر على الجوال */}
          {showFiltersMobile && (
            <div
              className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => setShowFiltersMobile(false)}
            />
          )}

          {/* لوحة الفلاتر المتقدمة (Bottom Sheet قابل للسحب على الجوال، وشريط جانبي على الحاسوب) */}
          <aside
            onTouchStart={(e) => {
              if (!showFiltersMobile || e.touches.length !== 1) return;
              if (e.currentTarget.scrollTop > 2) return;
              sheetRef.current = { y: e.touches[0].clientY, t: Date.now() };
            }}
            onTouchMove={(e) => {
              const s = sheetRef.current;
              if (!s || !showFiltersMobile || e.touches.length !== 1) return;
              const dy = e.touches[0].clientY - s.y;
              if (dy > 8 && e.currentTarget.scrollTop <= 0) {
                setSheetDragY(Math.min(dy, 260));
              }
            }}
            onTouchEnd={() => {
              const s = sheetRef.current;
              sheetRef.current = null;
              if (!s) return;
              const vel = sheetDragY / Math.max(1, Date.now() - s.t);
              if (sheetDragY > 85 || (sheetDragY > 40 && vel > 0.5)) {
                triggerHaptic(8);
                setShowFiltersMobile(false);
              }
              setSheetDragY(0);
            }}
            style={showFiltersMobile && sheetDragY ? { transform: `translateY(${sheetDragY}px)`, transition: 'none' } : undefined}
            className={`${
              showFiltersMobile
                ? 'fixed inset-x-0 bottom-0 z-50 max-h-[84dvh] overflow-y-auto rounded-t-3xl pb-[max(1.2rem,env(safe-area-inset-bottom))] animate-sheet-up overscroll-contain shadow-2xl'
                : 'hidden'
            } lg:static lg:block lg:col-span-3 lg:max-h-none lg:overflow-visible lg:rounded-2xl lg:pb-4 lg:shadow-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4 lg:sticky lg:top-24`}
          >
            <div className="lg:hidden w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 mb-2" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                فلترة بالمواصفات
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                >
                  <RotateCcw className="w-3 h-3" />
                  إعادة ضبط
                </button>
                <button
                  type="button"
                  onClick={() => setShowFiltersMobile(false)}
                  className="lg:hidden w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 grid place-items-center"
                  aria-label="إغلاق الفلاتر"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span>السعر الأقصى</span>
                <span className="text-blue-600 dark:text-blue-400">{formatMoney(maxPrice)}</span>
              </div>
              <input
                type="range"
                min={1000}
                max={8000}
                step={250}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">الذاكرة العشوائية (RAM)</label>
              <div className="grid grid-cols-4 gap-1.5 text-xs">
                {[0, 8, 12, 16].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMinRam(v)}
                    className={`py-1.5 rounded-lg border font-bold ${
                      minRam === v
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {v === 0 ? 'الكل' : `${v}GB+`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">سعة التخزين</label>
              <div className="grid grid-cols-4 gap-1.5 text-xs">
                {[0, 128, 256, 512].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMinStorage(v)}
                    className={`py-1.5 rounded-lg border font-bold ${
                      minStorage === v
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {v === 0 ? 'الكل' : `${v}G+`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">الكاميرا الرئيسية</label>
              <div className="grid grid-cols-4 gap-1.5 text-xs">
                {[0, 48, 100, 200].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMinCamera(v)}
                    className={`py-1.5 rounded-lg border font-bold ${
                      minCamera === v
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {v === 0 ? 'الكل' : `${v}MP+`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">البطارية</label>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {[0, 5000, 5800].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setMinBattery(v)}
                    className={`py-1.5 rounded-lg border font-bold ${
                      minBattery === v
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {v === 0 ? 'الكل' : `${v}+`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded accent-blue-600 w-4 h-4"
              />
              المتوفر في المخزون فقط
            </label>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setShowFiltersMobile(false);
              }}
              className="lg:hidden w-full py-3 rounded-xl bg-gradient-to-l from-indigo-600 to-cyan-500 text-white font-extrabold text-sm shadow-lg active:scale-[0.98] transition"
            >
              عرض النتائج ({filtered.length} جهاز)
            </button>
          </aside>

          {/* شبكة الهواتف */}
          <div className="lg:col-span-9">
            {!filtered.length ? (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center space-y-3">
                <p className="text-lg font-bold">😕 لم نجد هواتف تطابق كافة شروط الفلترة الحالية</p>
                <div className="flex justify-center gap-2 flex-wrap">
                  <button type="button" onClick={resetFilters} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">
                    عرض جميع الهواتف
                  </button>
                  <button
                    type="button"
                    onClick={() => openChatWithPrompt(`أبحث عن هاتف بميزانية ${maxPrice} د.ل`)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold"
                  >
                    🤖 اسأل مساعد المبيعات
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filtered.map((phone) => {
                  const defaultVar = phone.variants.find((v) => v.stockQty > 0) || phone.variants[0];
                  const totalStock = phone.variants.reduce((a, v) => a + v.stockQty, 0);
                  const isCompared = compareSlugs.includes(phone.slug);
                  const discount =
                    defaultVar.compareAtPrice && defaultVar.compareAtPrice > defaultVar.price
                      ? Math.round((1 - defaultVar.price / defaultVar.compareAtPrice) * 100)
                      : 0;

                  return (
                    <article
                      key={phone.id}
                      className="group bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm hover:shadow-xl hover:border-blue-500/40 transition flex flex-col"
                    >
                      <div className="relative p-5 bg-gradient-to-b from-slate-100 to-slate-50 dark:from-slate-800/80 dark:to-slate-900 flex flex-col items-center">
                        <div className="absolute top-3 right-3 flex flex-col gap-1">
                          {discount > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold">
                              خصم {discount}%
                            </span>
                          )}
                          {totalStock === 0 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-white text-[11px] font-bold">نفدت الكمية</span>
                          ) : totalStock <= 5 ? (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold">متبقي {totalStock}</span>
                          ) : null}
                        </div>

                        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleWishlist(phone.slug, phone.name)}
                            className={`w-9 h-9 rounded-xl border grid place-items-center transition ${
                              wishlistSlugs.includes(phone.slug)
                                ? 'bg-rose-500 text-white border-rose-500'
                                : 'bg-white/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-700 hover:border-rose-400'
                            }`}
                            title="المفضلة"
                            aria-label="المفضلة"
                          >
                            <Heart className={`w-4 h-4 ${wishlistSlugs.includes(phone.slug) ? 'fill-white' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(phone.slug, phone.name)}
                            className={`w-9 h-9 rounded-xl border grid place-items-center transition ${
                              isCompared
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-700 hover:border-blue-500'
                            }`}
                            title="إضافة للمقارنة"
                            aria-label="مقارنة"
                          >
                            <Scale className="w-4 h-4" />
                          </button>
                        </div>

                        <Link href={`/phones/${phone.slug}`} className="py-1 group-hover:scale-105 transition-transform">
                          <PhoneVisual
                            name={phone.name}
                            brand={phone.brandName}
                            colorHex={defaultVar.colorHex}
                            layout={phone.cameraLayout}
                            size="md"
                          />
                        </Link>

                        {/* دوائر الألوان المتوفرة */}
                        <div className="flex items-center gap-1.5 mt-2">
                          {phone.variants.map((v) => (
                            <span
                              key={v.id}
                              title={`${v.colorNameAr} (${v.storageGb}GB)`}
                              className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                              style={{ background: v.colorHex }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-600 dark:text-blue-400">{phone.brandName}</span>
                          <span className="text-amber-500 font-bold">★ {phone.ratingAvg} <span className="text-slate-400 font-normal">({phone.reviewsCount})</span></span>
                        </div>
                        <Link href={`/phones/${phone.slug}`} className="font-extrabold text-base hover:text-blue-600 transition">
                          {phone.name}
                        </Link>

                        <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 py-1">
                          <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center gap-1">
                            <Cpu className="w-3 h-3 text-blue-500" />
                            {defaultVar.ramGb}/{defaultVar.storageGb}G
                          </span>
                          <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center gap-1">
                            <Camera className="w-3 h-3 text-indigo-500" />
                            {phone.cameraMainMp}MP
                          </span>
                          <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center gap-1">
                            <Battery className="w-3 h-3 text-emerald-500" />
                            {phone.batteryMah}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>ضمان رسمي {phone.warrantyMonths} شهراً</span>
                        </div>

                        <div className="mt-auto pt-2">
                          <div className="flex items-baseline gap-2">
                            <strong className="text-lg font-extrabold text-slate-900 dark:text-white">
                              {formatMoney(defaultVar.price)}
                            </strong>
                            {defaultVar.compareAtPrice && (
                              <del className="text-xs text-slate-400">{formatMoney(defaultVar.compareAtPrice)}</del>
                            )}
                          </div>
                          {tradeIn && defaultVar.price > tradeIn.credit && (
                            <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              ♻️ الصافي بعد الاستبدال: {formatMoney(defaultVar.price - tradeIn.credit)}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Link
                            href={`/phones/${phone.slug}`}
                            className="py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-xs font-bold hover:border-blue-500 transition"
                          >
                            المواصفات والألوان
                          </Link>
                          <button
                            type="button"
                            disabled={defaultVar.stockQty < 1}
                            onClick={() => {
                              triggerHaptic(12);
                              addToCart(phone, defaultVar, 1);
                            }}
                            className="py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:opacity-95 active:scale-95 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1 transition"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            {defaultVar.stockQty < 1 ? 'نفد' : 'أضف للسلة'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
