import { NextResponse } from 'next/server';
import { getSessionUser, hasRole } from '@/lib/auth';
import { updateHandoffStatus, updateOrderStatus } from '@/lib/store';
import type { HandoffStatus, OrderStatus } from '@/lib/types';

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ ok: false, error: 'غير مصرّح' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      type?: 'order' | 'handoff';
      id?: string;
      status?: string;
      note?: string;
    };

    if (body.type === 'handoff') {
      const valid: HandoffStatus[] = ['open', 'in_progress', 'resolved'];
      if (!body.id || !valid.includes(body.status as HandoffStatus)) {
        return NextResponse.json({ ok: false, error: 'حالة التذكرة غير صالحة' }, { status: 422 });
      }
      const handoff = updateHandoffStatus(body.id, body.status as HandoffStatus, user!.fullName);
      return NextResponse.json({ ok: true, handoff });
    }

    const validOrder: OrderStatus[] = ['new', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!body.id || !validOrder.includes(body.status as OrderStatus)) {
      return NextResponse.json({ ok: false, error: 'حالة الطلب غير صالحة' }, { status: 422 });
    }
    const res = updateOrderStatus(body.id, body.status as OrderStatus, body.note);
    return NextResponse.json({ ok: true, orderStatus: res.order.orderStatus, stockChanged: res.stockChanged });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'فشل التحديث' }, { status: 409 });
  }
}
