import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import type { WebAnalyticsEvent, WebAnalyticsEventName, WebAnalyticsSummary } from './types';
import { readDb } from './store';

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smart-phone-data')
  : path.join(process.cwd(), 'data');
const EVENTS_PATH = path.join(DATA_DIR, 'analytics-events.json');

export const ALLOWED_WEB_EVENTS = new Set<WebAnalyticsEventName>([
  'page_view',
  'phone_view',
  'search',
  'brand_filter',
  'add_to_cart',
  'remove_from_cart',
  'wishlist_add',
  'compare_add',
  'trade_in_calc',
  'checkout_start',
  'purchase',
  'chat_open',
  'chat_message',
  'scroll_depth',
  'page_leave',
]);

function detectDevice(ua: string, screenW = 0): 'mobile' | 'desktop' | 'tablet' {
  const u = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(u) || (screenW >= 640 && screenW <= 1024 && /mobile|android/.test(u))) {
    return 'tablet';
  }
  if (/mobi|android|iphone|ipod|blackberry/.test(u) || (screenW > 0 && screenW < 640)) {
    return 'mobile';
  }
  return 'desktop';
}

function classifyReferrer(ref: string): string {
  const r = ref.trim().toLowerCase();
  if (!r || r.includes('localhost') || r.includes('127.0.0.1')) return 'زيارة مباشرة';
  if (r.includes('google.')) return 'بحث Google';
  if (r.includes('facebook.') || r.includes('fb.')) return 'Facebook';
  if (r.includes('instagram.')) return 'Instagram';
  if (r.includes('tiktok.')) return 'TikTok';
  if (r.includes('whatsapp') || r.includes('wa.me')) return 'WhatsApp';
  try {
    return new URL(r).hostname || 'إحالة خارجية';
  } catch {
    return 'إحالة خارجية';
  }
}

