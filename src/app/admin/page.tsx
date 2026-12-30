import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getSessionUser, hasRole } from '@/lib/auth';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getSessionUser();

  if (!hasRole(user, ['admin', 'staff'])) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-4 shadow-lg">
          <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold">هذه اللوحة مخصصة للمدير والموظفين فقط</h1>
          <p className="text-sm text-slate-500">
            يرجى تسجيل الدخول بحساب المدير (`admin@smartphone.ly`) أو الموظف (`staff@smartphone.ly`) للوصول إلى لوحة التحكم والتقارير الفورية.
          </p>
          <Link href="/login" className="inline-block px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
            الانتقال لتسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  return <AdminDashboardClient initialRole={user!.role} initialUserName={user!.fullName} />;
}
