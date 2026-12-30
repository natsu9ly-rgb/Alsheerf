'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X, Heart, ShoppingCart, Trash2 } from 'lucide-react';
import type { PublicPhone } from '@/lib/types';
import { useStore } from './StoreContext';
import { triggerHaptic } from './MobileEnhancements';

export function WishlistDrawer() {
  const { wishlistSlugs, wishlistOpen, setWishlistOpen, toggleWishlist, addToCart, formatMoney } = useStore();
  const [phones, setPhones] = useState<PublicPhone[]>([]);
  const [dragX, setDragX] = useState(0);
  const swipeRef = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null } | null>(null);

  useEffect(() => {
    if (!wishlistOpen) return;
    fetch('/api/phones')
      .then((r) => r.json())
      .then((d) => { if (d.ok) setPhones(d.phones); })
      .catch(() => {});
  }, [wishlistOpen]);

  if (!wishlistOpen) return null;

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
    if (s.axis === 'x' && dx < 0) setDragX(dx);
  };
  const onTouchEnd = () => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s) return;
    const vel = Math.abs(dragX) / Math.max(1, Date.now() - s.t);
    if (dragX < -78 || (dragX < -35 && vel > 0.45)) {
      triggerHaptic(8);
      setDragX(0);
      setWishlistOpen(false);
    } else {
      setDragX(0);
    }
  };

  const saved = phones.filter((p) => wishlistSlugs.includes(p.slug));

  return (
    <div className="no-print fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setWishlistOpen(false)} />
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
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
            الأجهزة المفضلة ({wishlistSlugs.length})
          </h3>
          <button type="button" onClick={() => setWishlistOpen(false)} className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 grid place-items-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!saved.length ? (
            <div className="text-center py-16 text-slate-500">
              <Heart className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="font-bold">قائمة المفضلة فارغة</p>
              <p className="text-xs mt-1">اضغط على أيقونة القلب على أي هاتف لحفظه والرجوع إليه لاحقاً</p>
            </div>
          ) : (
            saved.map((p) => {
              const v = p.variants.find((x) => x.stockQty > 0) || p.variants[0];
              return (
                <div key={p.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <Link href={`/phones/${p.slug}`} onClick={() => setWishlistOpen(false)} className="min-w-0 flex-1">
                    <span className="text-[11px] text-blue-600 font-bold">{p.brandName}</span>
                    <strong className="block text-sm truncate hover:text-blue-600">{p.name}</strong>
                    <span className="text-xs text-slate-500">{p.cameraMainMp}MP • {p.batteryMah}mAh</span>
                    <strong className="block text-sm text-blue-600 dark:text-blue-400 mt-0.5">{formatMoney(v.price)}</strong>
                  </Link>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={v.stockQty < 1}
                      onClick={() => addToCart(p, v, 1)}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      أضف
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.slug, p.name)}
                      className="px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-500 text-xs flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      حذف
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
