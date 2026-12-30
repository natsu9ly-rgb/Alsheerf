import { NextResponse } from 'next/server';
import { addStockAlert } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { variantId?: string; customerPhone?: string };
    const phone = String(body.customerPhone || '').trim();
    if (!body.variantId || !/^\+?[0-9\s-]{8,20}$/.test(phone)) {
      return NextResponse.json({ ok: false, error: 'أدخل رقم هاتف صحيح لتصلك رسالة فور توفر الجهاز' }, { status: 422 });
    }
    const alert = addStockAlert({ variantId: body.variantId, customerPhone: phone });
    return NextResponse.json({ ok: true, alert });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'تعذر تسجيل التنبيه' }, { status: 400 });
  }
}
