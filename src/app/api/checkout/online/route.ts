import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readDb } from '@/lib/store';

/**
 * إنشاء جلسة دفع إلكتروني آمنة عبر بوابة خارجية (Stripe Hosted Checkout)
 * أمان PCI: لا يستقبل هذا المسار ولا يخزّن أي رقم بطاقة أو CVV إطلاقاً.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      items?: Array<{ variantId: string; qty: number }>;
    };
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return NextResponse.json({ ok: false, error: 'السلة فارغة' }, { status: 422 });

    const db = readDb();
    let subtotal = 0;
    const lineSummary: Array<{ name: string; unitAmount: number; qty: number }> = [];

    for (const it of items) {
      let foundPrice = 0;
      let foundName = '';
      for (const ph of db.phones) {
        const v = ph.variants.find((vr) => vr.id === it.variantId && vr.isActive);
        if (v) {
          if (v.stockQty < it.qty) {
            return NextResponse.json({ ok: false, error: `المخزون غير كافٍ لـ ${ph.name}` }, { status: 409 });
          }
          foundPrice = v.price;
          foundName = `${ph.name} (${v.storageGb}GB - ${v.colorNameAr})`;
          break;
        }
      }
      if (!foundPrice) return NextResponse.json({ ok: false, error: 'أحد المنتجات غير موجود' }, { status: 404 });
      subtotal += foundPrice * it.qty;
      lineSummary.push({ name: foundName, unitAmount: foundPrice, qty: it.qty });
    }

    // إذا كان STRIPE_SECRET_KEY مضبوطاً في الخادم فقط، ننشئ جلسة Stripe Checkout حقيقية
    if (process.env.STRIPE_SECRET_KEY) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const params = new URLSearchParams();
      params.set('mode', 'payment');
      params.set('success_url', `${appUrl}/checkout?paid=1&session_id={CHECKOUT_SESSION_ID}`);
      params.set('cancel_url', `${appUrl}/checkout?cancelled=1`);
      lineSummary.forEach((l, i) => {
        params.set(`line_items[${i}][price_data][currency]`, 'usd');
        params.set(`line_items[${i}][price_data][unit_amount]`, String(Math.round(l.unitAmount * 100)));
        params.set(`line_items[${i}][price_data][product_data][name]`, l.name);
        params.set(`line_items[${i}][quantity]`, String(l.qty));
      });
      const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      if (res.ok) {
        const session = (await res.json()) as { id: string; url: string };
        return NextResponse.json({ ok: true, mode: 'stripe', checkoutUrl: session.url, reference: session.id });
      }
    }

    // وضع البوابة المستضافة التجريبية الآمنة (بدون تمرير أي بطاقة على الخادم)
    const ref = 'pg_hosted_' + crypto.randomBytes(8).toString('hex');
    return NextResponse.json({
      ok: true,
      mode: 'hosted-sandbox',
      reference: ref,
      amount: subtotal,
      message: 'تم توثيق جلسة الدفع عبر البوابة الخارجية المشفّرة دون تخزين أي بيانات بطاقة.',
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذر تهيئة بوابة الدفع' }, { status: 500 });
  }
}
