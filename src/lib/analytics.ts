import type { AnalyticsSummary, LocalDbSchema, OrderStatus, UserRole } from './types';
import { STORE_CURRENCY } from './seed-data';

/**
 * محرك التحليلات الحتمي — جميع الأرقام والمبيعات والأرباح تُحسب بالكود 100%
 * ولا يُسمح لنموذج الذكاء الاصطناعي باختراع أو تعديل أي رقم.
 */
export function computeAnalytics(db: LocalDbSchema, daysWindow = 0): AnalyticsSummary {
  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const monthKey = now.toISOString().slice(0, 7);
  const cutoffTs = daysWindow > 0 ? now.getTime() - daysWindow * 86400000 : 0;

  const byStatus: Record<OrderStatus, number> = {
    new: 0,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  let revenue = 0;
  let grossProfit = 0;
  let ordersCount = 0;
  let cancelledOrdersCount = 0;
  let unitsSold = 0;
  let todayRevenue = 0;
  let todayProfit = 0;
  let todayOrders = 0;
  let monthRevenue = 0;
  let monthProfit = 0;
  let monthOrders = 0;

  const dailyMap = new Map<string, { revenue: number; profit: number; orders: number; units: number }>();
  const monthlyMap = new Map<string, { revenue: number; profit: number; orders: number; units: number }>();
  const brandMap = new Map<string, { revenue: number; profit: number; units: number }>();
  const phoneSalesMap = new Map<string, { units: number; revenue: number; profit: number }>();

  const phoneLookup = new Map(db.phones.map((p) => [p.id, p]));
  for (const b of db.brands) {
    brandMap.set(b.name, { revenue: 0, profit: 0, units: 0 });
  }

  for (const order of db.orders) {
    const oTime = new Date(order.createdAt).getTime();
    const oDay = order.createdAt.slice(0, 10);
    const oMonth = order.createdAt.slice(0, 7);

    // مؤشرات اليوم والشهر تُحسب دائماً من كامل السجل غير الملغي
    if (order.orderStatus !== 'cancelled') {
      const net = Math.max(0, order.subtotal - order.discountAmount);
      if (oDay === todayKey) {
        todayRevenue += net;
        todayProfit += order.grossProfit;
        todayOrders += 1;
      }
      if (oMonth === monthKey) {
        monthRevenue += net;
        monthProfit += order.grossProfit;
        monthOrders += 1;
      }
    }

    if (cutoffTs > 0 && oTime < cutoffTs) continue;

    byStatus[order.orderStatus] = (byStatus[order.orderStatus] || 0) + 1;
    if (order.orderStatus === 'cancelled') {
      cancelledOrdersCount += 1;
      continue;
    }

    const netOrderRev = Math.max(0, order.subtotal - order.discountAmount);
    const orderProfit = order.grossProfit;
    const orderUnits = order.items.reduce((a, b) => a + b.qty, 0);

    ordersCount += 1;
    revenue += netOrderRev;
    grossProfit += orderProfit;
    unitsSold += orderUnits;

    const dRow = dailyMap.get(oDay) || { revenue: 0, profit: 0, orders: 0, units: 0 };
    dRow.revenue += netOrderRev;
    dRow.profit += orderProfit;
    dRow.orders += 1;
    dRow.units += orderUnits;
    dailyMap.set(oDay, dRow);

    const mRow = monthlyMap.get(oMonth) || { revenue: 0, profit: 0, orders: 0, units: 0 };
    mRow.revenue += netOrderRev;
    mRow.profit += orderProfit;
    mRow.orders += 1;
    mRow.units += orderUnits;
    monthlyMap.set(oMonth, mRow);

    for (const item of order.items) {
      const ph = phoneLookup.get(item.phoneId);
      const bName = ph?.brandName || 'أخرى';
      const bRow = brandMap.get(bName) || { revenue: 0, profit: 0, units: 0 };
      bRow.revenue += item.lineTotal;
      bRow.profit += item.lineProfit;
      bRow.units += item.qty;
      brandMap.set(bName, bRow);

      const pRow = phoneSalesMap.get(item.phoneId) || { units: 0, revenue: 0, profit: 0 };
      pRow.units += item.qty;
      pRow.revenue += item.lineTotal;
      pRow.profit += item.lineProfit;
      phoneSalesMap.set(item.phoneId, pRow);
    }
  }

  let inventoryRetailValue = 0;
  let inventoryCostValue = 0;
  const lowStockAlerts: AnalyticsSummary['lowStockAlerts'] = [];

  const allPhonePerf = db.phones
    .filter((p) => p.isActive)
    .map((p) => {
      let stockQty = 0;
      for (const v of p.variants) {
        if (!v.isActive) continue;
        stockQty += v.stockQty;
        inventoryRetailValue += v.price * v.stockQty;
        inventoryCostValue += v.costPrice * v.stockQty;
        if (v.stockQty <= v.lowStockThreshold) {
          lowStockAlerts.push({
            phoneId: p.id,
            variantId: v.id,
            phoneName: p.name,
            variantLabel: `${v.storageGb}GB / ${v.ramGb}GB - ${v.colorNameAr}`,
            sku: v.sku,
            stockQty: v.stockQty,
            threshold: v.lowStockThreshold,
            price: v.price,
          });
        }
      }
      const perf = phoneSalesMap.get(p.id) || { units: 0, revenue: 0, profit: 0 };
      return {
        phoneId: p.id,
        name: p.name,
        brand: p.brandName,
        units: perf.units,
        revenue: Math.round(perf.revenue),
        profit: Math.round(perf.profit),
        stockQty,
      };
    });

  lowStockAlerts.sort((a, b) => a.stockQty - b.stockQty);

  const topSellers = [...allPhonePerf]
    .filter((p) => p.units > 0)
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 6);

  const leastSellers = [...allPhonePerf]
    .sort((a, b) => a.units - b.units || a.revenue - b.revenue)
    .slice(0, 5)
    .map(({ profit: _p, ...rest }) => rest);

  const daily = [...dailyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, v]) => ({ date, revenue: Math.round(v.revenue), profit: Math.round(v.profit), orders: v.orders, units: v.units }));

  const monthly = [...monthlyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, revenue: Math.round(v.revenue), profit: Math.round(v.profit), orders: v.orders, units: v.units }));

  const byBrand = [...brandMap.entries()]
    .map(([brand, v]) => ({ brand, revenue: Math.round(v.revenue), profit: Math.round(v.profit), units: v.units }))
    .sort((a, b) => b.revenue - a.revenue);

  const profitMarginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0;

  return {
    generatedAt: now.toISOString(),
    currency: STORE_CURRENCY,
    totals: {
      revenue: Math.round(revenue),
      grossProfit: Math.round(grossProfit),
      profitMarginPct,
      ordersCount,
      cancelledOrdersCount,
      unitsSold,
      averageOrderValue: ordersCount > 0 ? Math.round(revenue / ordersCount) : 0,
      inventoryRetailValue: Math.round(inventoryRetailValue),
      inventoryCostValue: Math.round(inventoryCostValue),
      todayRevenue: Math.round(todayRevenue),
      todayProfit: Math.round(todayProfit),
      todayOrders,
      monthRevenue: Math.round(monthRevenue),
      monthProfit: Math.round(monthProfit),
      monthOrders,
      openHandoffsCount: db.handoffs.filter((h) => h.status !== 'resolved').length,
      pendingStockAlertsCount: (db.stockAlerts || []).filter((a) => !a.notified).length,
    },
    byStatus,
    daily,
    monthly,
    byBrand,
    topSellers,
    leastSellers,
    lowStockAlerts,
  };
}

/** إخفاء بيانات الأرباح والتكاليف عن الموظف (مخصصة للمدير admin فقط) */
export function filterAnalyticsByRole(summary: AnalyticsSummary, role: UserRole): AnalyticsSummary {
  if (role === 'admin') return summary;
  return {
    ...summary,
    totals: {
      ...summary.totals,
      grossProfit: 0,
      profitMarginPct: 0,
      inventoryCostValue: 0,
      todayProfit: 0,
      monthProfit: 0,
    },
    daily: summary.daily.map((d) => ({ ...d, profit: 0 })),
    monthly: summary.monthly.map((m) => ({ ...m, profit: 0 })),
    byBrand: summary.byBrand.map((b) => ({ ...b, profit: 0 })),
    topSellers: summary.topSellers.map((t) => ({ ...t, profit: 0 })),
  };
}
