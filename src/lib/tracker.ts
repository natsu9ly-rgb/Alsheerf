'use client';

import type { WebAnalyticsEventName } from './types';

const ENDPOINT = '/api/analytics/track';

function randId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function getVid(): string {
  if (typeof window === 'undefined') return '';
  try {
    let v = localStorage.getItem('mobily_vid');
    if (!v) {
      v = randId('v');
      localStorage.setItem('mobily_vid', v);
    }
    return v;
  } catch {
    return randId('v');
  }
}

function getSid(): string {
  if (typeof window === 'undefined') return '';
  try {
    let s = sessionStorage.getItem('mobily_sid');
    if (!s) {
      s = randId('s');
      sessionStorage.setItem('mobily_sid', s);
    }
    return s;
  } catch {
    return randId('s');
  }
}

export function trackEvent(
  event: WebAnalyticsEventName,
  meta: Record<string, string | number> = {},
  useBeacon = false
): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;

  const payload = JSON.stringify({
    event,
    vid: getVid(),
    sid: getSid(),
    path: window.location.pathname || '/',
    referrer: document.referrer || '',
    screenW: window.innerWidth || 0,
    meta,
  });

  if (useBeacon && navigator.sendBeacon) {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    } catch { /* fallback */ }
  }

  try {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch { /* ignore */ }
}
