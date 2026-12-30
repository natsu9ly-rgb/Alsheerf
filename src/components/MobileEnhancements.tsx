'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Smartphone, Scale, Bot, ShoppingCart, PackageSearch, ShieldCheck, ArrowUp } from 'lucide-react';
import { useStore } from './StoreContext';

export function triggerHaptic(ms = 10) {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported environments
  }
}

export function MobileEnhancements() {
  const pathname = usePathname();
  const { cartCount, setCartOpen, compareSlugs, setChatOpen, chatOpen, user } = useStore();
  const barRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);

  // Sync real mobile visualViewport height (--vvh) when virtual keyboard opens
  useEffect(() => {
    const syncVvh = () => {
      const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty('--vvh', `${Math.round(h)}px`);
    };
    syncVvh();
    window.addEventListener('resize', syncVvh, { passive: true });
    window.visualViewport?.addEventListener('resize', syncVvh, { passive: true });
    window.visualViewport?.addEventListener('scroll', syncVvh, { passive: true });
    return () => {
      window.removeEventListener('resize', syncVvh);
      window.visualViewport?.removeEventListener('resize', syncVvh);
      window.visualViewport?.removeEventListener('scroll', syncVvh);
    };
  }, []);

  // 60fps GPU scroll progress beam + smooth back-to-top button
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, y / max));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${pct.toFixed(4)})`;
      }
      setShowTop(y > 420);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const isAdminOrStaff = user && (user.role === 'admin' || user.role === 'staff');
  const lastTabHref = isAdminOrStaff ? '/admin' : '/track';
  const lastTabLabel = isAdminOrStaff ? 'الإدارة' : 'تتبع';

  return (
    <div className="no-print">
      {/* Neon Cyber Scroll Progress Beam */}
      <div
        ref={barRef}
        aria-hidden="true"
        className="fixed top-0 inset-x-0 h-[3px] z-[70] origin-right scale-x-0 bg-gradient-to-l from-indigo-500 via-cyan-400 to-violet-500 pointer-events-none will-change-transform"
      />

      {/* Smooth Back-to-Top Floating Button */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic(8);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        aria-label="العودة للأعلى"
        className={`fixed bottom-[5.4rem] lg:bottom-6 right-4 z-30 w-11 h-11 rounded-full bg-[#070b17]/90 dark:bg-slate-800/90 text-cyan-300 border border-indigo-500/40 shadow-xl backdrop-blur-md grid place-items-center transition-all duration-300 active:scale-90 ${
          showTop && !chatOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-4 h-4" />
      </button>

      {/* Floating Cyber Glass Mobile Dock (Distinct Floating Pill Style) */}
      {!chatOpen && (
        <nav
          aria-label="شريط التنقل السريع للجوال"
          className="lg:hidden fixed bottom-2.5 inset-x-3 z-40 rounded-2xl bg-[#070b17]/95 text-slate-200 border border-indigo-500/40 backdrop-blur-xl shadow-[0_12px_36px_rgba(3,7,18,0.65)] px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 items-center gap-0.5">
            <Link
              href="/"
              onClick={() => triggerHaptic(8)}
              className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[10px] font-bold transition active:scale-95 ${
                pathname === '/' ? 'text-cyan-300 bg-cyan-400/15' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-4 h-4 mb-0.5" />
              <span>الهواتف</span>
            </Link>

            <Link
              href="/compare"
              onClick={() => triggerHaptic(8)}
              className={`relative flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[10px] font-bold transition active:scale-95 ${
                pathname === '/compare' ? 'text-cyan-300 bg-cyan-400/15' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Scale className="w-4 h-4 mb-0.5" />
              <span>مقارنة</span>
              {compareSlugs.length > 0 && (
                <span className="absolute top-1 left-2 min-w-4 h-4 px-1 rounded-full bg-cyan-400 text-slate-950 font-mono text-[9px] font-extrabold grid place-items-center">
                  {compareSlugs.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(14);
                setChatOpen(true);
              }}
              className="flex flex-col items-center justify-center -mt-4 active:scale-95 transition"
              aria-label="مستشار المبيعات الذكي"
            >
              <span className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-cyan-400 text-white grid place-items-center shadow-[0_6px_22px_rgba(34,211,238,0.45)] ring-2 ring-[#070b17]">
                <Bot className="w-5 h-5" />
              </span>
              <span className="text-[10px] font-extrabold text-cyan-300 mt-0.5">AI مستشار</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setCartOpen(true);
              }}
              className="relative flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[10px] font-bold text-slate-300 hover:text-white transition active:scale-95"
              aria-label="سلة التسوق"
            >
              <ShoppingCart className="w-4 h-4 mb-0.5" />
              <span>السلة</span>
              {cartCount > 0 && (
                <span className="absolute top-1 left-2 min-w-4 h-4 px-1 rounded-full bg-cyan-400 text-slate-950 font-mono text-[9px] font-extrabold grid place-items-center">
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              href={lastTabHref}
              onClick={() => triggerHaptic(8)}
              className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[10px] font-bold transition active:scale-95 ${
                pathname === lastTabHref ? 'text-cyan-300 bg-cyan-400/15' : 'text-slate-300 hover:text-white'
              }`}
            >
              {isAdminOrStaff ? <ShieldCheck className="w-4 h-4 mb-0.5" /> : <PackageSearch className="w-4 h-4 mb-0.5" />}
              <span>{lastTabLabel}</span>
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
