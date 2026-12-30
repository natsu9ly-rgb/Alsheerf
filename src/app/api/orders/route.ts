import { NextResponse } from 'next/server';
import { createOrderAtomic, readDb } from '@/lib/store';
import { getSessionUser } from '@/lib/auth';
import type { PaymentMethod } from '@/lib/types';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: 'يجب تسجيل الدخول أولاً' }, { status: 401 });
  const db = readDb();
  const mine = db.orders
    .filter((o) => o.userId === user.id || (user.phone && o.customerPhone.endsWith(user.phone.slice(-6))))
    .map(({ totalCost: _c, grossProfit: _p, items, ...rest }) => ({
      ...rest,
      items: items.map(({ unitCost: _uc, lineProfit: _lp, ...it }) => it),
    }));
  return NextResponse.json({ ok: true, orders: mine });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      customerName?: string;
      customerPhone?: string;
      shippingCity?: string;
      shippingAddress?: string;
      notes?: string;
      couponCode?: string | null;
      paymentMethod?: PaymentMethod;
      paymentReference?: string | null;
      items?: Array<{ variantId: string; qty: number }>;
    };

    const name = String(body.customerName || '').trim();
    const phone = String(body.customerPhone || '').trim();
    const city = String(body.shippingCity || '').trim();
    const address = String(body.shippingAddress || '').trim();
    const method: PaymentMethod = ['cod', 'online', 'installment'].includes(String(body.paymentMethod))
      ? (body.paymentMethod as PaymentMethod)
      : 'cod';

    if (name.length < 3 || name.length > 80) return NextResponse.json({ ok: false, error: 'الاسم يجب أن يكون بين 3 و80 حرفاً' }, { status: 422 });
    if (!/^\+?[0-9\s-]{8,20}$/.test(phone)) return NextResponse.json({ ok: false, error: 'رقم الهاتف غير صحيح' }, { status: 422 });
    if (city.length < 2) return NextResponse.json({ ok: false, error: 'اختر المدينة' }, { status: 422 });
    if (address.length < 5) return NextResponse.json({ ok: false, error: 'العنوان قصير جداً' }, { status: 422 });

    const user = await getSessionUser();
    const order = createOrderAtomic({
      userId: user?.id || null,
      customerName: name,
      customerPhone: phone,
      shippingCity: city,
      shippingAddress: address,
      notes: body.notes || '',
      couponCode: body.couponCode || null,
      paymentMethod: method,
      paymentProvider: method === 'online' ? 'stripe' : method,
      paymentReference: method === 'online' ? (body.paymentReference || `hosted_ref_${Date.now()}`) : null,
      items: Array.isArray(body.items) ? body.items : [],
    });

    return NextResponse.json({
      ok: true,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        couponCode: order.couponCode || null,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'تعذر إنشاء الطلب';
    return NextResponse.json({ ok: false, error: msg }, { status: 409 });
  }
}