function buildSeedEvents(): WebAnalyticsEvent[] {
  const db = readDb();
  const phones = db.phones.slice(0, 10);
  const devices: Array<'mobile' | 'desktop' | 'tablet'> = ['mobile', 'mobile', 'mobile', 'desktop', 'desktop', 'tablet'];
  const refs = ['زيارة مباشرة', 'بحث Google', 'Instagram', 'Facebook', 'WhatsApp'];
  const searches = [
    { q: 'iPhone 16 Pro Max', cnt: 1 },
    { q: 'Galaxy S25 Ultra', cnt: 1 },
    { q: 'هاتف للألعاب', cnt: 4 },
    { q: 'كاميرا 200 ميجا', cnt: 2 },
    { q: 'Xiaomi 15', cnt: 1 },
    { q: 'بطارية 6000', cnt: 2 },
    { q: 'iPhone 17 Ultra', cnt: 0 },
    { q: 'Sony Xperia 1 VI', cnt: 0 },
    { q: 'Huawei Mate XT', cnt: 0 },
  ];
  const brands = ['Apple', 'Samsung', 'Xiaomi', 'Honor', 'Google', 'OnePlus'];

  const events: WebAnalyticsEvent[] = [];
  const nowSec = Math.floor(Date.now() / 1000);

  for (let s = 0; s < 42; s++) {
    const daysAgo = s < 12 ? 0 : (s % 6) + 1;
    const hourOff = (s * 3 + 10) % 24;
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    d0.setDate(d0.getDate() - daysAgo);
    let baseTs = Math.floor(d0.getTime() / 1000) + hourOff * 3600 + ((s * 149) % 3300);
    if (baseTs > nowSec - 120) baseTs = nowSec - 180 - s * 40;

    const vid = `v_seed_${String((s % 26) + 1).padStart(2, '0')}`;
    const sid = `s_seed_${String(s + 1).padStart(3, '0')}`;
    const device = devices[s % devices.length];
    const referrer = refs[s % refs.length];

    const push = (event: WebAnalyticsEventName, offsetSec: number, pagePath: string, meta: Record<string, string | number> = {}) => {
      const ts = baseTs + offsetSec;
      events.push({
        id: `ev-${crypto.createHash('md5').update(`${sid}-${event}-${offsetSec}-${events.length}`).digest('hex').slice(0, 10)}`,
        event,
        vid,
        sid,
        path: pagePath,
        referrer,
        device,
        ts,
        createdAt: new Date(ts * 1000).toISOString(),
        meta,
        sample: true,
      });
    };

    push('page_view', 0, '/', { title: 'الرئيسية' });
    if (s % 2 === 0) {
      const sq = searches[s % searches.length];
      push('search', 16, '/', { query: sq.q, resultsCount: sq.cnt });
    }
    if (s % 3 === 0) {
      push('brand_filter', 24, '/', { brand: brands[s % brands.length] });
    }
    if (s < 34 && phones.length) {
      const ph = phones[s % phones.length];
      const v0 = ph.variants[0];
      push('page_view', 35, `/phones/${ph.slug}`, { title: ph.name });
      push('phone_view', 36, `/phones/${ph.slug}`, {
        phoneId: ph.id,
        phoneName: ph.name,
        brand: ph.brandName,
        price: v0?.price || 0,
      });
      if (s % 4 === 0) {
        push('page_view', 55, '/compare', { title: 'مقارنة الأجهزة' });
        push('compare_add', 56, '/', { phoneName: ph.name });
      }
      if (s % 6 === 0) {
        push('page_view', 62, '/trade-in', { title: 'حاسبة الاستبدال' });
        push('trade_in_calc', 70, '/trade-in', { model: 'iPhone 14 Pro', credit: 1850 });
      }
      if (s % 5 === 0) {
        push('chat_open', 45, '/');
        push('chat_message', 58, '/', { topic: 'ترشيح هاتف حسب الميزانية' });
      }
      if (s < 20) {
        push('add_to_cart', 92, `/phones/${ph.slug}`, {
          phoneId: ph.id,
          phoneName: ph.name,
          brand: ph.brandName,
          qty: 1,
          value: v0?.price || 0,
        });
        if (s < 12) {
          push('page_view', 135, '/checkout', { title: 'إتمام الطلب' });
          push('checkout_start', 136, '/checkout', { cartTotal: v0?.price || 0, itemsCount: 1 });
          if (s < 8) {
            push('purchase', 205, '/checkout', { orderNumber: `MOB-SEED-${s + 1}`, total: v0?.price || 0, itemsCount: 1 });
          }
        }
      }
    }
    const dur = 50 + ((s * 31) % 250);
    const scrollPct = [25, 50, 75, 100][s % 4];
    push('page_leave', dur, '/', { durationSec: dur, scrollPct });
  }

  events.sort((a, b) => a.ts - b.ts);
  return events;
}

function ensureEventsFile(): WebAnalyticsEvent[] {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(EVENTS_PATH)) {
    const seeded = buildSeedEvents();
    fs.writeFileSync(EVENTS_PATH, JSON.stringify(seeded), 'utf8');
    return seeded;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
    if (Array.isArray(parsed)) return parsed as WebAnalyticsEvent[];
  } catch { /* fallback */ }
  const seeded = buildSeedEvents();
  fs.writeFileSync(EVENTS_PATH, JSON.stringify(seeded), 'utf8');
  return seeded;
}

function writeEventsFile(events: WebAnalyticsEvent[]): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${EVENTS_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(events), 'utf8');
  fs.renameSync(tmp, EVENTS_PATH);
}

export function getWebAnalyticsFingerprint(): string {
  ensureEventsFile();
  const st = fs.statSync(EVENTS_PATH);
  return crypto.createHash('sha256').update(`${st.mtimeMs}:${st.size}`).digest('hex').slice(0, 12);
}

