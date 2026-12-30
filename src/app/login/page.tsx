'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, UserCheck, User } from 'lucide-react';
import { useStore } from '@/components/StoreContext';

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, showToast } = useStore();
  const [email, setEmail] = useState('admin@smartphone.ly');
  const [password, setPassword] = useState('Admin@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'فشل تسجيل الدخول');
      await refreshUser();
      showToast(`أهلاً بك ${data.user.fullName}`);
      router.push(data.user.role === 'customer' ? '/track' : '/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بيانات غير صحيحة');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
  };

  return (
    <div className="relative min-h-[calc(100vh-80px)] overflow-hidden bg-gradient-to-bl from-slate-950 via-indigo-950 to-fuchsia-950/90 py-12 px-4 grid place-items-center">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(217,70,239,0.22),transparent_42%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,0.25),transparent_45%)] pointer-events-none" />
      <div className="relative z-10 w-full max-w-4xl grid md:grid-cols-12 rounded-[32px] overflow-hidden border border-white/15 shadow-2xl backdrop-blur-xl bg-slate-900/60">
        {/* اللوحة اليمنى: بوابة الصلاحيات والأمان */}
        <div className="md:col-span-6 p-7 sm:p-9 text-white flex flex-col justify-between gap-6 bg-gradient-to-br from-indigo-900/50 via-fuchsia-900/30 to-transparent border-b md:border-b-0 md:border-l border-white/10">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-300/35 text-fuchsia-200 text-xs font-bold">
              🔐 بوابة الوصول الآمن — Aurora RBAC Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              تحكّم متكامل بصلاحيات <span className="text-transparent bg-clip-text bg-gradient-to-l from-fuchsia-300 to-cyan-300">المدير والموظف والعميل</span>
            </h1>
            <p className="text-xs sm:text-sm text-indigo-100/80 leading-relaxed">
              جلسات مشفّرة بالكامل عبر HttpOnly Cookies، مع فصل صارم بين بيانات الأرباح والتقارير المالية وعمليات التشغيل اليومية.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-fuchsia-200">اختر حساباً تجريبياً لتعبئة البيانات تلقائياً:</p>
            <div className="grid gap-2 text-xs">
              <button
                type="button"
                onClick={() => quickFill('admin@smartphone.ly', 'Admin@2026')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-between text-right transition"
              >
                <span className="flex items-center gap-2 font-bold"><ShieldCheck className="w-4 h-4 text-amber-300" /> المدير (Admin)</span>
                <span className="text-indigo-200">كل الصلاحيات + الأرباح + AI</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill('staff@smartphone.ly', 'Staff@2026')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-between text-right transition"
              >
                <span className="flex items-center gap-2 font-bold"><UserCheck className="w-4 h-4 text-cyan-300" /> موظف (Staff)</span>
                <span className="text-indigo-200">الطلبات والمخزون بدون أرباح</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill('customer@smartphone.ly', 'Customer@2026')}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-between text-right transition"
              >
                <span className="flex items-center gap-2 font-bold"><User className="w-4 h-4 text-emerald-300" /> عميل (Customer)</span>
                <span className="text-indigo-200">التسوق وتتبع طلباته فقط</span>
              </button>
            </div>
          </div>
        </div>

        {/* اللوحة اليسرى: نموذج تسجيل الدخول الزجاجي */}
        <div className="md:col-span-6 p-7 sm:p-9 bg-white dark:bg-slate-900 flex flex-col justify-center space-y-5">
          <div>
            <h2 className="text-2xl font-extrabold">تسجيل الدخول</h2>
            <p className="text-xs text-slate-500 mt-1">أدخل بريدك الإلكتروني وكلمة المرور للمتابعة</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-xs font-bold space-y-1.5">
              <span>البريد الإلكتروني</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-fuchsia-500"
              />
            </label>
            <label className="block text-xs font-bold space-y-1.5">
              <span>كلمة المرور</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-fuchsia-500"
              />
            </label>
            {error && <p className="text-sm font-bold text-rose-600">⚠ {error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-l from-indigo-600 to-fuchsia-600 hover:opacity-95 text-white font-extrabold text-sm shadow-lg shadow-indigo-600/25"
            >
              {loading ? 'جاري الدخول…' : 'دخول آمن ←'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
