import { NextResponse } from 'next/server';
import { validateCouponForSubtotal } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { code?: string; subtotal?: number };
    const res = validateCouponForSubtotal(String(body.code || ''), Number(body.subtotal || 0));
    return NextResponse.json({ ok: res.valid, ...res });
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذر التحقق من الكود' }, { status: 400 });
  }
}
