'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ShoppingCart, Scale, ShieldCheck, CreditCard, Sparkles, CheckCircle2, AlertTriangle, Heart, MessageCircle, Bell, Star, RefreshCw,
} from 'lucide-react';
import type { InstallmentPlan, PhoneReview, PublicPhone } from '@/lib/types';
import { useStore } from './StoreContext';
import { PhoneVisual } from './PhoneVisual';
import { trackEvent } from '@/lib/tracker';
import { triggerHaptic } from './MobileEnhancements';

interface Props {
  phone: PublicPhone;
  plans: InstallmentPlan[];
  related: PublicPhone[];
  initialReviews: PhoneReview[];
}

export function PhoneDetailClient({ phone, plans, related, initialReviews }: Props) {
  const {
    addToCart,
    toggleCompare,
    compareSlugs,
    wishlistSlugs,
    toggleWishlist,
    tradeIn,
    whatsappPhone,
    openChatWithPrompt,
    formatMoney,
    setCartOpen,
    showToast,
  } = useStore();

  const [selectedId, setSelectedId] = useState(
    (phone.variants.find((v) => v.stockQty > 0) || phone.variants[0]).id
  );
  const [planId, setPlanId] = useState(plans[1]?.id || plans[0]?.id || '');

  // تنبيه توفر المخزون
  const [alertPhone, setAlertPhone] = useState('');
  const [alertSent, setAlertSent] = useState(false);

  // تقييمات العملاء
  const [reviews, setReviews] = useState<PhoneReview[]>(initialReviews);
  const [ratingAvg, setRatingAvg] = useState(phone.ratingAvg);
  const [reviewsCount, setReviewsCount] = useState(phone.reviewsCount);
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSending, setRevSending] = useState(false);

  const variant = phone.variants.find((v) => v.id === selectedId) || phone.variants[0];

  useEffect(() => {
    trackEvent('phone_view', {
      phoneId: phone.id,
      phoneName: phone.name,
      brand: phone.brandName,
      price: phone.variants[0]?.price || 0,
    });
  }, [phone.id, phone.name, phone.brandName, phone.variants]);
  const isCompared = compareSlugs.includes(phone.slug);
  const isWish = wishlistSlugs.includes(phone.slug);
  const activePlan = plans.find((p) => p.id === planId) || plans[0];

  const monthlyInstallment = activePlan
    ? Math.round((variant.price * (1 + activePlan.interestRatePct / 100)) / activePlan.months)
    : 0;

  const waText = encodeURIComponent(
    `مرحباً سمارت فون، أرغب بطلب هاتف ${phone.name} (${variant.storageGb}GB / ${variant.ramGb}GB - ${variant.colorNameAr}) بسعر ${formatMoney(variant.price)}.`
  );
  const waHref = `https://wa.me/${whatsappPhone}?text=${waText}`;

  const submitStockAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId: variant.id, customerPhone: alertPhone }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setAlertSent(true);
      setAlertPhone('');
      showToast('🔔 تم تسجيل رقمك وسنبلغك فور توفر هذه النسخة!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تأكد من رقم الهاتف');
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneId: phone.id, authorName: revName, rating: revRating, comment: revComment }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setReviews((prev) => [d.review, ...prev]);
      setRatingAvg(d.ratingAvg);
      setReviewsCount(d.reviewsCount);
      setRevName('');
      setRevComment('');
      showToast('⭐ شكراً لك! تم نشر تقييمك بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر نشر التقييم');
    } finally {
      setRevSending(false);
    }
  };

  return (
    <div className="bg-stone-50 dark:bg-zinc-950 min-h-screen pb-12">
      {/* منصة العرض الفاخرة للهاتف — Luxury Titanium & Amber Hardware Stage */}
      <section className="relative overflow-hidden bg-gradient-to-bl from-stone-950 via-zinc-900 to-amber-950/90 text-white border-b border-amber-500/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(245,158,11,0.22),transparent_48%),radial-gradient(circle_at_20%_80%,rgba(255,255,255,0.06),transparent_42%)]" />
        <div className="relative max-w-7xl mx-auto px-4 py-6 sm:py-10 space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
            <Link href="/" className="hover:text-amber-300 flex items-center gap-1">
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
            <span>/</span>
            <span className="text-amber-300">{phone.brandName}</span>
            <span>/</span>
            <span className="text-white font-bold">{phone.name}</span>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* منصة العرض المرئي */}
            <div className="lg:col-span-5 bg-white/[0.04] backdrop-blur-md border border-amber-400/25 rounded-[30px] p-8 flex flex-col items-center justify-center relative shadow-2xl">
              <span className="absolute top-4 right-4 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs font-bold">
                {phone.brandName} • {phone.network5g ? '5G' : '4G'}
              </span>
              <button
                type="button"
                onClick={() => toggleWishlist(phone.slug, phone.name)}
                className={`absolute top-4 left-4 w-10 h-10 rounded-xl border grid place-items-center transition ${
                  isWish ? 'bg-rose-500 text-white border-rose-500' : 'border-white/15 bg-white/5 text-white hover:border-amber-400'
                }`}
                aria-label="المفضلة"
              >
                <Heart className={`w-4 h-4 ${isWish ? 'fill-white' : ''}`} />
              </button>
              <PhoneVisual
                name={phone.name}
                brand={phone.brandName}
                colorHex={variant.colorHex}
                layout={phone.cameraLayout}
                size="lg"
              />
              <p className="mt-5 text-sm font-bold text-amber-100">
                اللون المختار: {variant.colorNameAr} ({variant.storageGb}GB / {variant.ramGb}GB RAM)
              </p>
              <p className="text-xs text-stone-400 font-mono mt-1">SKU: {variant.sku}</p>
            </div>

            {/* ملخص فوري للمواصفات الذهبية */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="flex items-center gap-3 text-xs font-bold mb-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200">
                    ✨ إصدار أصلي بضمان {phone.warrantyMonths} شهراً
                  </span>
                  <span className="text-amber-400">★ {ratingAvg} ({reviewsCount} تقييم)</span>
                  <span className="text-stone-400">{phone.os}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{phone.name}</h1>
                <p className="mt-2.5 text-stone-300 leading-relaxed text-sm sm:text-base">{phone.descriptionAr}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {[
                  ['المعالج', phone.chipset],
                  ['الكاميرا', `${phone.cameraMainMp}MP`],
                  ['البطارية', `${phone.batteryMah}mAh • ${phone.chargingWatts}W`],
                  ['الشاشة', `${phone.displaySize}" ${phone.refreshRateHz}Hz`],
                ].map(([lbl, val]) => (
                  <div key={lbl} className="p-3 rounded-2xl bg-white/[0.06] border border-white/10">
                    <span className="block text-stone-400 text-[11px]">{lbl}</span>
                    <strong className="block text-amber-200 truncate mt-0.5">{val}</strong>
                  </div>
                ))}
              </div>

              {/* السعر وحالة المخزون */}
              <div className="p-4 rounded-2xl bg-white/[0.07] border border-amber-400/25 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-3">
                    <strong className="text-3xl font-extrabold text-amber-300">
                      {formatMoney(variant.price)}
                    </strong>
                    {variant.compareAtPrice && (
                      <del className="text-sm text-stone-400">{formatMoney(variant.compareAtPrice)}</del>
                    )}
                  </div>
                  {tradeIn && variant.price > tradeIn.credit ? (
                    <p className="text-xs font-bold text-emerald-300 mt-1">
                      ♻️ الصافي بعد استبدال {tradeIn.model}: <strong>{formatMoney(variant.price - tradeIn.credit)}</strong>
                    </p>
                  ) : (
                    <Link href="/trade-in" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 hover:underline mt-1">
                      <RefreshCw className="w-3 h-3" />
                      احسب قيمة استبدال جهازك القديم ووفّر فوراً
                    </Link>
                  )}
                </div>
                <div>
                  {variant.stockQty > variant.lowStockThreshold ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      متوفر ({variant.stockQty} قطعة)
                    </span>
                  ) : variant.stockQty > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      متبقي {variant.stockQty} فقط
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold">
                      نفدت هذه النسخة حالياً
                    </span>
                  )}
                </div>
              </div>

              {/* أزرار الشراء المباشرة فوق المنصة */}
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={variant.stockQty < 1}
                  onClick={() => {
                    addToCart(phone, variant, 1);
                    setCartOpen(true);
                  }}
                  className="flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-400 hover:opacity-95 disabled:opacity-40 text-stone-950 font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {variant.stockQty < 1 ? 'غير متوفر حالياً' : 'أضف إلى السلة'}
                </button>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  واتساب
                </a>
                <button
                  type="button"
                  onClick={() => toggleCompare(phone.slug, phone.name)}
                  className={`px-4 py-3.5 rounded-2xl border font-bold text-sm flex items-center gap-1.5 transition ${
                    isCompared ? 'bg-amber-400 text-stone-950 border-amber-400' : 'border-white/20 bg-white/5 hover:border-amber-400'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                  {isCompared ? 'بالمقارنة' : 'قارن'}
                </button>
                <button
                  type="button"
                  onClick={() => openChatWithPrompt(`حدثني عن ${phone.name} وهل يناسب الألعاب والتصوير؟`)}
                  className="px-4 py-3.5 rounded-2xl border border-amber-400/35 bg-amber-400/10 text-amber-200 font-bold text-sm flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  اسأل AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 pt-8 space-y-10">
        {/* اختيار النسخة والألوان + الضمان والتقسيط */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-extrabold">🎨 اختر السعة واللون المتوفر:</h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {phone.variants.map((v) => {
                const active = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(v.id);
                      setAlertSent(false);
                    }}
                    className={`p-3.5 rounded-2xl border text-right flex items-center gap-3 transition ${
                      active
                        ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 ring-2 ring-amber-500/25'
                        : 'border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 hover:border-amber-400'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-full shrink-0 border-2 border-white shadow" style={{ background: v.colorHex }} />
                    <div className="flex-1 min-w-0">
                      <strong className="block text-sm truncate">
                        {v.storageGb}GB / {v.ramGb}GB — {v.colorNameAr}
                      </strong>
                      <span className="text-xs text-slate-500">
                        {formatMoney(v.price)} • {v.stockQty > 0 ? `متوفر (${v.stockQty})` : 'نفد المخزون'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {variant.stockQty < 1 && (
              <form onSubmit={submitStockAlert} className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2">
                <div className="font-extrabold text-xs text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Bell className="w-4 h-4" />
                  أخبرني فور توفر هذه النسخة ({variant.colorNameAr})
                </div>
                {alertSent ? (
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">✔ تم تسجيل رقمك في قائمة الانتظار بنجاح!</p>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={alertPhone}
                      onChange={(e) => setAlertPhone(e.target.value)}
                      required
                      dir="ltr"
                      placeholder="رقم هاتفك (091XXXXXXX)"
                      className="flex-1 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold">
                      نبهني 🔔
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-3xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-1.5">
              <div className="font-extrabold text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                الضمان الرسمي ({phone.warrantyMonths} شهراً)
              </div>
              <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">{phone.warrantyDetailsAr}</p>
            </div>

            {phone.installmentAvailable && activePlan && (
              <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 space-y-2.5">
                <div className="font-extrabold text-sm flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-amber-600" />
                  حاسبة التقسيط الشهري
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {plans.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setPlanId(pl.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        pl.id === activePlan.id ? 'bg-amber-500 text-stone-950 border-amber-500' : 'border-stone-200 dark:border-zinc-700'
                      }`}
                    >
                      {pl.months} أشهر {pl.interestRatePct === 0 ? '(0%)' : ''}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  القسط الشهري: <strong className="text-amber-600 dark:text-amber-400 text-sm">{formatMoney(monthlyInstallment)} / شهرياً</strong>
                </p>
              </div>
            )}
          </div>
        </div>

      {/* المواصفات الفنية */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6">
        <h2 className="text-xl font-extrabold mb-4">المواصفات الفنية الكاملة</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          {[
            ['المعالج (Chipset)', phone.chipset],
            ['الشاشة', `${phone.displaySize} بوصة ${phone.displayType} (${phone.refreshRateHz}Hz)`],
            ['الذاكرة والتخزين', `${variant.ramGb}GB RAM / ${variant.storageGb}GB`],
            ['الكاميرا الخلفية', `${phone.cameraMainMp}MP — ${phone.cameraDetailsAr}`],
            ['الكاميرا الأمامية', `${phone.frontCameraMp}MP`],
            ['البطارية والشحن', `${phone.batteryMah}mAh مع شحن سريع ${phone.chargingWatts}W`],
            ['نظام التشغيل', phone.os],
            ['مقاومة الماء والغبار', phone.waterResistance],
            ['الشبكات والوزن', `${phone.network5g ? 'يدعم 5G' : '4G'} • الوزن ${phone.weightG} جم`],
          ].map(([k, v]) => (
            <div key={k} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="block text-xs text-slate-500 mb-1">{k}</span>
              <strong className="text-slate-900 dark:text-slate-100">{v}</strong>
            </div>
          ))}
        </div>
      </section>

      {/* آراء وتقييمات العملاء */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            تقييمات العملاء ({reviews.length})
          </h2>
          {!reviews.length ? (
            <p className="text-sm text-slate-500">لا توجد تعليقات بعد — كن أول من يشارك تجربته مع {phone.name}!</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <strong className="text-sm flex items-center gap-2">
                      {r.authorName}
                      {r.verifiedPurchase && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px]">
                          ✔ شراء موثق
                        </span>
                      )}
                    </strong>
                    <span className="text-amber-500 font-bold">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{r.comment}</p>
                  <span className="text-[11px] text-slate-400 block">{r.createdAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={submitReview} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h3 className="font-extrabold text-base">✍️ أضف تقييمك للهاتف</h3>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRevRating(n)}
                className={`text-2xl transition ${n <= revRating ? 'text-amber-400 scale-110' : 'text-slate-300 dark:text-slate-700'}`}
                aria-label={`${n} نجوم`}
              >
                ★
              </button>
            ))}
            <span className="text-xs font-bold text-slate-500 mr-2">{revRating} / 5</span>
          </div>
          <input
            value={revName}
            onChange={(e) => setRevName(e.target.value)}
            required
            minLength={2}
            placeholder="اسمك"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <textarea
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            required
            minLength={5}
            rows={3}
            placeholder="شاركنا تجربتك مع البطارية والكاميرا والأداء…"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <button
            type="submit"
            disabled={revSending}
            className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white font-bold text-sm"
          >
            {revSending ? 'جاري النشر…' : 'نشر التقييم'}
          </button>
        </form>
      </section>

      {related.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold mb-4">أجهزة مشابهة قد تعجبك</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {related.map((p) => (
              <Link
                key={p.id}
                href={`/phones/${p.slug}`}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 active:scale-[0.98] flex items-center gap-4 transition"
              >
                <PhoneVisual name={p.name} brand={p.brandName} colorHex={p.variants[0].colorHex} layout={p.cameraLayout} size="sm" />
                <div>
                  <span className="text-xs text-blue-600 font-bold">{p.brandName}</span>
                  <strong className="block text-sm">{p.name}</strong>
                  <span className="text-xs text-slate-500">{p.cameraMainMp}MP • {p.batteryMah}mAh</span>
                  <strong className="block text-sm mt-1">{formatMoney(p.variants[0].price)}</strong>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      </div>

      {/* شريط الشراء السريع الثابت للجوال (Sticky Mobile Quick-Buy Bar) */}
      <div className="no-print lg:hidden fixed bottom-[5.65rem] inset-x-3 z-30 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-amber-500/40 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full shrink-0 border-2 border-white shadow" style={{ background: variant.colorHex }} />
          <div className="min-w-0">
            <span className="block text-[11px] text-slate-500 truncate">
              {variant.storageGb}GB • {variant.colorNameAr}
            </span>
            <strong className="block text-sm font-extrabold text-amber-700 dark:text-amber-400">
              {formatMoney(variant.price)}
            </strong>
          </div>
        </div>
        <button
          type="button"
          disabled={variant.stockQty < 1}
          onClick={() => {
            triggerHaptic(14);
            addToCart(phone, variant, 1);
            setCartOpen(true);
          }}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition"
        >
          <ShoppingCart className="w-4 h-4" />
          {variant.stockQty < 1 ? 'نفد المخزون' : 'أضف للسلة'}
        </button>
      </div>
    </div>
  );
}
