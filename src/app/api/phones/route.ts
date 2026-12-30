import { NextResponse } from 'next/server';
import { getPublicPhones, readDb } from '@/lib/store';
import { FREE_SHIPPING_MIN, SHIPPING_FEE, STORE_CURRENCY } from '@/lib/seed-data';

export async function GET() {
  const db = readDb();
  return NextResponse.json({
    ok: true,
    currency: STORE_CURRENCY,
    freeShippingMin: db.settings?.freeShippingMin ?? FREE_SHIPPING_MIN,
    shippingFee: db.settings?.shippingFee ?? SHIPPING_FEE,
    whatsappPhone: db.settings?.whatsappPhone ?? '218910000000',
    brands: db.brands,
    installmentPlans: db.installmentPlans,
    coupons: (db.coupons || []).filter((c) => c.active),
    phones: getPublicPhones(),
  });
}
