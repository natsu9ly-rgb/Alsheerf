import { NextResponse } from 'next/server';
import { getSessionUser, hasRole } from '@/lib/auth';
import { getDbFingerprint, readDb, toPublicPhone } from '@/lib/store';
import { computeAnalytics, filterAnalyticsByRole } from '@/lib/analytics';
import { computeWebAnalytics, getWebAnalyticsFingerprint } from '@/lib/web-analytics';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ ok: false, error: 'غير مصرّح بالوصول' }, { status: 403 });
  }

  const url = new URL(req.url);
  const days = [0, 1, 7, 30, 90].includes(Number(url.searchParams.get('days')))
    ? Number(url.searchParams.get('days'))
    : 0;
  const since = url.searchParams.get('since') || '';
  const force = url.searchParams.get('full') === '1';
  const fp = `${getDbFingerprint()}-${getWebAnalyticsFingerprint()}-${days}-${user!.role}`;

  if (!force && since && since === fp) {
    return NextResponse.json({
      ok: true,
      changed: false,
      fingerprint: fp,
      serverTime: new Date().toLocaleTimeString('ar-LY'),
    });
  }

  const db = readDb();
  const fullStats = computeAnalytics(db, days);
  const roleStats = filterAnalyticsByRole(fullStats, user!.role);
  const isAdmin = user!.role === 'admin';

  const orders = isAdmin
    ? db.orders
    : db.orders.map(({ totalCost: _tc, grossProfit: _gp, items, ...o }) => ({
        ...o,
        totalCost: 0,
        grossProfit: 0,
        items: items.map(({ unitCost: _uc, lineProfit: _lp, ...it }) => ({ ...it, unitCost: 0, lineProfit: 0 })),
      }));

  const phones = isAdmin ? db.phones : db.phones.map(toPublicPhone);

  return NextResponse.json({
    ok: true,
    changed: true,
    fingerprint: fp,
    serverTime: new Date().toLocaleTimeString('ar-LY'),
    role: user!.role,
    analytics: roleStats,
    webAnalytics: computeWebAnalytics(days),
    orders,
    phones,
    handoffs: db.handoffs,
    stockAlerts: db.stockAlerts || [],
    coupons: db.coupons || [],
  });
}
