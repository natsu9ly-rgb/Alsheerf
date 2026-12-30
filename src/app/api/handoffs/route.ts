import { NextResponse } from 'next/server';
import { createSupportHandoff } from '@/lib/store';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sessionId?: string;
      customerName?: string;
      customerPhone?: string;
      reason?: string;
      aiSummary?: string;
    };
    const phone = String(body.customerPhone || '').trim();
    const reason = String(body.reason || 'طلب التحدث مع موظف مبيعات').trim();
    if (!/^\+?[0-9\s-]{8,20}$/.test(phone)) {
      return NextResponse.json({ ok: false, error: 'يرجى إدخال رقم هاتف صحيح للتواصل' }, { status: 422 });
    }
    const handoff = createSupportHandoff({
      sessionId: body.sessionId || `sess-${Date.now()}`,
      customerName: body.customerName || 'عميل عبر الشات بوت',
      customerPhone: phone,
      reason,
      aiSummary: body.aiSummary || reason,
    });
    return NextResponse.json({ ok: true, handoff });
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذر إنشاء طلب التحويل' }, { status: 500 });
  }
}
