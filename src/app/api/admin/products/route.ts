import { NextResponse } from 'next/server';
import { getSessionUser, hasRole } from '@/lib/auth';
import { adjustVariantStock, savePhoneProduct } from '@/lib/store';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin'])) {
    return NextResponse.json({ ok: false, error: 'إضافة وتعديل المنتجات مخصصة للمدير فقط' }, { status: 403 });
  }
  try {
    const body = await req.json();
    if (!body.name || !body.brandName || Number(body.price) <= 0) {
      return NextResponse.json({ ok: false, error: 'يرجى تعبئة اسم الجهاز والماركة والسعر' }, { status: 422 });
    }
    const phone = savePhoneProduct({
      id: body.id || undefined,
      brandName: String(body.brandName),
      name: String(body.name),
      descriptionAr: String(body.descriptionAr || body.name),
      chipset: String(body.chipset || 'Snapdragon 8 Gen 3'),
      displaySize: Number(body.displaySize || 6.7),
      displayType: String(body.displayType || 'AMOLED 120Hz'),
      refreshRateHz: Number(body.refreshRateHz || 120),
      ramGb: Number(body.ramGb || 8),
      cameraMainMp: Number(body.cameraMainMp || 50),
      cameraDetailsAr: String(body.cameraDetailsAr || 'كاميرا ثلاثية بدقة عالية مع OIS'),
      frontCameraMp: Number(body.frontCameraMp || 16),
      batteryMah: Number(body.batteryMah || 5000),
      chargingWatts: Number(body.chargingWatts || 45),
      os: String(body.os || 'Android 15'),
      warrantyMonths: Number(body.warrantyMonths || 12),
      storageGb: Number(body.storageGb || 256),
      colorNameAr: String(body.colorNameAr || 'أسود'),
      colorHex: String(body.colorHex || '#1e293b'),
      price: Number(body.price),
      costPrice: Number(body.costPrice || Math.round(Number(body.price) * 0.8)),
      stockQty: Number(body.stockQty ?? 10),
      tags: Array.isArray(body.tags) ? body.tags : String(body.tags || 'daily').split(/[,،]+/).map((s) => s.trim()).filter(Boolean),
    });
    return NextResponse.json({ ok: true, phone });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'فشل الحفظ' }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ ok: false, error: 'غير مصرّح' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as { variantId?: string; delta?: number; exact?: number };
    if (!body.variantId) return NextResponse.json({ ok: false, error: 'معرّف النسخة مطلوب' }, { status: 422 });
    const res = adjustVariantStock(body.variantId, body.delta, body.exact);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'فشل تحديث المخزون' }, { status: 400 });
  }
}
