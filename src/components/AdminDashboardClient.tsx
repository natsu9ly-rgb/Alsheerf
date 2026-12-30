'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity, RefreshCw, Pause, Play, FileSpreadsheet, Printer, Sparkles,
  AlertTriangle, TrendingUp, TrendingDown, Headphones, Plus, Lock,
  Bell, Settings, Ticket, Trash2, Edit3, Search, MessageCircle,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  Coupon,
  Order,
  Phone,
  PublicPhone,
  StockAlert,
  StoreSettings,
  SupportHandoff,
  UserRole,
  WebAnalyticsSummary,
} from '@/lib/types';
import { useStore } from './StoreContext';

interface Props {
  initialRole: UserRole;
  initialUserName: string;
}

interface AiConfigSummary {
  provider: 'gemini' | 'openai';
  hasLiveKey: boolean;
  geminiConfigured: boolean;
  geminiMasked: string;
  geminiModel: string;
  openaiConfigured: boolean;
  openaiMasked: string;
  openaiModel: string;
}

const STATUS_LABELS: Record<string, string> = {
  new: 'جديد',
  confirmed: 'مؤكد',
  processing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export function AdminDashboardClient({ initialRole, initialUserName }: Props) {
  const { formatMoney, showToast } = useStore();
  const isAdmin = initialRole === 'admin';

  const [tab, setTab] = useState<'reports' | 'behavior' | 'orders' | 'products' | 'handoffs' | 'settings'>('reports');
  const [days, setDays] = useState<number>(0);
  const [chartMode, setChartMode] = useState<'daily' | 'monthly'>('daily');
  const [liveActive, setLiveActive] = useState(true);
  const [fingerprint, setFingerprint] = useState('');
  const [serverTime, setServerTime] = useState('');

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [webAnalytics, setWebAnalytics] = useState<WebAnalyticsSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [phones, setPhones] = useState<Array<Phone | PublicPhone>>([]);
  const [handoffs, setHandoffs] = useState<SupportHandoff[]>([]);
  const [stockAlerts, setStockAlerts] = useState<StockAlert[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  // فلاتر البحث في الجداول
  const [orderQ, setOrderQ] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [prodQ, setProdQ] = useState('');

  // توصيات AI
  const [aiReport, setAiReport] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiEngine, setAiEngine] = useState('');

  // إعدادات AI والمتجر والكوبونات
  const [aiCfg, setAiCfg] = useState<AiConfigSummary | null>(null);
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai'>('gemini');
  const [geminiKeyIn, setGeminiKeyIn] = useState('');
  const [geminiModelIn, setGeminiModelIn] = useState('gemini-2.5-flash');
  const [openaiKeyIn, setOpenaiKeyIn] = useState('');
  const [openaiModelIn, setOpenaiModelIn] = useState('gpt-4o-mini');
  const [aiTestMsg, setAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [aiTesting, setAiTesting] = useState(false);

  const [storeCfg, setStoreCfg] = useState<StoreSettings>({
    whatsappPhone: '218910000000',
    freeShippingMin: 1500,
    shippingFee: 25,
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    type: 'percent' as 'percent' | 'fixed',
    value: '10',
    minOrder: '1000',
    maxDiscount: '300',
    labelAr: '',
  });

  // نافذة إضافة / تعديل جهاز
  const [showProdModal, setShowProdModal] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    brandName: 'Samsung',
    name: '',
    chipset: 'Snapdragon 8 Gen 3',
    displaySize: '6.7',
    displayType: 'AMOLED 120Hz',
    ramGb: '12',
    storageGb: '256',
    cameraMainMp: '50',
    batteryMah: '5000',
    chargingWatts: '45',
    warrantyMonths: '12',
    colorNameAr: 'أسود تيتانيوم',
    colorHex: '#1f2937',
    price: '2500',
    costPrice: '2050',
    stockQty: '10',
    descriptionAr: '',
  });

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' });
      const d = await res.json();
      if (!d.ok) return;
      if (d.settings) setStoreCfg(d.settings);
      if (Array.isArray(d.coupons)) setCoupons(d.coupons);
      if (Array.isArray(d.stockAlerts)) setStockAlerts(d.stockAlerts);
      if (d.ai) {
        setAiCfg(d.ai);
        setAiProvider(d.ai.provider);
        setGeminiModelIn(d.ai.geminiModel || 'gemini-2.5-flash');
        setOpenaiModelIn(d.ai.openaiModel || 'gpt-4o-mini');
      }
    } catch { /* ignore */ }
  }, []);

  const pollLive = useCallback(
    async (forceFull = false, overrideDays?: number) => {
      const targetDays = overrideDays !== undefined ? overrideDays : days;
      try {
        const qs = new URLSearchParams({
          days: String(targetDays),
          since: forceFull ? '' : fingerprint,
          full: forceFull ? '1' : '0',
        });
        const res = await fetch(`/api/admin/live?${qs.toString()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const d = await res.json();
        if (!d.ok) return;
        setServerTime(d.serverTime || '');
        if (d.changed) {
          setFingerprint(d.fingerprint);
          setAnalytics(d.analytics);
          if (d.webAnalytics) setWebAnalytics(d.webAnalytics);
          setOrders(d.orders || []);
          setPhones(d.phones || []);
          setHandoffs(d.handoffs || []);
          if (Array.isArray(d.stockAlerts)) setStockAlerts(d.stockAlerts);
          if (Array.isArray(d.coupons)) setCoupons(d.coupons);
        }
      } catch { /* ignore */ }
    },
    [days, fingerprint]
  );

  useEffect(() => {
    pollLive(true, days);
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  useEffect(() => {
    if (!liveActive) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') pollLive(false);
    }, 3000);
    return () => clearInterval(t);
  }, [liveActive, pollLive]);

  const handleOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'order', id: orderId, status }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast(`✔ تم تحديث الطلب إلى ${STATUS_LABELS[status] || status}${d.stockChanged ? ' (تحديث تلقائي للمخزون)' : ''}`);
      pollLive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل التحديث');
    }
  };

  const handleHandoffStatus = async (id: string, status: string) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'handoff', id, status }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast('✔ تم تحديث حالة تذكرة التحويل');
      pollLive(true);
    } catch {
      showToast('فشل تحديث التذكرة');
    }
  };

  const handleToggleStockAlert = async (id: string) => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_stock_alert', id }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast('✔ تم تحديث حالة تنبيه العميل');
      pollLive(true);
    } catch { /* ignore */ }
  };

  const handleRestock = async (variantId: string, delta: number) => {
    try {
      const res = await fetch('/api/admin/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, delta }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast(`✔ تم تزويد المخزون إلى ${d.stockQty} قطعة`);
      pollLive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل التزويد');
    }
  };

  const handleGenerateAi = async () => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/admin/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setAiReport(d.report);
      setAiEngine(d.engine);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل التوليد');
    } finally {
      setAiLoading(false);
    }
  };

  const openEditPhone = (p: Phone | PublicPhone) => {
    const v = p.variants[0];
    setEditingProdId(p.id);
    setProdForm({
      brandName: p.brandName,
      name: p.name,
      chipset: p.chipset,
      displaySize: String(p.displaySize),
      displayType: p.displayType,
      ramGb: String(v?.ramGb ?? p.ramGb),
      storageGb: String(v?.storageGb ?? 256),
      cameraMainMp: String(p.cameraMainMp),
      batteryMah: String(p.batteryMah),
      chargingWatts: String(p.chargingWatts),
      warrantyMonths: String(p.warrantyMonths),
      colorNameAr: v?.colorNameAr || 'أسود',
      colorHex: v?.colorHex || '#1f2937',
      price: String(v?.price ?? 2000),
      costPrice: String(v && 'costPrice' in v ? v.costPrice : Math.round((v?.price ?? 2000) * 0.8)),
      stockQty: String(v?.stockQty ?? 10),
      descriptionAr: p.descriptionAr,
    });
    setShowProdModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...prodForm, id: editingProdId || undefined }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast(`✔ تم حفظ ${d.phone.name} بنجاح`);
      setShowProdModal(false);
      setEditingProdId(null);
      pollLive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الجهاز');
    }
  };

  const handleSaveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_ai',
          provider: aiProvider,
          geminiApiKey: geminiKeyIn,
          geminiModel: geminiModelIn,
          openaiApiKey: openaiKeyIn,
          openaiModel: openaiModelIn,
        }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setAiCfg(d.ai);
      setGeminiKeyIn('');
      setOpenaiKeyIn('');
      showToast('✅ تم حفظ إعدادات الذكاء الاصطناعي بأمان في الخادم');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل الحفظ');
    }
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    setAiTestMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_ai',
          provider: aiProvider,
          geminiApiKey: geminiKeyIn,
          geminiModel: geminiModelIn,
          openaiApiKey: openaiKeyIn,
          openaiModel: openaiModelIn,
        }),
      });
      const d = await res.json();
      if (d.ok) {
        setAiTestMsg({ ok: true, text: `✅ الاتصال ناجح (${d.provider} / ${d.model}) خلال ${d.ms}ms — الرد: «${d.reply}»` });
      } else {
        setAiTestMsg({ ok: false, text: `❌ فشل الاتصال: ${d.error}` });
      }
    } catch {
      setAiTestMsg({ ok: false, text: '❌ تعذر تنفيذ الاختبار' });
    } finally {
      setAiTesting(false);
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_store', ...storeCfg }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setStoreCfg(d.settings);
      showToast('✅ تم حفظ إعدادات المتجر بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل الحفظ');
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_coupon', ...newCoupon }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setNewCoupon({ code: '', type: 'percent', value: '10', minOrder: '1000', maxDiscount: '300', labelAr: '' });
      showToast(`🎟️ تم حفظ كود الخصم ${d.coupon.code}`);
      pollLive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل حفظ الكوبون');
    }
  };

  const handleCouponAction = async (action: 'toggle_coupon' | 'delete_coupon', code: string) => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, code }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      showToast('✔ تم تحديث الكوبون');
      pollLive(true);
    } catch { /* ignore */ }
  };

  const renderMarkdown = (txt: string) => {
    const html = txt
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/^###\s+(.+)$/gm, '<h4 class="font-extrabold text-base mt-3 mb-1 text-blue-600 dark:text-blue-400">$1</h4>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br/>');
    return { __html: html };
  };

  const t = analytics?.totals;
  const chartData = chartMode === 'daily' ? (analytics?.daily || []) : (analytics?.monthly || []);
  const maxChartVal = Math.max(1, ...chartData.map((d) => d.revenue));
  const maxBrandRev = Math.max(1, ...(analytics?.byBrand || []).map((b) => b.revenue));

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.orderStatus !== orderStatusFilter) return false;
    if (!orderQ.trim()) return true;
    const hay = `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.shippingCity}`.toLowerCase();
    return hay.includes(orderQ.trim().toLowerCase());
  });

  const filteredPhones = phones.filter((p) => {
    if (!prodQ.trim()) return true;
    return `${p.name} ${p.brandName} ${p.chipset}`.toLowerCase().includes(prodQ.trim().toLowerCase());
  });

  return (
    <div
      className="min-h-screen bg-slate-100/90 dark:bg-[#060b14] pb-12"
      style={{
        backgroundImage: 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Executive Obsidian-Teal Command Strip */}
      <div className="no-print bg-gradient-to-l from-slate-950 via-slate-900 to-teal-950 text-white border-b-2 border-teal-400/40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`w-3 h-3 rounded-full ${liveActive ? 'bg-teal-400 animate-pulse shadow-[0_0_10px_#2dd4bf]' : 'bg-amber-400'}`} />
            <div>
              <strong className="text-sm flex items-center gap-2">
                {liveActive ? 'مركز قيادة سمارت فون — Live Command Center' : 'البث متوقف مؤقتاً'}
                <span className="px-2.5 py-0.5 rounded-full bg-teal-400/15 border border-teal-300/35 text-teal-200 text-[11px]">
                  {initialUserName} ({initialRole})
                </span>
              </strong>
              <span className="text-xs text-slate-300">آخر مزامنة: {serverTime || '—'} • تحديث تلقائي كل 3 ثوانٍ</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/admin/export/excel?days=${days}`}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              تصدير Excel (.xlsx)
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              تصدير PDF
            </button>
            <button
              type="button"
              onClick={() => setLiveActive((v) => !v)}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1"
            >
              {liveActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {liveActive ? 'إيقاف' : 'استئناف'}
            </button>
            <button
              type="button"
              onClick={() => pollLive(true)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15"
              title="تحديث الآن"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">

      {/* شريط التبويبات */}
      <nav className="no-print flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'reports' as const, label: '📡 التقارير الفورية والأرباح' },
          { id: 'behavior' as const, label: `📈 تحليلات الويب والسلوك (${webAnalytics?.summary.sessions ?? 0})` },
          { id: 'orders' as const, label: `🧾 الطلبات (${orders.length})` },
          { id: 'products' as const, label: `📱 المنتجات والمخزون (${phones.length})` },
          { id: 'handoffs' as const, label: `🎧 التحويلات والانتظار (${(t?.openHandoffsCount ?? 0) + (t?.pendingStockAlertsCount ?? 0)})` },
          ...(isAdmin ? [{ id: 'settings' as const, label: '⚙️ الإعدادات و AI والكوبونات' }] : []),
        ].map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap border transition ${
              tab === tb.id
                ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-500'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </nav>

      {/* ==================== التبويب 1: التقارير الفورية ==================== */}
      {tab === 'reports' && t && analytics && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold flex items-center gap-2">
                <Activity className="w-6 h-6 text-blue-600" />
                تقرير المبيعات والأرباح الفوري
              </h1>
              <p className="text-xs text-slate-500">جميع الأرقام محسوبة بالكود 100% من الطلبات الفعلية غير الملغاة</p>
            </div>
            <div className="no-print flex gap-1.5 flex-wrap">
              {[
                { d: 0, l: 'الكل' },
                { d: 1, l: 'اليوم' },
                { d: 7, l: '7 أيام' },
                { d: 30, l: '30 يوماً' },
                { d: 90, l: '90 يوماً' },
              ].map((p) => (
                <button
                  key={p.d}
                  type="button"
                  onClick={() => setDays(p.d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    days === p.d ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {p.l}
                </button>
              ))}
            </div>
          </div>

          {!isAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              أنت مسجل بدور «موظف (Staff)»: بيانات صافي الأرباح وأسعار التكلفة والإعدادات المالية محجوبة بصلاحيات النظام (RBAC).
            </div>
          )}

          {/* بطاقات KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="print-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-blue-600">
              <span className="text-xs text-slate-500">💰 إجمالي المبيعات</span>
              <strong className="block text-xl font-extrabold mt-1">{formatMoney(t.revenue)}</strong>
              <span className="text-[11px] text-slate-400">اليوم: {formatMoney(t.todayRevenue)} • الشهر: {formatMoney(t.monthRevenue)}</span>
            </div>

            {isAdmin ? (
              <div className="print-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-500">
                <span className="text-xs text-slate-500">📈 إجمالي الأرباح ({t.profitMarginPct}%)</span>
                <strong className="block text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{formatMoney(t.grossProfit)}</strong>
                <span className="text-[11px] text-slate-400">اليوم: {formatMoney(t.todayProfit)} • الشهر: {formatMoney(t.monthProfit)}</span>
              </div>
            ) : (
              <div className="print-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-slate-400">
                <span className="text-xs text-slate-500">🔒 الأرباح والهوامش</span>
                <strong className="block text-base font-bold text-slate-400 mt-1">للمدير فقط</strong>
              </div>
            )}

            <div className="print-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-500">
              <span className="text-xs text-slate-500">🧾 الطلبات والأجهزة</span>
              <strong className="block text-xl font-extrabold mt-1">{t.ordersCount} طلب ({t.unitsSold} جهاز)</strong>
              <span className="text-[11px] text-slate-400">متوسط الطلب: {formatMoney(t.averageOrderValue)}</span>
            </div>

            <div className={`print-card p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 ${analytics.lowStockAlerts.length ? 'border-t-rose-500' : 'border-t-amber-500'}`}>
              <span className="text-xs text-slate-500">⚠️ تنبيه نقص المخزون</span>
              <strong className="block text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-1">{analytics.lowStockAlerts.length} نسخ</strong>
              <span className="text-[11px] text-slate-400">قيمة المخزون: {formatMoney(t.inventoryRetailValue)}</span>
            </div>
          </div>

          {/* الرسوم البيانية: الزمني + حصة الماركات */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-extrabold text-base">المبيعات والأرباح — {chartMode === 'daily' ? 'يومي (آخر 14 يوماً)' : 'شهري'}</h2>
                <div className="no-print inline-flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden text-xs font-bold">
                  <button type="button" onClick={() => setChartMode('daily')} className={`px-3 py-1.5 ${chartMode === 'daily' ? 'bg-blue-600 text-white' : ''}`}>يومي</button>
                  <button type="button" onClick={() => setChartMode('monthly')} className={`px-3 py-1.5 ${chartMode === 'monthly' ? 'bg-blue-600 text-white' : ''}`}>شهري</button>
                </div>
              </div>
              {!chartData.length ? (
                <p className="text-sm text-slate-500 py-8 text-center">لا توجد بيانات في الفترة المختارة</p>
              ) : (
                <div className="flex items-end gap-2 sm:gap-3 h-52 pt-4 overflow-x-auto">
                  {chartData.map((row) => {
                    const lbl = 'date' in row ? row.date.slice(5) : row.month;
                    const revH = Math.max(4, Math.round((row.revenue / maxChartVal) * 100));
                    const profH = isAdmin ? Math.max(3, Math.round((row.profit / maxChartVal) * 100)) : 0;
                    return (
                      <div key={lbl} className="flex-1 min-w-[42px] h-full flex flex-col justify-end items-center gap-1.5">
                        <div className="w-full h-full flex items-end justify-center gap-1">
                          <div title={`مبيعات ${lbl}: ${formatMoney(row.revenue)}`} className="w-4 rounded-t-lg bg-gradient-to-t from-blue-700 to-blue-400" style={{ height: `${revH}%` }} />
                          {isAdmin && (
                            <div title={`ربح ${lbl}: ${formatMoney(row.profit)}`} className="w-3 rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400" style={{ height: `${profH}%` }} />
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">{lbl}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="flex gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-500" /> المبيعات</span>
                {isAdmin && <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500" /> صافي الربح</span>}
              </div>
            </div>

            <div className="lg:col-span-4 print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">المبيعات حسب الماركة</h2>
              <div className="space-y-3 text-xs">
                {analytics.byBrand.map((b) => (
                  <div key={b.brand} className="space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{b.brand} ({b.units})</span>
                      <span>{formatMoney(b.revenue)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-l from-blue-600 to-indigo-500" style={{ width: `${Math.round((b.revenue / maxBrandRev) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* الأكثر والأقل مبيعاً + تنبيهات المخزون */}
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5 text-emerald-600">
                <TrendingUp className="w-4 h-4" />
                الأكثر مبيعاً
              </h3>
              <div className="space-y-2.5 text-xs">
                {analytics.topSellers.map((p, idx) => (
                  <div key={p.phoneId} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <div>
                      <strong className="block">{idx + 1}. {p.name}</strong>
                      <span className="text-slate-500">{p.units} جهاز • مخزون {p.stockQty}</span>
                    </div>
                    <div className="text-left">
                      <strong className="block">{formatMoney(p.revenue)}</strong>
                      {isAdmin && <span className="text-emerald-600">ربح {formatMoney(p.profit)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5 text-amber-600">
                <TrendingDown className="w-4 h-4" />
                الأقل مبيعاً (تحتاج ترويج)
              </h3>
              <div className="space-y-2.5 text-xs">
                {analytics.leastSellers.map((p) => (
                  <div key={p.phoneId} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <div>
                      <strong className="block">{p.name}</strong>
                      <span className="text-slate-500">{p.brand} • مخزون {p.stockQty}</span>
                    </div>
                    <strong className="text-amber-600">{p.units} مبيعة</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5 text-rose-600">
                <AlertTriangle className="w-4 h-4" />
                تنبيهات نقص المخزون ({analytics.lowStockAlerts.length})
              </h3>
              <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
                {analytics.lowStockAlerts.map((a) => (
                  <div key={a.variantId} className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block truncate">{a.phoneName}</strong>
                      <span className="text-slate-500 block truncate">{a.variantLabel}</span>
                      <span className="text-rose-600 font-extrabold">المتبقي: {a.stockQty}</span>
                    </div>
                    <button type="button" onClick={() => handleRestock(a.variantId, 10)} className="no-print px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold shrink-0">
                      +10
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* توصيات AI */}
          {isAdmin && (
            <div className="print-card bg-white dark:bg-slate-900 border-2 border-blue-500/40 rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-base flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    ملخص وتوصيات الذكاء الاصطناعي
                  </h3>
                  <p className="text-xs text-slate-500">الأرقام تُحسب برمجياً بالكود أولاً ثم يحلّلها الذكاء الاصطناعي بدون أي اختراع أرقام</p>
                </div>
                <div className="no-print flex gap-2">
                  <button type="button" onClick={() => setTab('settings')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold">
                    ⚙️ إعداد مفتاح AI
                  </button>
                  <button type="button" disabled={aiLoading} onClick={handleGenerateAi} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold">
                    {aiLoading ? '⏳ جاري التحليل…' : '✨ توليد التوصيات الآن'}
                  </button>
                </div>
              </div>
              {aiReport ? (
                <div className="text-sm leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div dangerouslySetInnerHTML={renderMarkdown(aiReport)} />
                  <p className="text-[11px] text-slate-400 mt-3">المحرّك: {aiEngine}</p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">اضغط «توليد التوصيات الآن» للحصول على ملخص تنفيذي وخطة زيادة الأرباح بناءً على الأرقام المحسوبة.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== التبويب 1.5: تحليلات الويب وسلوك المستخدمين ==================== */}
      {tab === 'behavior' && webAnalytics && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold">📈 تحليلات الويب وتتبع سلوك المستخدمين</h1>
              <p className="text-xs text-slate-500">تتبع فوري (First-Party) للزيارات، قمع التحويل، الأجهزة، عبارات البحث، وحاسبة الاستبدال — محدث كل 3 ثوانٍ</p>
            </div>
            <div className="no-print flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                🟢 نشطون الآن (15د): {webAnalytics.summary.activeNow}
              </span>
              {[
                { d: 0, l: 'الكل' },
                { d: 1, l: 'اليوم' },
                { d: 7, l: '7 أيام' },
                { d: 30, l: '30 يوماً' },
              ].map((p) => (
                <button
                  key={p.d}
                  type="button"
                  onClick={() => setDays(p.d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    days === p.d ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {p.l}
                </button>
              ))}
              {isAdmin && webAnalytics.summary.sampleEventsCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm('حذف أحداث التحليلات التجريبية والإبقاء على زيارات المستخدمين الحقيقية فقط؟')) return;
                    const r = await fetch('/api/analytics/track', { method: 'DELETE' });
                    const dj = await r.json();
                    if (dj.ok) {
                      showToast(`✔ تم حذف ${dj.removed} حدثاً تجريبياً`);
                      pollLive(true);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  🗑️ حذف أحداث التجربة
                </button>
              )}
            </div>
          </div>

          {/* 8 بطاقات KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { lbl: '👁️ مشاهدات الصفحات', val: webAnalytics.summary.pageViews.toLocaleString('ar-LY'), sub: `زوار فريدون: ${webAnalytics.summary.uniqueVisitors}`, color: 'border-t-blue-600' },
              { lbl: '🧭 الجلسات والتحويل', val: `${webAnalytics.summary.conversionRatePct}%`, sub: `${webAnalytics.summary.sessions} جلسة إجمالاً`, color: 'border-t-emerald-500' },
              { lbl: '🛒 معدل ترك السلة', val: `${webAnalytics.summary.cartAbandonmentPct}%`, sub: `تفاعلات AI: ${webAnalytics.summary.chatInteractions} • استبدال: ${webAnalytics.summary.tradeInCalcs}`, color: 'border-t-rose-500' },
              { lbl: '⏱️ التفاعل والبقاء', val: webAnalytics.summary.avgSessionSec >= 60 ? `${Math.floor(webAnalytics.summary.avgSessionSec / 60)}د ${webAnalytics.summary.avgSessionSec % 60}ث` : `${webAnalytics.summary.avgSessionSec} ث`, sub: `متوسط عمق التمرير: ${webAnalytics.summary.avgScrollPct}%`, color: 'border-t-indigo-500' },
            ].map((k) => (
              <div key={k.lbl} className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-4 ${k.color}`}>
                <span className="text-xs text-slate-500">{k.lbl}</span>
                <strong className="block text-xl font-extrabold mt-1">{k.val}</strong>
                <span className="text-[11px] text-slate-400">{k.sub}</span>
              </div>
            ))}
          </div>

          {/* قمع التحويل + الأجهزة والمصادر */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">🔻 قمع التحويل (Conversion Funnel)</h2>
              <div className="space-y-3">
                {webAnalytics.funnel.map((st) => (
                  <div key={st.step} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{st.step}</span>
                      <span>{st.count} جلسة ({st.pct}%)</span>
                    </div>
                    <div className="h-5 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-xl bg-gradient-to-l from-blue-600 to-indigo-500 transition-all" style={{ width: `${Math.max(st.count > 0 ? 4 : 0, st.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
              <h2 className="font-extrabold text-base">📱 توزيع الأجهزة ومصادر الزيارات</h2>
              <div className="h-4 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                <div className="bg-blue-600" style={{ width: `${webAnalytics.devices.mobile.pct}%` }} title={`جوال ${webAnalytics.devices.mobile.pct}%`} />
                <div className="bg-amber-500" style={{ width: `${webAnalytics.devices.desktop.pct}%` }} title={`كمبيوتر ${webAnalytics.devices.desktop.pct}%`} />
                <div className="bg-emerald-500" style={{ width: `${webAnalytics.devices.tablet.pct}%` }} title={`تابلت ${webAnalytics.devices.tablet.pct}%`} />
              </div>
              <div className="flex flex-wrap gap-3 text-xs font-bold">
                <span className="text-blue-600">📱 جوال: {webAnalytics.devices.mobile.count} ({webAnalytics.devices.mobile.pct}%)</span>
                <span className="text-amber-600">💻 كمبيوتر: {webAnalytics.devices.desktop.count} ({webAnalytics.devices.desktop.pct}%)</span>
                <span className="text-emerald-600">📲 تابلت: {webAnalytics.devices.tablet.count} ({webAnalytics.devices.tablet.pct}%)</span>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <strong className="block text-slate-500">🌐 مصادر الزيارات (Referrers)</strong>
                {webAnalytics.referrers.map((r) => (
                  <div key={r.source} className="flex items-center justify-between gap-2">
                    <span className="font-bold">{r.source}</span>
                    <div className="flex-1 mx-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.max(4, r.pct)}%` }} />
                    </div>
                    <span className="font-mono">{r.sessions} ({r.pct}%)</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* خريطة ساعات الذروة + الصفحات الأكثر زيارة */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">🕒 ساعات الذروة (خريطة النشاط خلال 24 ساعة)</h2>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {(() => {
                  const mx = Math.max(1, ...webAnalytics.hourly);
                  return webAnalytics.hourly.map((cnt, h) => {
                    const ratio = cnt / mx;
                    return (
                      <div
                        key={h}
                        title={`الساعة ${String(h).padStart(2, '0')}:00 — ${cnt} تفاعل`}
                        className="rounded-xl p-2 text-center border border-slate-200 dark:border-slate-800 text-[11px]"
                        style={{ background: cnt > 0 ? `rgba(37, 99, 235, ${(0.12 + ratio * 0.65).toFixed(2)})` : undefined }}
                      >
                        <span className="block opacity-70">{String(h).padStart(2, '0')}</span>
                        <strong className="block">{cnt}</strong>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-2.5">
              <h2 className="font-extrabold text-base">📄 أكثر الصفحات زيارةً</h2>
              <div className="space-y-2 text-xs">
                {webAnalytics.topPages.map((pg) => (
                  <div key={pg.path} className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <code className="text-blue-600 dark:text-blue-400 truncate" dir="ltr">{pg.path}</code>
                    <strong className="shrink-0">{pg.views} زيارة</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* أكثر الهواتف مشاهدة + البحث والفرص الضائعة */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">🔥 أكثر الهواتف مشاهدةً وتحويلها للسلة</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 text-right">
                      <th className="p-2.5">الهاتف</th>
                      <th className="p-2.5">المشاهدات</th>
                      <th className="p-2.5">للسلة</th>
                      <th className="p-2.5">التحويل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {webAnalytics.topPhones.map((ph) => (
                      <tr key={ph.phoneId}>
                        <td className="p-2.5 font-bold">{ph.name}</td>
                        <td className="p-2.5">{ph.views}</td>
                        <td className="p-2.5">{ph.carts}</td>
                        <td className={`p-2.5 font-extrabold ${ph.viewToCartPct >= 25 ? 'text-emerald-600' : 'text-slate-500'}`}>
                          {ph.viewToCartPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">🔎 عبارات البحث وفرص الطلب غير المتوفر</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 text-right">
                      <th className="p-2.5">عبارة البحث</th>
                      <th className="p-2.5">التكرار</th>
                      <th className="p-2.5">متوسط النتائج</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {webAnalytics.topSearches.map((sq) => (
                      <tr key={sq.query}>
                        <td className="p-2.5 font-bold">«{sq.query}»</td>
                        <td className="p-2.5">{sq.count}</td>
                        <td className={`p-2.5 font-bold ${sq.avgResults === 0 ? 'text-rose-600' : ''}`}>{sq.avgResults}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {webAnalytics.zeroResultSearches.length > 0 && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-dashed border-rose-400 text-xs space-y-1.5">
                  <strong className="block text-rose-700 dark:text-rose-300">⚠️ هواتف بحث عنها العملاء ولم يجدوها:</strong>
                  <div className="flex flex-wrap gap-1.5">
                    {webAnalytics.zeroResultSearches.map((z) => (
                      <span key={z.query} className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 font-bold">
                        «{z.query}» ({z.zeroCount}×)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* أكثر الماركات تصفحاً + سجل سلوك الزوار المباشر */}
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">🏷️ أكثر الماركات استكشافاً</h2>
              <div className="space-y-2.5 text-xs">
                {(() => {
                  const mx = Math.max(1, ...webAnalytics.topBrands.map((b) => b.count));
                  return webAnalytics.topBrands.map((b) => (
                    <div key={b.brand} className="space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{b.brand}</span>
                        <span>{b.count} فلترة</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${Math.max(6, Math.round((b.count / mx) * 100))}%` }} />
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
              <h2 className="font-extrabold text-base">⚡ سجل سلوك الزوار المباشر</h2>
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {webAnalytics.recentEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base shrink-0">{ev.icon}</span>
                      <div className="min-w-0">
                        <strong className="block truncate">
                          {ev.label}{' '}
                          {ev.sample && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">تجريبي</span>}
                        </strong>
                        <span className="text-slate-500 block truncate">{ev.detail}</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 font-mono">
                      {ev.device === 'mobile' ? '📱' : ev.device === 'tablet' ? '📲' : '💻'} {ev.createdAt.slice(11, 16)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== التبويب 2: إدارة الطلبات ==================== */}
      {tab === 'orders' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-extrabold text-lg">إدارة الطلبات ({filteredOrders.length})</h2>
            <div className="flex gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={orderQ}
                  onChange={(e) => setOrderQ(e.target.value)}
                  placeholder="بحث برقم الطلب أو العميل…"
                  className="pr-9 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                <option value="all">جميع الحالات</option>
                {Object.entries(STATUS_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800 text-right">
                  <th className="p-3">رقم الطلب</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">العميل</th>
                  <th className="p-3">الأجهزة</th>
                  <th className="p-3">الإجمالي</th>
                  {isAdmin && <th className="p-3">الربح</th>}
                  <th className="p-3">الحالة</th>
                  <th className="p-3">فاتورة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="p-3 font-mono font-bold text-blue-600" dir="ltr">{o.orderNumber}</td>
                    <td className="p-3 whitespace-nowrap">{o.createdAt.slice(0, 16).replace('T', ' ')}</td>
                    <td className="p-3">
                      <strong>{o.customerName}</strong>
                      <span className="block text-xs text-slate-500">{o.shippingCity} • <span dir="ltr">{o.customerPhone}</span></span>
                    </td>
                    <td className="p-3">{o.items.map((i) => `${i.phoneName} ×${i.qty}`).join('، ')}</td>
                    <td className="p-3 font-bold whitespace-nowrap">
                      {formatMoney(o.totalAmount)}
                      {o.couponCode && <span className="block text-[10px] text-emerald-600">🎟️ {o.couponCode}</span>}
                    </td>
                    {isAdmin && (
                      <td className="p-3 font-bold text-emerald-600 whitespace-nowrap">
                        {o.orderStatus === 'cancelled' ? '0' : formatMoney(o.grossProfit)}
                      </td>
                    )}
                    <td className="p-3">
                      <select
                        value={o.orderStatus}
                        onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                      >
                        {Object.entries(STATUS_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                      </select>
                    </td>
                    <td className="p-3">
                      <Link
                        href={`/orders/${encodeURIComponent(o.orderNumber)}/invoice`}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-bold inline-block"
                      >
                        🧾 فاتورة
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== التبويب 3: المنتجات والمخزون ==================== */}
      {tab === 'products' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-lg">المنتجات والمخزون ({filteredPhones.length})</h2>
            <div className="flex gap-2 flex-wrap">
              <input
                value={prodQ}
                onChange={(e) => setProdQ(e.target.value)}
                placeholder="بحث بالاسم أو الماركة…"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProdId(null);
                    setProdForm({
                      brandName: 'Samsung', name: '', chipset: 'Snapdragon 8 Gen 3', displaySize: '6.7', displayType: 'AMOLED 120Hz',
                      ramGb: '12', storageGb: '256', cameraMainMp: '50', batteryMah: '5000', chargingWatts: '45', warrantyMonths: '12',
                      colorNameAr: 'أسود', colorHex: '#1f2937', price: '2500', costPrice: '2050', stockQty: '10', descriptionAr: '',
                    });
                    setShowProdModal(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  إضافة هاتف جديد
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800 text-right">
                  <th className="p-3">الجهاز والنسخة</th>
                  <th className="p-3">الماركة</th>
                  <th className="p-3">السعر</th>
                  {isAdmin && <th className="p-3">التكلفة</th>}
                  <th className="p-3">المخزون</th>
                  <th className="p-3">تزويد</th>
                  {isAdmin && <th className="p-3">تعديل</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredPhones.flatMap((p) =>
                  p.variants.map((v, vIdx) => (
                    <tr key={v.id}>
                      <td className="p-3">
                        <strong>{p.name}</strong>
                        <span className="block text-xs text-slate-500">
                          {v.storageGb}GB / {v.ramGb}GB — {v.colorNameAr} ({v.sku})
                        </span>
                      </td>
                      <td className="p-3">{p.brandName}</td>
                      <td className="p-3 font-bold">{formatMoney(v.price)}</td>
                      {isAdmin && <td className="p-3 text-slate-500">{'costPrice' in v ? formatMoney(v.costPrice) : '—'}</td>}
                      <td className={`p-3 font-extrabold ${v.stockQty <= v.lowStockThreshold ? 'text-rose-600' : 'text-emerald-600'}`}>{v.stockQty}</td>
                      <td className="p-3 whitespace-nowrap space-x-1 space-x-reverse">
                        <button type="button" onClick={() => handleRestock(v.id, 5)} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold">+5</button>
                        <button type="button" onClick={() => handleRestock(v.id, 10)} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">+10</button>
                      </td>
                      {isAdmin && (
                        <td className="p-3">
                          {vIdx === 0 && (
                            <button type="button" onClick={() => openEditPhone(p)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500" title="تعديل">
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== التبويب 4: تحويلات الشات بوت + قائمة انتظار المخزون ==================== */}
      {tab === 'handoffs' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <Headphones className="w-5 h-5 text-blue-600" />
              تذاكر التحويل من الشات بوت ({handoffs.length})
            </h2>
            <div className="space-y-3">
              {handoffs.map((h) => (
                <div key={h.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <strong className="font-mono text-blue-600 ml-2">{h.id}</strong>
                      <strong>{h.customerName}</strong> • <span dir="ltr">{h.customerPhone}</span>
                    </div>
                    <select
                      value={h.status}
                      onChange={(e) => handleHandoffStatus(h.id, e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                    >
                      <option value="open">مفتوحة</option>
                      <option value="in_progress">قيد المعالجة</option>
                      <option value="resolved">تم الحل</option>
                    </select>
                  </div>
                  <p className="text-sm font-bold">{h.reason}</p>
                  <p className="text-xs text-slate-500">{h.aiSummary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-500" />
              قائمة انتظار «أخبرني عند التوفر» ({stockAlerts.length})
            </h2>
            {!stockAlerts.length ? (
              <p className="text-xs text-slate-500">لا توجد طلبات انتظار مخزون حالياً.</p>
            ) : (
              <div className="space-y-2.5">
                {stockAlerts.map((a) => {
                  const msg = encodeURIComponent(`مرحباً من سمارت فون! توفّر الآن هاتف ${a.phoneName} (${a.variantLabel}) الذي طلبت التنبيه عنه.`);
                  const waNum = a.customerPhone.replace(/\D/g, '').replace(/^0/, '218');
                  return (
                    <div key={a.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <strong className="block">{a.phoneName}</strong>
                        <span className="text-slate-500 block">{a.variantLabel}</span>
                        <span className="font-mono font-bold text-blue-600" dir="ltr">{a.customerPhone}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`https://wa.me/${waNum}?text=${msg}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          واتساب
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleStockAlert(a.id)}
                          className={`px-2.5 py-1.5 rounded-lg border font-bold ${a.notified ? 'bg-emerald-50 text-emerald-700 border-emerald-400' : 'border-slate-300 dark:border-slate-700'}`}
                        >
                          {a.notified ? 'تم الإبلاغ ✔' : 'تعليم كمُبلَّغ'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== التبويب 5: الإعدادات و AI والكوبونات (للمدير فقط) ==================== */}
      {tab === 'settings' && isAdmin && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* إعدادات AI */}
            <form onSubmit={handleSaveAiSettings} className="bg-white dark:bg-slate-900 border-2 border-blue-500/40 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-base flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  إعدادات الذكاء الاصطناعي (خادمي فقط)
                </h2>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${aiCfg?.hasLiveKey ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {aiCfg?.hasLiveKey ? '✅ مفتاح متصل' : 'وضع محلي ذكي'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                تُحفظ المفاتيح في الخادم فقط داخل <code>data/.ai-settings.json</code> ولا تُرسل أبداً إلى المتصفح.
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {(['gemini', 'openai'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAiProvider(p)}
                    className={`py-2.5 rounded-xl border font-extrabold ${
                      aiProvider === p ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {p === 'gemini' ? 'Google Gemini' : 'OpenAI GPT'}
                  </button>
                ))}
              </div>

              {aiProvider === 'gemini' ? (
                <div className="space-y-3 text-xs">
                  <label className="block space-y-1">
                    <span className="font-bold">مفتاح Gemini API {aiCfg?.geminiConfigured ? `(${aiCfg.geminiMasked})` : ''}</span>
                    <input
                      type="password"
                      dir="ltr"
                      value={geminiKeyIn}
                      onChange={(e) => setGeminiKeyIn(e.target.value)}
                      placeholder="AIzaSy... (اتركه فارغاً للإبقاء على المفتاح المحفوظ)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold">نموذج Gemini</span>
                    <select value={geminiModelIn} onChange={(e) => setGeminiModelIn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="gemini-2.5-flash">gemini-2.5-flash (مُوصى به)</option>
                      <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                    </select>
                  </label>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <label className="block space-y-1">
                    <span className="font-bold">مفتاح OpenAI API {aiCfg?.openaiConfigured ? `(${aiCfg.openaiMasked})` : ''}</span>
                    <input
                      type="password"
                      dir="ltr"
                      value={openaiKeyIn}
                      onChange={(e) => setOpenaiKeyIn(e.target.value)}
                      placeholder="sk-..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold">نموذج OpenAI</span>
                    <select value={openaiModelIn} onChange={(e) => setOpenaiModelIn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="gpt-4o-mini">gpt-4o-mini (سريع)</option>
                      <option value="gpt-4o">gpt-4o</option>
                    </select>
                  </label>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">💾 حفظ الإعدادات</button>
                <button type="button" disabled={aiTesting} onClick={handleTestAi} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
                  {aiTesting ? '⏳ جاري الاختبار…' : '🧪 اختبار الاتصال'}
                </button>
              </div>
              {aiTestMsg && (
                <div className={`p-3 rounded-xl text-xs font-bold ${aiTestMsg.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-300' : 'bg-rose-50 text-rose-700 border border-rose-300'}`}>
                  {aiTestMsg.text}
                </div>
              )}
            </form>

            {/* إعدادات المتجر */}
            <form onSubmit={handleSaveStoreSettings} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 text-xs">
              <h2 className="font-extrabold text-base flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-600" />
                إعدادات الشحن وواتساب المتجر
              </h2>
              <label className="block space-y-1">
                <span className="font-bold">رقم واتساب الطلبات (بالمفتاح الدولي بدون +)</span>
                <input
                  dir="ltr"
                  value={storeCfg.whatsappPhone}
                  onChange={(e) => setStoreCfg({ ...storeCfg, whatsappPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">حد الشحن المجاني</span>
                  <input
                    type="number"
                    value={storeCfg.freeShippingMin}
                    onChange={(e) => setStoreCfg({ ...storeCfg, freeShippingMin: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold">رسوم الشحن</span>
                  <input
                    type="number"
                    value={storeCfg.shippingFee}
                    onChange={(e) => setStoreCfg({ ...storeCfg, shippingFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
              </div>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white font-bold">
                💾 حفظ إعدادات المتجر
              </button>
            </form>
          </div>

          {/* إدارة أكواد الخصم */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <Ticket className="w-5 h-5 text-amber-500" />
              إدارة أكواد الخصم ({coupons.length})
            </h2>
            <form onSubmit={handleSaveCoupon} className="grid sm:grid-cols-6 gap-2.5 text-xs">
              <input required value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} placeholder="الكود (EID20)" dir="ltr" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
              <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'percent' | 'fixed' })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="percent">نسبة %</option>
                <option value="fixed">مبلغ ثابت</option>
              </select>
              <input type="number" required value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: e.target.value })} placeholder="القيمة" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input type="number" value={newCoupon.minOrder} onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: e.target.value })} placeholder="الحد الأدنى" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input value={newCoupon.labelAr} onChange={(e) => setNewCoupon({ ...newCoupon, labelAr: e.target.value })} placeholder="وصف مختصر" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">➕ حفظ الكود</button>
            </form>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              {coupons.map((c) => (
                <div key={c.code} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                  <div>
                    <strong className="font-mono text-sm text-blue-600" dir="ltr">{c.code}</strong>
                    <span className="block text-slate-500">{c.labelAr}</span>
                    <span className="text-[11px] text-slate-400">استخدم {c.uses} مرة</span>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button type="button" onClick={() => handleCouponAction('toggle_coupon', c.code)} className={`px-2.5 py-1 rounded-lg font-bold ${c.active ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-800'}`}>
                      {c.active ? 'فعّال' : 'متوقف'}
                    </button>
                    <button type="button" onClick={() => handleCouponAction('delete_coupon', c.code)} className="px-2.5 py-1 rounded-lg text-rose-500 border border-rose-200 flex items-center justify-center">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* نافذة إضافة / تعديل هاتف (للمدير فقط) */}
      {showProdModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm grid place-items-center p-4">
          <form onSubmit={handleSaveProduct} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-3 text-xs">
            <h3 className="text-lg font-extrabold">{editingProdId ? '✏️ تعديل بيانات الهاتف' : '➕ إضافة هاتف جديد للكتالوج'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1"><span className="font-bold">اسم الهاتف</span><input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">الماركة</span><input required value={prodForm.brandName} onChange={(e) => setProdForm({ ...prodForm, brandName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">سعر البيع</span><input type="number" required value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">سعر التكلفة (للأرباح)</span><input type="number" required value={prodForm.costPrice} onChange={(e) => setProdForm({ ...prodForm, costPrice: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">RAM (GB)</span><input type="number" value={prodForm.ramGb} onChange={(e) => setProdForm({ ...prodForm, ramGb: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">التخزين (GB)</span><input type="number" value={prodForm.storageGb} onChange={(e) => setProdForm({ ...prodForm, storageGb: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">الكاميرا (MP)</span><input type="number" value={prodForm.cameraMainMp} onChange={(e) => setProdForm({ ...prodForm, cameraMainMp: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">البطارية (mAh)</span><input type="number" value={prodForm.batteryMah} onChange={(e) => setProdForm({ ...prodForm, batteryMah: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">المخزون</span><input type="number" value={prodForm.stockQty} onChange={(e) => setProdForm({ ...prodForm, stockQty: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
              <label className="space-y-1"><span className="font-bold">اللون</span><input value={prodForm.colorNameAr} onChange={(e) => setProdForm({ ...prodForm, colorNameAr: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
            </div>
            <label className="block space-y-1"><span className="font-bold">الوصف</span><textarea required rows={2} value={prodForm.descriptionAr} onChange={(e) => setProdForm({ ...prodForm, descriptionAr: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" /></label>
            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white font-bold">💾 حفظ التغييرات</button>
              <button type="button" onClick={() => setShowProdModal(false)} className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold">إلغاء</button>
            </div>
          </form>
        </div>
      )}
    </div>
    </div>
  );
}
