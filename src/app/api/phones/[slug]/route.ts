import { NextResponse } from 'next/server';
import { getPublicPhoneBySlug, readDb } from '@/lib/store';

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const phone = getPublicPhoneBySlug(slug);
  if (!phone) {
    return NextResponse.json({ ok: false, error: 'الجهاز غير موجود' }, { status: 404 });
  }
  const db = readDb();
  return NextResponse.json({
    ok: true,
    phone,
    installmentPlans: db.installmentPlans,
  });
}
