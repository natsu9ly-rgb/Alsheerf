import { NextResponse } from 'next/server';
import { findVerifiedOrder } from '@/lib/store';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { orderNumber?: string; phone?: string };
    const orderNumber = String(body.orderNumber || '').trim();
    const phone = String(body.phone || '').trim();
    const user = await getSessionUser();

    if (!/^MOB-\d{6}-[A-Z0-9]{4,6}$/i.test(orderNumber)) {
      return NextResponse.json({ ok: false, error: 'صيغة رقم الطلب غير صحيحة (مثال: MOB-261228-A101)' }, { status: 422 });
    }
    if (!user && phone.replace(/\D/g, '').length < 4) {
      return NextResponse.json({ ok: false, error: 'أدخل رقم الهاتف أو آخر 4 أرقام للتحقق من هويتك' }, { status: 422 });
    }

    const order = findVerifiedOrder(orderNumber, phone, user?.id);
    if (!order) {
      return NextResponse.json({ ok: false, error: 'لم يتم العثور على طلب مطابق بعد التحقق من الهوية' }, { status: 404 });
    }

    const firstName = order.customerName.split(/\s+/)[0] || 'عميل';
    return NextResponse.json({
      ok: true,
      order: {
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        customerMasked: `${firstName} ***`,
        shippingCity: order.shippingCity,
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        history: order.history,
        items: order.items.map(({ unitCost: _c, lineProfit: _p, ...it }) => it),
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'خطأ في التحقق من الطلب' }, { status: 400 });
  }
}
