'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { X, Trash2, ShoppingBag, Truck, Ticket, MessageCircle } from 'lucide-react';
import { useStore } from './StoreContext';
import { triggerHaptic } from './MobileEnhancements';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    freeShippingMin,
    shippingFee,
    whatsappPhone,
    activeCoupons,
    appliedCoupon,
    couponDiscount,
    couponError,
    applyCouponCode,
    clearCoupon,
    updateQty,
    removeFromCart,
    formatMoney,
  } = useStore();

  const [codeInput, setCodeInput] = useState('');
  const [dragX, setDragX] = useState(0);
  const swipeRef = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null } | null>(null);

  if (!cartOpen) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), axis: null };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = swipeRef.current;
    if (!s || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - s.x;
    const dy = e.touches[0].clientY - s.y;
    if (!s.axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
    }
    if (s.axis === 'x' && dx < 0) {
      setDragX(dx);
    }
  };
  const onTouchEnd = () => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s) return;
    const dt = Math.max(1, Date.now() - s.t);
    const vel = Math.abs(dragX) / dt;
    if (dragX < -78 || (dragX < -35 && vel > 0.45)) {
      triggerHaptic(8);
      setDragX(0);
      setCartOpen(false);
    } else {
      setDragX(0);
    }
  };

  const netSub = Math.max(0, cartSubtotal - couponDiscount);
  const remaining = Math.max(0, freeShippingMin - netSub);
  const ship = cartSubtotal === 0 || netSub >= freeShippingMin ? 0 : shippingFee;
  const total = netSub + ship;

  const waCartText = encodeURIComponent(
    `مرحباً سمارت فون، أرغب بتأكيد سلة المشتريات:\n` +
      cart.map((i) => `- ${i.phoneName} (${i.variantLabel}) × ${i.qty} = ${formatMoney(i.price * i.qty)}`).join('\n') +
      (couponDiscount > 0 ? `\nكود الخصم: ${appliedCoupon} (−${formatMoney(couponDiscount)})` : '') +
      `\nالإجمالي: ${formatMoney(total)}`
  );

  return (
    <div className="no-print fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setCartOpen(false)} />
      <aside
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={dragX ? { transform: `translateX(${dragX}px)`, transition: 'none' } : undefined}
        className="relative mr-auto w-[min(92vw,420px)] sm:w-full sm:max-w-md bg-white dark:bg-slate-900 h-[var(--vvh,100dvh)] shadow-2xl flex flex-col border-r border-slate-200 dark:border-slate-800 z-10 animate-drawer-in overscroll-contain transition-transform duration-200"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-extrabold text-lg flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-blue-600" />
            سلة التسوق
          </h3>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 grid place-items-center"
            aria-label="إغلاق السلة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-blue-50/70 dark:bg-blue-950/40 border-b border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200">
            <Truck className="w-4 h-4 shrink-0" />
            {cartSubtotal === 0 ? (
              <span>شحن مجاني للطلبات فوق {formatMoney(freeShippingMin)}</span>
            ) : remaining > 0 ? (
              <span>أضف {formatMoney(remaining)} للحصول على شحن مجاني!</span>
            ) : (
              <span>🎉 مبروك! طلبك مؤهل للشحن المجاني</span>
            )}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-blue-600 to-emerald-500 transition-all"
              style={{ width: `${Math.min(100, (netSub / Math.max(1, freeShippingMin)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!cart.length ? (
            <div className="text-center py-16 text-slate-500">
              <div className="text-5xl mb-3">📱</div>
              <p className="font-bold text-slate-700 dark:text-slate-300">سلتك فارغة حالياً</p>
              <p className="text-xs mt-1">اختر جهازك المفضل أو اسأل مساعد المبيعات الذكي</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.variantId} className="flex gap-3 pb-4 border-b border-dashed border-slate-200 dark:border-slate-800">
                <div
                  className="w-14 h-16 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700 grid place-items-center text-white text-xs font-bold shadow-inner"
                  style={{ background: item.colorHex }}
                >
                  5G
                </div>
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/phones/${item.phoneSlug}`}
                    onClick={() => setCartOpen(false)}
                    className="font-bold text-sm hover:text-blue-600 block truncate"
                  >
                    {item.phoneName}
                  </Link>
                  <p className="text-xs text-slate-500 truncate">{item.variantLabel}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                      <button type="button" onClick={() => updateQty(item.variantId, item.qty + 1)} className="px-2.5 py-0.5 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800">+</button>
                      <span className="px-2.5 text-xs font-bold">{item.qty}</span>
                      <button type="button" onClick={() => updateQty(item.variantId, item.qty - 1)} className="px-2.5 py-0.5 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800">−</button>
                    </div>
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-blue-600 dark:text-blue-400">{formatMoney(item.price * item.qty)}</strong>
                      <button type="button" onClick={() => removeFromCart(item.variantId)} className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 rounded-lg" aria-label="حذف">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900">
            {/* خانة كود الخصم */}
            <div className="space-y-1.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyCouponCode(codeInput);
                }}
                className="flex gap-1.5"
              >
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="كود الخصم (مثال: SMART10)"
                  dir="ltr"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs uppercase"
                />
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold">
                  تطبيق
                </button>
              </form>
              {appliedCoupon && couponDiscount > 0 ? (
                <div className="flex items-center justify-between text-xs text-emerald-600 font-bold">
                  <span>✅ كود {appliedCoupon}: وفّرت {formatMoney(couponDiscount)}</span>
                  <button type="button" onClick={clearCoupon} className="text-rose-500 underline">إزالة</button>
                </div>
              ) : couponError ? (
                <p className="text-xs text-rose-500 font-semibold">⚠ {couponError}</p>
              ) : activeCoupons.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {activeCoupons.slice(0, 3).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCodeInput(c.code);
                        applyCouponCode(c.code);
                      }}
                      className="px-2 py-0.5 rounded-lg border border-dashed border-amber-500 text-[11px] font-bold flex items-center gap-1 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                    >
                      <Ticket className="w-3 h-3 text-amber-500" />
                      {c.code}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-1 text-sm pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex justify-between"><span className="text-slate-500">المجموع الفرعي</span><span className="font-bold">{formatMoney(cartSubtotal)}</span></div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>خصم ({appliedCoupon})</span>
                  <span>− {formatMoney(couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between"><span className="text-slate-500">الشحن</span><span className="font-bold">{ship === 0 ? 'مجاني' : formatMoney(ship)}</span></div>
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>الإجمالي</span>
                <span className="text-blue-600 dark:text-blue-400">{formatMoney(total)}</span>
              </div>
            </div>

            <div className="grid gap-2">
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-l from-blue-600 to-indigo-600 hover:opacity-95 text-white font-bold text-center block shadow-lg shadow-blue-600/25"
              >
                إتمام الطلب الآن ←
              </Link>
              <a
                href={`https://wa.me/${whatsappPhone}?text=${waCartText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                إرسال السلة عبر واتساب
              </a>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