export function recordWebEvent(input: {
  event: string;
  vid?: string;
  sid?: string;
  path?: string;
  referrer?: string;
  screenW?: number;
  userAgent?: string;
  meta?: Record<string, unknown>;
}): WebAnalyticsEvent {
  const ev = String(input.event || '').trim() as WebAnalyticsEventName;
  if (!ALLOWED_WEB_EVENTS.has(ev)) {
    throw new Error('invalid_event');
  }

  const cleanId = (raw: string | undefined, prefix: string) => {
    const s = String(raw || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    return s || `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
  };

  const allowMeta = new Set([
    'phoneId', 'phoneName', 'brand', 'price', 'query', 'resultsCount', 'qty', 'value',
    'cartTotal', 'itemsCount', 'orderNumber', 'total', 'durationSec', 'scrollPct',
    'title', 'topic', 'model', 'credit',
  ]);
  const meta: Record<string, string | number> = {};
  if (input.meta && typeof input.meta === 'object') {
    for (const [k, v] of Object.entries(input.meta)) {
      if (!allowMeta.has(k)) continue;
      if (typeof v === 'number' && Number.isFinite(v)) meta[k] = Math.round(v * 100) / 100;
      else if (typeof v === 'string') meta[k] = v.trim().slice(0, 120);
    }
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const entry: WebAnalyticsEvent = {
    id: `ev-${crypto.randomBytes(5).toString('hex')}`,
    event: ev,
    vid: cleanId(input.vid, 'v'),
    sid: cleanId(input.sid, 's'),
    path: String(input.path || '/').trim().slice(0, 140) || '/',
    referrer: classifyReferrer(String(input.referrer || '')),
    device: detectDevice(String(input.userAgent || ''), Number(input.screenW || 0)),
    ts: nowSec,
    createdAt: new Date(nowSec * 1000).toISOString(),
    meta,
    sample: false,
  };

  const list = ensureEventsFile();
  list.push(entry);
  const trimmed = list.length > 5000 ? list.slice(-5000) : list;
  writeEventsFile(trimmed);
  return entry;
}

export function clearSampleWebEvents(): number {
  const list = ensureEventsFile();
  const kept = list.filter((e) => !e.sample);
  const removed = list.length - kept.length;
  writeEventsFile(kept);
  return removed;
}

export function computeWebAnalytics(days = 0): WebAnalyticsSummary {
  const all = ensureEventsFile();
  const nowSec = Math.floor(Date.now() / 1000);
  let cutoffSec = 0;
  if (days > 0) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (days > 1) d.setDate(d.getDate() - (days - 1));
    cutoffSec = Math.floor(d.getTime() / 1000);
  }

  let sampleEventsCount = 0;
  const events: WebAnalyticsEvent[] = [];
  for (const e of all) {
    if (e.sample) sampleEventsCount++;
    if (cutoffSec > 0 && e.ts < cutoffSec) continue;
    events.push(e);
  }

  let pageViews = 0;
  let chatInteractions = 0;
  let tradeInCalcs = 0;
  const visitors = new Set<string>();
  const sessions = new Set<string>();
  const activeNow = new Set<string>();
  const devBySess = new Map<string, 'mobile' | 'desktop' | 'tablet'>();
  const refBySess = new Map<string, string>();
  const dayMap = new Map<string, { views: number; sids: Set<string> }>();
  const hourly = Array(24).fill(0) as number[];
  const pageMap = new Map<string, number>();

  const fPhoneView = new Set<string>();
  const fCart = new Set<string>();
  const fCheckout = new Set<string>();
  const fPurchase = new Set<string>();

  const phoneMap = new Map<string, { phoneId: string; name: string; brand: string; views: number; carts: number }>();
  const searchMap = new Map<string, { query: string; count: number; totalResults: number; zeroCount: number }>();
  const brandMap = new Map<string, number>();
  const durations: number[] = [];
  const scrolls: number[] = [];

  for (const e of events) {
    if (e.vid) visitors.add(e.vid);
    if (e.sid) {
      sessions.add(e.sid);
      if (!devBySess.has(e.sid)) devBySess.set(e.sid, e.device || 'desktop');
      if (!refBySess.has(e.sid)) refBySess.set(e.sid, e.referrer || 'زيارة مباشرة');
      if (e.ts >= nowSec - 900) activeNow.add(e.sid);
    }

    const dt = new Date(e.ts * 1000);
    const dayStr = dt.toISOString().slice(0, 10);
    const hr = dt.getHours();
    if (hr >= 0 && hr <= 23) hourly[hr] += 1;
    const m = e.meta || {};

    if (e.event === 'page_view') {
      pageViews += 1;
      const dRow = dayMap.get(dayStr) || { views: 0, sids: new Set<string>() };
      dRow.views += 1;
      if (e.sid) dRow.sids.add(e.sid);
      dayMap.set(dayStr, dRow);
      pageMap.set(e.path || '/', (pageMap.get(e.path || '/') || 0) + 1);
    } else if (e.event === 'phone_view') {
      if (e.sid) fPhoneView.add(e.sid);
      const pid = String(m.phoneId || m.phoneName || '');
      if (pid) {
        const row = phoneMap.get(pid) || {
          phoneId: pid,
          name: String(m.phoneName || pid),
          brand: String(m.brand || ''),
          views: 0,
          carts: 0,
        };
        row.views += 1;
        phoneMap.set(pid, row);
      }
    } else if (e.event === 'add_to_cart') {
      if (e.sid) fCart.add(e.sid);
      const pid = String(m.phoneId || m.phoneName || '');
      if (pid) {
        const row = phoneMap.get(pid) || {
          phoneId: pid,
          name: String(m.phoneName || pid),
          brand: String(m.brand || ''),
          views: 0,
          carts: 0,
        };
        row.carts += 1;
        phoneMap.set(pid, row);
      }
    } else if (e.event === 'checkout_start') {
      if (e.sid) fCheckout.add(e.sid);
    } else if (e.event === 'purchase') {
      if (e.sid) fPurchase.add(e.sid);
    } else if (e.event === 'search') {
      const q = String(m.query || '').trim();
      if (q) {
        const key = q.toLowerCase();
        const row = searchMap.get(key) || { query: q, count: 0, totalResults: 0, zeroCount: 0 };
        const rc = Number(m.resultsCount || 0);
        row.count += 1;
        row.totalResults += rc;
        if (rc === 0) row.zeroCount += 1;
        searchMap.set(key, row);
      }
    } else if (e.event === 'brand_filter') {
      const b = String(m.brand || '').trim();
      if (b && b !== 'all') brandMap.set(b, (brandMap.get(b) || 0) + 1);
    } else if (e.event === 'chat_open' || e.event === 'chat_message') {
      chatInteractions += 1;
    } else if (e.event === 'trade_in_calc') {
      tradeInCalcs += 1;
    } else if (e.event === 'page_leave') {
      const d = Number(m.durationSec || 0);
      if (d > 0 && d <= 3600) durations.push(d);
      const sc = Number(m.scrollPct || 0);
      if (sc > 0 && sc <= 100) scrolls.push(sc);
    } else if (e.event === 'scroll_depth') {
      const sc = Number(m.scrollPct || 0);
      if (sc > 0 && sc <= 100) scrolls.push(sc);
    }
  }

  const sessCnt = sessions.size;
  const pvCnt = fPhoneView.size;
  const cartCnt = fCart.size;
  const chkCnt = fCheckout.size;
  const buyCnt = fPurchase.size;

  const conversionRatePct = sessCnt > 0 ? Math.round((buyCnt / sessCnt) * 1000) / 10 : 0;
  const cartAbandonmentPct = cartCnt > 0 ? Math.round((Math.max(0, cartCnt - buyCnt) / cartCnt) * 1000) / 10 : 0;
  const avgSessionSec = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;
  const avgScrollPct = scrolls.length ? Math.round(scrolls.reduce((a, b) => a + b, 0) / scrolls.length) : 0;

  const devCounts = { mobile: 0, desktop: 0, tablet: 0 };
  for (const d of devBySess.values()) devCounts[d] += 1;
  const devTot = Math.max(1, devCounts.mobile + devCounts.desktop + devCounts.tablet);
  const devices = {
    mobile: { count: devCounts.mobile, pct: Math.round((devCounts.mobile / devTot) * 1000) / 10 },
    desktop: { count: devCounts.desktop, pct: Math.round((devCounts.desktop / devTot) * 1000) / 10 },
    tablet: { count: devCounts.tablet, pct: Math.round((devCounts.tablet / devTot) * 1000) / 10 },
  };

  const refCounts = new Map<string, number>();
  for (const r of refBySess.values()) refCounts.set(r, (refCounts.get(r) || 0) + 1);
  const referrers = [...refCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([source, cnt]) => ({ source, sessions: cnt, pct: sessCnt ? Math.round((cnt / sessCnt) * 1000) / 10 : 0 }));

  const daily = [...dayMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, row]) => ({ date, views: row.views, sessions: row.sids.size }));

  const topPages = [...pageMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([p, views]) => ({ path: p, views }));

  const topPhones = [...phoneMap.values()]
    .map((p) => ({
      ...p,
      viewToCartPct: p.views > 0 ? Math.round((p.carts / p.views) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.views - a.views || b.carts - a.carts)
    .slice(0, 8);

  const allSearches = [...searchMap.values()]
    .map((s) => ({
      query: s.query,
      count: s.count,
      avgResults: s.count > 0 ? Math.round((s.totalResults / s.count) * 10) / 10 : 0,
      zeroCount: s.zeroCount,
    }))
    .sort((a, b) => b.count - a.count);

  const zeroResultSearches = allSearches
    .filter((s) => s.zeroCount > 0)
    .slice(0, 6)
    .map(({ query, count, zeroCount }) => ({ query, count, zeroCount }));

  const topBrands = [...brandMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([brand, count]) => ({ brand, count }));

  const LABELS: Record<string, [string, string]> = {
    page_view: ['👁️', 'زيارة صفحة'],
    phone_view: ['📱', 'مشاهدة هاتف'],
    search: ['🔎', 'بحث في المتجر'],
    brand_filter: ['🏷️', 'فلترة بالماركة'],
    add_to_cart: ['🛒', 'إضافة للسلة'],
    remove_from_cart: ['🗑️', 'إزالة من السلة'],
    wishlist_add: ['❤️', 'إضافة للمفضلة'],
    compare_add: ['⚖️', 'إضافة للمقارنة'],
    trade_in_calc: ['♻️', 'حاسبة الاستبدال'],
    checkout_start: ['💳', 'بدء الدفع'],
    purchase: ['🎉', 'إتمام شراء'],
    chat_open: ['🤖', 'فتح مساعد المبيعات'],
    chat_message: ['💬', 'استفسار للمساعد'],
    scroll_depth: ['📜', 'عمق التمرير'],
    page_leave: ['⏱️', 'إنهاء جلسة'],
  };

  const recentEvents = events
    .slice(-18)
    .reverse()
    .map((e) => {
      const [icon, label] = LABELS[e.event] || ['📌', e.event];
      const m = e.meta || {};
      let detail = e.path;
      if (m.phoneName) detail = String(m.phoneName);
      else if (m.query) detail = `«${m.query}» (${m.resultsCount ?? 0} نتيجة)`;
      else if (m.brand) detail = `ماركة ${m.brand}`;
      else if (m.orderNumber) detail = `طلب ${m.orderNumber}`;
      else if (m.model) detail = `${m.model} (${m.credit} د.ل)`;
      else if (m.durationSec) detail = `${m.durationSec} ثانية • تمرير ${m.scrollPct ?? 0}%`;
      else if (m.scrollPct) detail = `وصل ${m.scrollPct}% من الصفحة`;
      return {
        id: e.id,
        event: e.event,
        icon,
        label,
        detail,
        device: e.device,
        createdAt: e.createdAt,
        sample: Boolean(e.sample),
      };
    });

  return {
    summary: {
      pageViews,
      uniqueVisitors: visitors.size,
      sessions: sessCnt,
      activeNow: activeNow.size,
      conversionRatePct,
      cartAbandonmentPct,
      avgSessionSec,
      avgScrollPct,
      chatInteractions,
      tradeInCalcs,
      totalEvents: events.length,
      sampleEventsCount,
    },
    funnel: [
      { step: 'الزيارات (جلسات)', count: sessCnt, pct: 100 },
      { step: 'مشاهدة هاتف', count: pvCnt, pct: sessCnt ? Math.round((pvCnt / sessCnt) * 1000) / 10 : 0 },
      { step: 'إضافة للسلة', count: cartCnt, pct: sessCnt ? Math.round((cartCnt / sessCnt) * 1000) / 10 : 0 },
      { step: 'بدء إتمام الطلب', count: chkCnt, pct: sessCnt ? Math.round((chkCnt / sessCnt) * 1000) / 10 : 0 },
      { step: 'إتمام الشراء', count: buyCnt, pct: sessCnt ? Math.round((buyCnt / sessCnt) * 1000) / 10 : 0 },
    ],
    devices,
    referrers,
    daily,
    hourly,
    topPages,
    topPhones,
    topSearches: allSearches.slice(0, 8),
    zeroResultSearches,
    topBrands,
    recentEvents,
  };
}
