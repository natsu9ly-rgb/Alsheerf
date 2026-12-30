'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackEvent } from '@/lib/tracker';

/** متتبع تلقائي لزيارات صفحات SPA وعمق التمرير ومدة الجلسة (First-Party) */
export function AnalyticsTracker() {
  const pathname = usePathname();
  const startedRef = useRef<number>(Date.now());
  const maxScrollRef = useRef<number>(0);
  const leaveSentRef = useRef<boolean>(false);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    startedRef.current = Date.now();
    maxScrollRef.current = 0;
    leaveSentRef.current = false;
    const hit = new Set<number>();

    trackEvent('page_view', { title: document.title || pathname });

    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const doc = document.documentElement;
        const h = Math.max(1, doc.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.round((window.scrollY / h) * 100));
        if (pct > maxScrollRef.current) maxScrollRef.current = pct;
        for (const m of [25, 50, 75, 100]) {
          if (pct >= m && !hit.has(m)) {
            hit.add(m);
            trackEvent('scroll_depth', { scrollPct: m });
          }
        }
      }, 300);
    };

    const sendLeave = () => {
      if (leaveSentRef.current) return;
      leaveSentRef.current = true;
      const dur = Math.max(1, Math.round((Date.now() - startedRef.current) / 1000));
      trackEvent('page_leave', { durationSec: dur, scrollPct: maxScrollRef.current }, true);
    };

    const onVis = () => {
      if (document.visibilityState === 'hidden') sendLeave();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', sendLeave);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', sendLeave);
      document.removeEventListener('visibilitychange', onVis);
      sendLeave();
    };
  }, [pathname]);

  return null;
}
