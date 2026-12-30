'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PackageSearch, CheckCircle2, Truck, Box, ShieldCheck, XCircle } from 'lucide-react';
import { useStore } from '@/components/StoreContext';

interface TrackedOrder {
  orderNumber: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  customerMasked: string;
  shippingCity: string;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  createdAt: string;
  items: Array<{ id: string; phoneName: string; variantLabel: string; qty: number; lineTotal: number }>;
  history: Array<{ status: string; note: string; createdAt: string }>;
}

const STEPS = [
  { key: 'new', label: 'تم الاستلام', icon: Box },
  { key: 'confirmed', label: 'تم التأكيد', icon: ShieldCheck },
  { key: 'processing', label: 'قيد التجهيز', icon: PackageSearch },
  { key: 'shipped', label: 'تم الشحن', icon: Truck },
  { key: 'delivered', label: 'تم التسليم', icon: CheckCircle2 },
];

function TrackInner() {
  const searchParams = useSearchParams();
  const { formatMoney } = useStore();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  useEffect(() => {
    const q = searchParams.get('order');
    if (q) setOrderNumber(q);
  }, [searchParams]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'تعذر العثور على الطلب');
      setOrder(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل البحث');
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = order ? STEPS.findIndex((s) => s.key === order.orderStatus) : -1;

  return (
    <div className="min-h-screen bg-sky-50/50 dark:bg-[#07111e] pb-14">
      {/* Live Logistics Radar Mission Header */}
      <section className="relative overflow-hidden bg-gradient-to-l from-sky-950 via-blue-950 to-indigo-950 text-white border-b border-sky-400/25">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.28),transparent_55%)]" />
        <div className="relative max-w-3xl mx-auto px-4 py-10 text-center space-y-3">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-400/15 border border-sky-300/35 text-sky-200 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
            📡 مركز تتبع الشحنات المباشر — Logistics Radar
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold flex items-center justify-center gap-2.5">
            <PackageSearch className="w-8 h-8 text-sky-300" />
            تتبع حالة طلبك بأمان
          </h1>
          <p className="text-sm text-sky-100/80 max-w-xl mx-auto">
            أدخل رقم الطلب مع رقم الهاتف (أو آخر 4 أرقام) لعرض المسار الحي للشحنة وطباعة فاتورة الضمان الرسمية.
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 -mt-5 relative z-10 space-y-6">
      <form
        onSubmit={handleTrack}
        className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900/60 rounded-3xl p-6 space-y-4 shadow-xl shadow-sky-950/10"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-xs font-bold space-y-1.5">
            <span>رقم الطلب</span>
            <input
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              required
              dir="ltr"
              placeholder="MOB-261228-A101"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block text-xs font-bold space-y-1.5">
            <span>رقم الهاتف أو آخر 4 أرقام للتحقق</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
              placeholder="4567 أو 0911234567"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>تجربة سريعة:</span>
          <button
            type="button"
            onClick={() => {
              setOrderNumber('MOB-261228-A101');
              setPhone('4567');
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-blue-600 font-mono"
            dir="ltr"
          >
            MOB-261228-A101 (4567)
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderNumber('MOB-261226-C304');
              setPhone('3987');
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-blue-600 font-mono"
            dir="ltr"
          >
            MOB-261226-C304 (3987)
          </button>
        </div>

        {error && <p className="text-sm font-bold text-rose-600">⚠ {error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm"
        >
          {loading ? 'جاري التحقق…' : '🔍 تحقق وعرض حالة الطلب'}
        </button>
      </form>

      {order && (
        <div className="bg-white dark:bg-slate-900 border-2 border-sky-200 dark:border-sky-900 rounded-3xl overflow-hidden shadow-xl">
          <div className="bg-gradient-to-l from-sky-700 to-indigo-700 text-white px-6 py-3 flex items-center justify-between text-xs font-bold">
            <span>🚚 بطاقة شحنة موثّقة — Shipping Boarding Pass</span>
            <span className="font-mono" dir="ltr">{order.orderNumber}</span>
          </div>
          <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-dashed border-sky-200 dark:border-slate-800">
            <div>
              <strong className="font-mono text-lg text-blue-600 dark:text-blue-400" dir="ltr">
                {order.orderNumber}
              </strong>
              <p className="text-xs text-slate-500">
                العميل: {order.customerMasked} • المدينة: {order.shippingCity}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              {order.paymentStatus === 'paid' ? 'مدفوع ✔' : 'الدفع عند الاستلام'}
            </span>
          </div>

          {order.orderStatus === 'cancelled' ? (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold text-sm flex items-center gap-2">
              <XCircle className="w-5 h-5" />
              تم إلغاء هذا الطلب.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STEPS.map((st, idx) => {
                const Icon = st.icon;
                const done = idx <= stepIndex;
                return (
                  <div
                    key={st.key}
                    className={`p-3 rounded-2xl border text-center text-xs ${
                      done
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5 mx-auto mb-1" />
                    {st.label}
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm">
            {order.items.map((it) => (
              <div key={it.id} className="flex justify-between">
                <span>
                  {it.phoneName} ({it.variantLabel}) × {it.qty}
                </span>
                <strong>{formatMoney(it.lineTotal)}</strong>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-extrabold text-base">
              <span>الإجمالي</span>
              <span className="text-blue-600 dark:text-blue-400">{formatMoney(order.totalAmount)}</span>
            </div>
            <div className="pt-2">
              <a
                href={`/orders/${encodeURIComponent(order.orderNumber)}/invoice?phone=${encodeURIComponent(phone.replace(/\D/g, '').slice(-4))}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                🧾 عرض وطباعة الفاتورة الرسمية (PDF)
              </a>
            </div>
          </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-500">جاري التحميل…</div>}>
      <TrackInner />
    </Suspense>
  );
}
