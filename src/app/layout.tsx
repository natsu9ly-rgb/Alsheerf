import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { StoreProvider } from '@/components/StoreContext';
import { Navbar } from '@/components/Navbar';
import { CartDrawer } from '@/components/CartDrawer';
import { WishlistDrawer } from '@/components/WishlistDrawer';
import { CompareBar } from '@/components/CompareBar';
import { ChatWidget } from '@/components/ChatWidget';
import { AnalyticsTracker } from '@/components/AnalyticsTracker';
import { MobileEnhancements } from '@/components/MobileEnhancements';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#060913',
};

export const metadata: Metadata = {
  title: 'سمارت فون | متجر الهواتف النقالة بالذكاء الاصطناعي',
  description:
    'أحدث الهواتف النقالة من Apple وSamsung وXiaomi وHonor وGoogle وOnePlus مع مساعد مبيعات ذكي، مقارنة 3 أجهزة، تقسيط، وتتبع فوري للطلبات.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans min-h-screen flex flex-col">
        <ThemeProvider>
          <StoreProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <footer className="no-print mt-16 pb-24 lg:pb-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
                <div>
                  <div className="flex items-center gap-2 font-extrabold text-lg text-slate-900 dark:text-white">
                    <span className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-400 text-white grid place-items-center">S</span>
                    <span>سمارت فون</span>
                  </div>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">
                    متجر هواتف نقالة مدعوم بالذكاء الاصطناعي — ضمان رسمي، تقسيط ميسّر، وتوصيل سريع وآمن.
                  </p>
                </div>
                <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
                  <h4 className="font-bold text-slate-900 dark:text-white mb-2">روابط سريعة</h4>
                  <div><a href="/" className="hover:text-blue-600">تصفح الهواتف</a></div>
                  <div><a href="/compare" className="hover:text-blue-600">مقارنة الأجهزة (3)</a></div>
                  <div><a href="/track" className="hover:text-blue-600">تتبع حالة الطلب</a></div>
                  <div><a href="/admin" className="hover:text-blue-600">لوحة الإدارة والتقارير الفورية</a></div>
                </div>
                <div className="space-y-1.5 text-slate-600 dark:text-slate-400">
                  <h4 className="font-bold text-slate-900 dark:text-white mb-2">الثقة والأمان</h4>
                  <p>🛡️ ضمان رسمي من 12 إلى 24 شهراً</p>
                  <p>🔒 دفع إلكتروني مشفّر بدون تخزين بيانات البطاقات</p>
                  <p>🚚 شحن مجاني للطلبات فوق 1,500 د.ل</p>
                </div>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 py-4 text-center text-xs text-slate-500">
                © {new Date().getFullYear()} سمارت فون — Next.js + Tailwind + Supabase + AI
              </div>
            </footer>
            <CartDrawer />
            <WishlistDrawer />
            <CompareBar />
            <ChatWidget />
            <MobileEnhancements />
            <AnalyticsTracker />
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
