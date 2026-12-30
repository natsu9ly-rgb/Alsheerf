'use client';

import Link from 'next/link';
import { Scale, X } from 'lucide-react';
import { useStore } from './StoreContext';

export function CompareBar() {
  const { compareSlugs, clearCompare } = useStore();
  if (!compareSlugs.length) return null;

  return (
    <div className="no-print fixed bottom-[5.4rem] lg:bottom-4 right-4 sm:right-1/2 sm:translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white border border-cyan-400/40 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 animate-sheet-up">
      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
        <Scale className="w-4 h-4 text-blue-400" />
        <span>أجهزة للمقارنة: {compareSlugs.length} / 3</span>
      </div>
      <Link
        href="/compare"
        className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
      >
        قارن الآن
      </Link>
      <button
        type="button"
        onClick={clearCompare}
        className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
        aria-label="إلغاء المقارنة"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
