import { NextResponse } from 'next/server';
import { authenticateDemoCredentials, setSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const user = authenticateDemoCredentials(String(body.email || ''), String(body.password || ''));
    if (!user) {
      return NextResponse.json({ ok: false, error: 'بيانات الدخول غير صحيحة' }, { status: 401 });
    }
    await setSessionCookie(user);
    return NextResponse.json({ ok: true, user });
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذر تسجيل الدخول' }, { status: 400 });
  }
}
