import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { readDb } from '@/lib/store';
import { getSessionUser, hasRole } from '@/lib/auth';
import { STORE_CURRENCY } from '@/lib/seed-data';
import { PrintInvoiceButton } from '@/components/PrintInvoiceButton';

export const dynamic = 'force-dynamic';

export default async function OrderInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ phone?: string }>;
}) {
  const { orderNumber } = await params;
  const { phone = '' } = await searchParams;

  const db = readDb();
  const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase());
  if (!order) notFound();

  const user = await getSessionUser();
  const isStaffOrAdmin = hasRole(user, ['admin', 'staff']);
  const digits = phone.replace(/\D/g, '');
  const savedDigits = order.customerPhone.replace(/\D/g, '');
  const phoneMatches = digits.length >= 4 && savedDigits.endsWith(digits);

  if (!isStaffOrAdmin && !phoneMatches && (!user || order.userId !== user.id)) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-3">
          <h1 className="text-xl font-extrabold">التحقق مطلوب لعرض الفاتورة</h1>
          <p className="text-sm text-slate-500">توجّه لصفحة تتبع الطلب وأدخل رقم الطلب مع آخر 4 أرقام من هاتفك لفتح الفاتورة الرسمية.</p>
          <Link href={`/track?order=${encodeURIComponent(order.orderNumber)}`} className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
            التحقق من الطلب
          </Link>
        </div>
      </div>
    );
  }

  const fmt = (n: number) => `${Number(n || 0).toLocaleString('ar-LY')} ${STORE_CURRENCY}`;
  const phoneLookup = new Map(db.phones.map((p) => [p.id, p]));

  return (
    <div
      className="min-h-screen py-10 px-4"
      style={{
        backgroundImage: 'repeating-linear-gradient(-45deg, rgba(30,58,138,0.04), rgba(30,58,138,0.04) 12px, transparent 12px, transparent 24px)',
      }}
    >
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link href="/track" className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 flex items-center gap-1">
          <ArrowRight className="w-4 h-4" />
          رجوع لتتبع الطلب
        </Link>
        <PrintInvoiceButton />
      </div>

      {/* Official Security-Paper Warranty Certificate */}
      <article className="print-card relative overflow-hidden bg-[#fffefb] dark:bg-slate-900 border-2 border-indigo-900 dark:border-indigo-500 ring-4 ring-double ring-amber-400/70 rounded-xl shadow-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 grid place-items-center -rotate-12 text-5xl font-extrabold tracking-widest text-indigo-900/[0.04] dark:text-indigo-200/[0.04]"
        >
          سمارت فون — ضمان أصلي
        </div>
        <div className="bg-gradient-to-l from-indigo-950 via-blue-950 to-slate-900 text-amber-200 px-6 py-2.5 flex items-center justify-between text-xs font-bold border-b-2 border-amber-400">
          <span>📜 شهادة فاتورة مبيعات وضمان رسمية معتمدة</span>
          <span className="font-mono">OFFICIAL WARRANTY BOND</span>
        </div>
        <div className="relative z-10 p-6 sm:p-8 space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-double border-amber-400/70">
          <div>
            <div className="flex items-center gap-2 font-extrabold text-xl">
              <span className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-400 text-white grid place-items-center">S</span>
              <span>سمارت فون للهواتف النقالة</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">فاتورة مبيعات وضمان رسمي إلكترونية</p>
          </div>
          <div className="text-left text-xs space-y-1">
            <div className="font-mono font-extrabold text-base text-blue-600" dir="ltr">{order.orderNumber}</div>
            <div>التاريخ: {order.createdAt.slice(0, 16).replace('T', ' ')}</div>
            <div>طريقة الدفع: <strong>{order.paymentMethod === 'online' ? 'إلكتروني' : order.paymentMethod === 'installment' ? 'تقسيط' : 'عند الاستلام'}</strong></div>
          </div>
        </header>

        <div className="grid sm:grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
          <div className="space-y-1">
            <span className="text-slate-500 block">بيانات العميل</span>
            <strong className="text-sm block">{order.customerName}</strong>
            <div dir="ltr" className="text-right">{order.customerPhone}</div>
          </div>
          <div className="space-y-1">
            <span className="text-slate-500 block">عنوان التوصيل</span>
            <strong className="text-sm block">{order.shippingCity}</strong>
            <div>{order.shippingAddress}</div>
          </div>
        </div>

        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800 text-right">
              <th className="p-3 rounded-r-xl">الجهاز والنسخة</th>
              <th className="p-3">الضمان</th>
              <th className="p-3">الكمية</th>
              <th className="p-3">السعر</th>
              <th className="p-3 rounded-l-xl">الإجمالي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {order.items.map((it) => {
              const ph = phoneLookup.get(it.phoneId);
              return (
                <tr key={it.id}>
                  <td className="p-3">
                    <strong className="block">{it.phoneName}</strong>
                    <span className="text-xs text-slate-500">{it.variantLabel}</span>
                  </td>
                  <td className="p-3 text-emerald-600 font-bold">{ph?.warrantyMonths ?? 12} شهراً</td>
                  <td className="p-3">{it.qty}</td>
                  <td className="p-3">{fmt(it.unitPrice)}</td>
                  <td className="p-3 font-bold">{fmt(it.lineTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="flex flex-wrap items-end justify-between gap-6 pt-5 border-t-2 border-double border-amber-400/70">
          <div className="flex items-center gap-4 max-w-sm">
            <div className="w-20 h-20 rounded-full shrink-0 border-[3px] border-double border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-indigo-950 dark:text-amber-200 grid place-items-center text-center text-[11px] font-extrabold leading-tight -rotate-6 shadow-inner">
              ✓ معتمد<br />ضمان<br />الوكيل
            </div>
            <div className="text-xs text-slate-500 space-y-1">
              <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                شهادة الضمان سارية من تاريخ الفاتورة
              </div>
              <p>يمكنك التحقق من حالة الطلب والضمان في أي وقت عبر صفحة التتبع برقم الطلب <span dir="ltr" className="font-mono">{order.orderNumber}</span>.</p>
            </div>
          </div>
          <div className="w-full sm:w-64 space-y-1.5 text-sm p-3.5 rounded-xl bg-indigo-50/50 dark:bg-slate-800/60 border border-indigo-200/70 dark:border-slate-700">
            <div className="flex justify-between"><span className="text-slate-500">المجموع الفرعي</span><strong>{fmt(order.subtotal)}</strong></div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>الخصم {order.couponCode ? `(${order.couponCode})` : ''}</span>
                <span>− {fmt(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between"><span className="text-slate-500">الشحن</span><strong>{order.shippingFee === 0 ? 'مجاني' : fmt(order.shippingFee)}</strong></div>
            <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-indigo-200 dark:border-slate-700">
              <span>الإجمالي النهائي</span>
              <span className="text-indigo-700 dark:text-amber-300">{fmt(order.totalAmount)}</span>
            </div>
          </div>
        </div>
        </div>
      </article>
    </div>
    </div>
  );
}
