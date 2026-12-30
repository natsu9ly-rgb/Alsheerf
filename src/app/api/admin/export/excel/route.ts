import ExcelJS from 'exceljs';
import { getSessionUser, hasRole } from '@/lib/auth';
import { readDb } from '@/lib/store';
import { computeAnalytics } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

/** تصدير تقرير Excel متعدد الأوراق (.xlsx) بتنسيق RTL عربي */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return new Response('Forbidden', { status: 403 });
  }

  const isAdmin = user!.role === 'admin';
  const url = new URL(req.url);
  const days = [0, 1, 7, 30, 90].includes(Number(url.searchParams.get('days')))
    ? Number(url.searchParams.get('days'))
    : 0;

  const db = readDb();
  const s = computeAnalytics(db, days);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Smart Phone AI Store';
  wb.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF0F172A' } },
  };

  // 1) ورقة الملخص التنفيذي
  const wsSummary = wb.addWorksheet('ملخص الأداء', { views: [{ rightToLeft: true }] });
  wsSummary.columns = [
    { header: 'المؤشر', key: 'metric', width: 32 },
    { header: 'القيمة', key: 'value', width: 24 },
  ];
  wsSummary.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  const summaryRows: Array<{ metric: string; value: string | number }> = [
    { metric: 'تاريخ التقرير', value: new Date(s.generatedAt).toLocaleString('ar-LY') },
    { metric: 'إجمالي المبيعات', value: `${s.totals.revenue} ${s.currency}` },
    ...(isAdmin
      ? [
          { metric: 'إجمالي صافي الربح', value: `${s.totals.grossProfit} ${s.currency}` },
          { metric: 'هامش الربح %', value: `${s.totals.profitMarginPct}%` },
          { metric: 'ربح الشهر الحالي', value: `${s.totals.monthProfit} ${s.currency}` },
        ]
      : []),
    { metric: 'عدد الطلبات النشطة', value: s.totals.ordersCount },
    { metric: 'الطلبات الملغاة', value: s.totals.cancelledOrdersCount },
    { metric: 'إجمالي الأجهزة المباعة', value: s.totals.unitsSold },
    { metric: 'متوسط قيمة الطلب', value: `${s.totals.averageOrderValue} ${s.currency}` },
    { metric: 'قيمة المخزون (سعر البيع)', value: `${s.totals.inventoryRetailValue} ${s.currency}` },
    { metric: 'تنبيهات نقص المخزون', value: s.lowStockAlerts.length },
  ];
  summaryRows.forEach((r) => wsSummary.addRow(r));

  // 2) ورقة المبيعات الشهرية واليومية
  const wsTime = wb.addWorksheet('المبيعات والأرباح', { views: [{ rightToLeft: true }] });
  wsTime.columns = [
    { header: 'الفترة', key: 'period', width: 16 },
    { header: 'النوع', key: 'kind', width: 14 },
    { header: 'عدد الطلبات', key: 'orders', width: 14 },
    { header: 'الأجهزة', key: 'units', width: 12 },
    { header: `المبيعات (${s.currency})`, key: 'revenue', width: 18 },
    ...(isAdmin ? [{ header: `الربح (${s.currency})`, key: 'profit', width: 18 }] : []),
  ];
  wsTime.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  s.monthly.forEach((m) =>
    wsTime.addRow({ period: m.month, kind: 'شهري', orders: m.orders, units: m.units, revenue: m.revenue, ...(isAdmin ? { profit: m.profit } : {}) })
  );
  s.daily.forEach((d) =>
    wsTime.addRow({ period: d.date, kind: 'يومي', orders: d.orders, units: d.units, revenue: d.revenue, ...(isAdmin ? { profit: d.profit } : {}) })
  );

  // 3) ورقة الطلبات
  const wsOrders = wb.addWorksheet('الطلبات', { views: [{ rightToLeft: true }] });
  wsOrders.columns = [
    { header: 'رقم الطلب', key: 'num', width: 20 },
    { header: 'التاريخ', key: 'date', width: 18 },
    { header: 'العميل', key: 'customer', width: 22 },
    { header: 'الهاتف', key: 'phone', width: 16 },
    { header: 'المدينة', key: 'city', width: 14 },
    { header: 'الدفع', key: 'pay', width: 14 },
    { header: 'الحالة', key: 'status', width: 14 },
    { header: `الإجمالي (${s.currency})`, key: 'total', width: 16 },
    ...(isAdmin ? [{ header: `الربح (${s.currency})`, key: 'profit', width: 16 }] : []),
  ];
  wsOrders.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  db.orders.forEach((o) =>
    wsOrders.addRow({
      num: o.orderNumber,
      date: o.createdAt.slice(0, 16).replace('T', ' '),
      customer: o.customerName,
      phone: o.customerPhone,
      city: o.shippingCity,
      pay: o.paymentMethod,
      status: o.orderStatus,
      total: o.totalAmount,
      ...(isAdmin ? { profit: o.orderStatus === 'cancelled' ? 0 : o.grossProfit } : {}),
    })
  );

  // 4) ورقة المخزون وتنبيهات النقص
  const wsStock = wb.addWorksheet('المخزون والتنبيهات', { views: [{ rightToLeft: true }] });
  wsStock.columns = [
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'الجهاز', key: 'phone', width: 26 },
    { header: 'الماركة', key: 'brand', width: 14 },
    { header: 'النسخة', key: 'variant', width: 24 },
    { header: `السعر (${s.currency})`, key: 'price', width: 14 },
    ...(isAdmin ? [{ header: `التكلفة (${s.currency})`, key: 'cost', width: 14 }] : []),
    { header: 'المخزون', key: 'stock', width: 12 },
    { header: 'الحالة', key: 'alert', width: 16 },
  ];
  wsStock.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  db.phones.forEach((p) => {
    p.variants.forEach((v) => {
      wsStock.addRow({
        sku: v.sku,
        phone: p.name,
        brand: p.brandName,
        variant: `${v.storageGb}GB / ${v.ramGb}GB - ${v.colorNameAr}`,
        price: v.price,
        ...(isAdmin ? { cost: v.costPrice } : {}),
        stock: v.stockQty,
        alert: v.stockQty === 0 ? 'نافد' : v.stockQty <= v.lowStockThreshold ? 'منخفض' : 'متوفر',
      });
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Response(Buffer.from(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="smartphone-report-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
