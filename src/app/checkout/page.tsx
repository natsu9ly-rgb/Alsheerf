'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CreditCard, Banknote, CalendarClock, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import { useStore } from '@/components/StoreContext';
import type { PaymentMethod } from '@/lib/types';
import { trackEvent } from '@/lib/tracker';

export default function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    freeShippingMin,
    shippingFee,
    appliedCoupon,
    couponDiscount,
    couponError,
    applyCouponCode,
    clearCoupon,
    clearCart,
    formatMoney,
    showToast,
  } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('طرابلس');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState(appliedCoupon);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string;
    totalAmount: number;
    discountAmount?: number;
    couponCode?: string | null;
    paymentMethod: string;
    paymentStatus: string;
    phoneLast4: string;
  } | null>(null);

  const netSub = Math.max(0, cartSubtotal - couponDiscount);
  const ship = cartSubtotal === 0 || netSub >= freeShippingMin ? 0 : shippingFee;
  const total = netSub + ship;

  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (!checkoutTracked.current && cart.length > 0) {
      checkoutTracked.current = true;
      trackEvent('checkout_start', { cartTotal: total, itemsCount: cart.reduce((a, b) => a + b.qty, 0) });
    }
  }, [cart, total]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setError('');
    setSubmitting(true);

    try {
      let paymentReference: string | null = null;

      // الدفع الإلكتروني عبر بوابة خارجية مشفرة فقط (لا يتم استقبال أو تخزين أي بيانات بطاقة هنا)
      if (paymentMethod === 'online') {
        const pgRes = await fetch('/api/checkout/online', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: cart.map((i) => ({ variantId: i.variantId, qty: i.qty })) }),
        });
        const pgData = await pgRes.json();
        if (!pgData.ok) throw new Error(pgData.error || 'فشل الاتصال ببوابة الدفع');
        if (pgData.mode === 'stripe' && pgData.checkoutUrl) {
          window.location.href = pgData.checkoutUrl;
          return;
        }
        paymentReference = pgData.reference;
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          shippingCity: city,
          shippingAddress: address,
          notes,
          couponCode: couponDiscount > 0 ? appliedCoupon : null,
          paymentMethod,
          paymentReference,
          items: cart.map((i) => ({ variantId: i.variantId, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'تعذر تأكيد الطلب');

      const last4 = phone.replace(/\D/g, '').slice(-4);
      trackEvent('purchase', { orderNumber: data.order.orderNumber, total: Number(data.order.totalAmount || total), itemsCount: cart.reduce((a, b) => a + b.qty, 0) });
      setCreatedOrder({ ...data.order, phoneLast4: last4 });
      clearCart();
      showToast(`🎉 تم تأكيد الطلب ${data.order.orderNumber} بنجاح`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-xl">
          <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
          <h1 className="text-2xl font-extrabold">تم استلام طلبك بنجاح!</h1>
          <p className="text-sm text-slate-500">رقم الطلب الخاص بك للمتابعة والتتبع:</p>
          <div className="py-2.5 px-5 rounded-2xl bg-slate-100 dark:bg-slate-800 inline-block font-mono font-extrabold text-lg text-blue-600 dark:text-blue-400" dir="ltr">
            {createdOrder.orderNumber}
          </div>
          <p className="text-sm">
            الإجمالي: <strong>{formatMoney(createdOrder.totalAmount)}</strong> • حالة الدفع:{' '}
            <strong>{createdOrder.paymentStatus === 'paid' ? 'مدفوع إلكترونياً ✔' : 'الدفع عند الاستلام / التقسيط'}</strong>
          </p>
          <div className="flex justify-center gap-3 pt-3 flex-wrap">
            <Link
              href={`/orders/${encodeURIComponent(createdOrder.orderNumber)}/invoice?phone=${encodeURIComponent(createdOrder.phoneLast4)}`}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold"
            >
              🧾 طباعة الفاتورة والضمان
            </Link>
            <Link
              href={`/track?order=${encodeURIComponent(createdOrder.orderNumber)}`}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold"
            >
              📦 تتبع طلبي الآن
            </Link>
            <Link href="/" className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold">
              العودة للمتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-amber-50/35 dark:bg-[#0d0f14] pb-14">
      {/* Secure Vault Concierge Checkout Banner */}
      <section className="bg-gradient-to-l from-stone-950 via-slate-900 to-stone-900 text-white border-b-2 border-amber-500/50">
        <div className="max-w-6xl mx-auto px-4 py-7 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              خزنة الدفع الآمن — Secure Vault Checkout
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">إتمام الطلب والدفع الآمن</h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950">1. التوصيل</span>
            <span className="text-amber-400">←</span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-amber-400/30 text-amber-200">2. الدفع المشفّر</span>
            <span className="text-stone-500">←</span>
            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-stone-400">3. الفاتورة والضمان</span>
          </div>
        </div>
      </section>

    <div className="max-w-6xl mx-auto px-4 pt-8">
      {!cart.length ? (
        <div className="bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-sm">
          <p className="text-lg font-bold">سلة التسوق فارغة حالياً</p>
          <Link href="/" className="inline-block px-6 py-3 rounded-xl bg-amber-500 text-stone-950 font-extrabold text-sm">
            تصفح الهواتف النقالة
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-slate-800 rounded-3xl p-6 space-y-5 shadow-md">
            <h2 className="font-extrabold text-lg">1. بيانات التوصيل</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-xs font-bold space-y-1.5">
                <span>الاسم الكامل</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </label>
              <label className="block text-xs font-bold space-y-1.5">
                <span>رقم الهاتف</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  dir="ltr"
                  placeholder="091XXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-xs font-bold space-y-1.5">
                <span>المدينة</span>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {['طرابلس', 'بنغازي', 'مصراتة', 'الزاوية', 'البيضاء', 'سبها', 'الخمس', 'زليتن', 'طبرق', 'سرت', 'غريان'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold space-y-1.5">
                <span>العنوان بالتفصيل</span>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  minLength={5}
                  placeholder="الحي، الشارع، أقرب نقطة دالة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs font-bold space-y-1.5">
              <span>ملاحظات إضافية (اختياري)</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>

            <h2 className="font-extrabold text-lg pt-2">2. طريقة الدفع</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { id: 'cod' as const, label: 'الدفع عند الاستلام', desc: 'نقداً عند استلام الجهاز', icon: Banknote },
                { id: 'online' as const, label: 'دفع إلكتروني مشفّر', desc: 'بوابة Stripe المستضافة', icon: CreditCard },
                { id: 'installment' as const, label: 'طلب تقسيط شهري', desc: '3 إلى 18 شهراً', icon: CalendarClock },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`p-3.5 rounded-2xl border text-right transition ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 ring-2 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <Icon className={`w-5 h-5 mb-2 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <strong className="block text-xs">{m.label}</strong>
                    <span className="text-[11px] text-slate-500">{m.desc}</span>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'online' && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>حماية PCI الكاملة:</strong> لا نجمع أو نخزّن أي بيانات بطاقات ائتمان على موقعنا أو قاعدة البيانات؛ تتم المعالجة حصراً عبر جلسة بوابة الدفع الخارجية المشفّرة.
                </span>
              </div>
            )}

            {error && <p className="text-sm font-bold text-rose-600">⚠ {error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-400 hover:opacity-95 disabled:opacity-50 text-stone-950 font-extrabold shadow-lg shadow-amber-500/25"
            >
              {submitting ? 'جاري تأكيد الطلب…' : `🔒 تأكيد الطلب (${formatMoney(total)})`}
            </button>
          </form>

          <aside className="lg:col-span-5 bg-[#fffdf8] dark:bg-slate-900 border-2 border-dashed border-amber-400/60 dark:border-amber-500/30 rounded-3xl p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-dashed border-amber-300 dark:border-slate-700 pb-3">
              <h2 className="font-extrabold text-lg">🧾 إيصال ملخص الطلب ({cart.reduce((a, b) => a + b.qty, 0)})</h2>
              <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300 font-bold">VAULT</span>
            </div>
            <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
              {cart.map((item) => (
                <div key={item.variantId} className="pt-3 first:pt-0 flex justify-between gap-2 text-sm">
                  <div>
                    <strong className="block">{item.phoneName} × {item.qty}</strong>
                    <span className="text-xs text-slate-500">{item.variantLabel}</span>
                  </div>
                  <strong className="shrink-0">{formatMoney(item.price * item.qty)}</strong>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2 text-sm">
              <div className="flex gap-1.5">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="كود الخصم (SMART10)"
                  dir="ltr"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs uppercase"
                />
                <button type="button" onClick={() => applyCouponCode(couponInput)} className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold">
                  تطبيق
                </button>
              </div>
              {couponError && <p className="text-xs text-rose-500 font-semibold">⚠ {couponError}</p>}
              <div className="flex justify-between"><span className="text-slate-500">المجموع الفرعي</span><strong>{formatMoney(cartSubtotal)}</strong></div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>خصم ({appliedCoupon}) <button type="button" onClick={clearCoupon} className="text-rose-500 text-xs underline mr-1">إزالة</button></span>
                  <strong>− {formatMoney(couponDiscount)}</strong>
                </div>
              )}
              <div className="flex justify-between"><span className="text-slate-500">الشحن</span><strong>{ship === 0 ? 'مجاني' : formatMoney(ship)}</strong></div>
              <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>الإجمالي النهائي</span>
                <span className="text-blue-600 dark:text-blue-400">{formatMoney(total)}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-slate-800/60 border border-amber-200/70 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              الأسعار والخصم وتوفر المخزون يتم التحقق منها ذرياً من الخادم عند تأكيد الطلب.
            </div>
          </aside>
        </div>
      )}
    </div>
    </div>
  );
}
