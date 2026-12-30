'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import {
  ShoppingCart, Scale, Sun, Moon, PackageSearch, ShieldCheck, Bot, User, LogOut, Heart, RefreshCw, Ticket,
} from 'lucide-react';
import { useStore } from './StoreContext';

export function Navbar() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const {
    cartCount,
    setCartOpen,
    compareSlugs,
    wishlistSlugs,
    setWishlistOpen,
    setChatOpen,
    activeCoupons,
    applyCouponCode,
    user,
    logout,
  } = useStore();

  useEffect(() => setMounted(true), []);
  const isDark = mounted && (resolvedTheme === 'dark' || theme === 'dark');
  const topCoupon = activeCoupons[0];

  return (
    <header className="no-print sticky top-0 z-40 bg-[#060913]/95 text-white border-b border-indigo-500/30 backdrop-blur-xl shadow-lg shadow-indigo-950/20">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 via-violet-600 to-cyan-400 text-white font-extrabold text-lg grid place-items-center shadow-[0_0_20px_rgba(99,102,241,0.55)] ring-2 ring-cyan-300/40">
            S
          </span>
          <div className="leading-tight">
            <strong className="flex items-center gap-1.5 text-base sm:text-lg text-white tracking-tight">
              سمارت فون
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 font-mono text-[10px]">5G LAB</span>
            </strong>
            <span className="hidden sm:block text-[11px] text-slate-400 font-mono">SMART PHONE STORE</span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1 bg-white/[0.06] border border-white/10 rounded-full px-1.5 py-1 text-xs font-bold">
          <Link href="/" className="px-3.5 py-1.5 rounded-full hover:bg-white/15 transition">الهواتف</Link>
          <Link href="/compare" className="px-3.5 py-1.5 rounded-full hover:bg-white/15 flex items-center gap-1.5 transition">
            <Scale className="w-3.5 h-3.5 text-cyan-400" />
            <span>المقارنة</span>
            {compareSlugs.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-cyan-400 text-slate-950 font-extrabold">{compareSlugs.length}</span>
            )}
          </Link>
          <Link href="/trade-in" className="px-3.5 py-1.5 rounded-full hover:bg-white/15 flex items-center gap-1.5 transition">
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            <span>استبدال</span>
          </Link>
          <Link href="/track" className="px-3.5 py-1.5 rounded-full hover:bg-white/15 flex items-center gap-1.5 transition">
            <PackageSearch className="w-3.5 h-3.5 text-indigo-300" />
            <span>التتبع</span>
          </Link>
          <Link href="/admin" className="px-3.5 py-1.5 rounded-full hover:bg-white/15 flex items-center gap-1.5 transition">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <span>الإدارة</span>
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          {topCoupon && (
            <button
              type="button"
              onClick={() => {
                applyCouponCode(topCoupon.code);
                navigator.clipboard?.writeText(topCoupon.code).catch(() => {});
              }}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/30 text-[11px] font-mono font-bold transition"
              title="اضغط لتفعيل كود الخصم"
            >
              <Ticket className="w-3.5 h-3.5 text-cyan-300" />
              {topCoupon.code}
            </button>
          )}

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-l from-indigo-600 to-cyan-500 text-white text-xs font-bold hover:opacity-95 shadow-md shadow-cyan-500/20 transition"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI مستشار</span>
          </button>

          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            className="relative w-9 h-9 rounded-full bg-white/[0.07] border border-white/15 grid place-items-center hover:border-rose-400 transition"
            aria-label="المفضلة"
          >
            <Heart className={`w-4 h-4 ${wishlistSlugs.length ? 'text-rose-400 fill-rose-400' : 'text-slate-300'}`} />
            {wishlistSlugs.length > 0 && (
              <span className="absolute -top-1 -left-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold grid place-items-center">
                {wishlistSlugs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/15 grid place-items-center hover:border-cyan-400 transition"
            aria-label="تبديل الوضع الليلي"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-cyan-300" />}
          </button>

          {user ? (
            <div className="flex items-center gap-1">
              <Link
                href={user.role === 'customer' ? '/track' : '/admin'}
                className="px-2.5 py-1.5 rounded-full bg-white/[0.07] border border-white/15 text-xs font-bold flex items-center gap-1 hover:border-cyan-400"
              >
                <User className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden xl:inline">{user.fullName}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/40 text-[10px] uppercase">{user.role}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/15 grid place-items-center text-rose-400 hover:bg-rose-500/20"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-full bg-white/[0.07] border border-white/15 text-xs font-bold hover:border-cyan-400 flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">دخول</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-3.5 py-1.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-cyan-400/25 transition"
            aria-label="سلة التسوق"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">السلة</span>
            <span className="min-w-5 h-5 px-1 rounded-full bg-slate-950 text-cyan-300 text-[11px] font-mono font-extrabold grid place-items-center">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      <div className="lg:hidden border-t border-white/10 px-3 py-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-300 overflow-x-auto no-scrollbar">
        <Link href="/trade-in" className="py-1 px-2.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 whitespace-nowrap active:scale-95 transition">♻️ استبدال جهازك القديم</Link>
        <Link href="/admin" className="py-1 px-2.5 rounded-full bg-white/[0.06] border border-white/10 text-slate-200 whitespace-nowrap active:scale-95 transition">📊 لوحة الإدارة</Link>
        {topCoupon && (
          <button
            type="button"
            onClick={() => {
              applyCouponCode(topCoupon.code);
              navigator.clipboard?.writeText(topCoupon.code).catch(() => {});
            }}
            className="py-1 px-2.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-cyan-300 font-mono whitespace-nowrap active:scale-95 transition"
          >
            🎟️ {topCoupon.code}
          </button>
        )}
      </div>
    </header>
  );
}
