import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import type {
  Coupon,
  HandoffStatus,
  LocalDbSchema,
  Order,
  OrderStatus,
  PaymentMethod,
  Phone,
  PhoneReview,
  PublicPhone,
  StockAlert,
  StoreSettings,
  SupportHandoff,
} from './types';
import { buildInitialDb, FREE_SHIPPING_MIN, SEED_COUPONS, SEED_REVIEWS, SEED_STOCK_ALERTS, SHIPPING_FEE } from './seed-data';

const DB_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smart-phone-data')
  : path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'db.json');

function ensureDbFile(): LocalDbSchema {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial = buildInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as LocalDbSchema;
    if (!parsed || !Array.isArray(parsed.phones)) throw new Error('corrupt');
    let migrated = false;
    if (!parsed.settings) {
      parsed.settings = { whatsappPhone: '218910000000', freeShippingMin: FREE_SHIPPING_MIN, shippingFee: SHIPPING_FEE };
      migrated = true;
    }
    if (!Array.isArray(parsed.coupons)) { parsed.coupons = structuredClone(SEED_COUPONS); migrated = true; }
    if (!Array.isArray(parsed.reviews)) { parsed.reviews = structuredClone(SEED_REVIEWS); migrated = true; }
    if (!Array.isArray(parsed.stockAlerts)) { parsed.stockAlerts = structuredClone(SEED_STOCK_ALERTS); migrated = true; }
    if (migrated) {
      parsed.version = 2;
      fs.writeFileSync(DB_PATH, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch {
    const initial = buildInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

export function readDb(): LocalDbSchema {
  return ensureDbFile();
}

export function writeDb(db: LocalDbSchema): void {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  db.updatedAt = new Date().toISOString();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

export function getDbFingerprint(): string {
  ensureDbFile();
  const st = fs.statSync(DB_PATH);
  return crypto
    .createHash('sha256')
    .update(`${st.mtimeMs}:${st.size}`)
    .digest('hex')
    .slice(0, 16);
}

/** إزالة أسعار التكلفة costPrice عند الإرسال للعميل أو الموظف */
export function toPublicPhone(phone: Phone): PublicPhone {
  return {
    ...phone,
    variants: phone.variants
      .filter((v) => v.isActive)
      .map(({ costPrice: _hidden, ...rest }) => rest),
  };
}

export function getPublicPhones(): PublicPhone[] {
  const db = readDb();
  return db.phones.filter((p) => p.isActive).map(toPublicPhone);
}

export function getPublicPhoneBySlug(slug: string): PublicPhone | null {
  const db = readDb();
  const found = db.phones.find((p) => p.slug === slug && p.isActive);
  return found ? toPublicPhone(found) : null;
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function validateCouponForSubtotal(rawCode: string, subtotal: number): {
  valid: boolean;
  discount: number;
  coupon: Coupon | null;
  error: string;
} {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { valid: false, discount: 0, coupon: null, error: 'أدخل كود الخصم' };
  const db = readDb();
  const cp = db.coupons.find((c) => c.code.toUpperCase() === code);
  if (!cp) return { valid: false, discount: 0, coupon: null, error: 'كود الخصم غير صحيح' };
  if (!cp.active) return { valid: false, discount: 0, coupon: cp, error: 'كود الخصم متوقف حالياً' };
  if (subtotal < cp.minOrder) {
    return { valid: false, discount: 0, coupon: cp, error: `الحد الأدنى لهذا الكود هو ${cp.minOrder.toLocaleString()} د.ل` };
  }
  let disc = cp.type === 'percent' ? Math.round((subtotal * cp.value) / 100) : cp.value;
  if (cp.maxDiscount > 0 && disc > cp.maxDiscount) disc = cp.maxDiscount;
  disc = Math.min(disc, subtotal);
  return { valid: true, discount: disc, coupon: cp, error: '' };
}

/** إنشاء طلب ذري (يتحقق من المخزون والكوبون ويخصم المخزون ويحسب السعر والتكلفة من الخادم فقط) */
export function createOrderAtomic(input: {
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  shippingCity: string;
  shippingAddress: string;
  notes?: string;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  items: Array<{ variantId: string; qty: number }>;
}): Order {
  const db = readDb();
  if (!input.items.length) throw new Error('السلة فارغة');

  const resolved: Array<{ phone: Phone; variant: Phone['variants'][number]; qty: number }> = [];
  for (const item of input.items) {
    const qty = Math.floor(Number(item.qty));
    if (!qty || qty < 1 || qty > 10) throw new Error('الكمية يجب أن تكون بين 1 و 10');

    let matched: { phone: Phone; variant: Phone['variants'][number] } | null = null;
    for (const ph of db.phones) {
      const v = ph.variants.find((vr) => vr.id === item.variantId && vr.isActive);
      if (v) {
        matched = { phone: ph, variant: v };
        break;
      }
    }
    if (!matched) throw new Error('أحد الأجهزة المختارة غير متوفر حالياً');
    if (matched.variant.stockQty < qty) {
      throw new Error(`الكمية المتاحة من ${matched.phone.name} (${matched.variant.colorNameAr}) هي ${matched.variant.stockQty} فقط`);
    }
    resolved.push({ ...matched, qty });
  }

  const previewSubtotal = resolved.reduce((a, r) => a + r.variant.price * r.qty, 0);
  let discountAmount = 0;
  let appliedCode: string | null = null;
  if (input.couponCode && input.couponCode.trim()) {
    const check = validateCouponForSubtotal(input.couponCode, previewSubtotal);
    if (!check.valid) throw new Error(check.error);
    discountAmount = check.discount;
    appliedCode = check.coupon!.code;
    const dbCp = db.coupons.find((c) => c.code === appliedCode);
    if (dbCp) dbCp.uses += 1;
  }

  // خصم المخزون
  const orderItems = resolved.map((r, idx) => {
    r.variant.stockQty -= r.qty;
    const lineTotal = r.variant.price * r.qty;
    const lineProfit = (r.variant.price - r.variant.costPrice) * r.qty;
    return {
      id: `oi-${Date.now()}-${idx}`,
      phoneId: r.phone.id,
      variantId: r.variant.id,
      phoneName: r.phone.name,
      variantLabel: `${r.variant.storageGb}GB / ${r.variant.ramGb}GB - ${r.variant.colorNameAr}`,
      qty: r.qty,
      unitPrice: r.variant.price,
      unitCost: r.variant.costPrice,
      lineTotal,
      lineProfit,
    };
  });

  const subtotal = orderItems.reduce((a, b) => a + b.lineTotal, 0);
  const totalCost = orderItems.reduce((a, b) => a + b.unitCost * b.qty, 0);
  const netSub = Math.max(0, subtotal - discountAmount);
  const freeMin = db.settings?.freeShippingMin ?? FREE_SHIPPING_MIN;
  const shipFeeCfg = db.settings?.shippingFee ?? SHIPPING_FEE;
  const shippingFee = netSub >= freeMin ? 0 : shipFeeCfg;
  const now = new Date();
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);

  const order: Order = {
    id: `ord-${crypto.randomUUID().slice(0, 8)}`,
    orderNumber: `MOB-${ymd}-${rand}`,
    userId: input.userId || null,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    shippingCity: input.shippingCity.trim(),
    shippingAddress: input.shippingAddress.trim(),
    notes: (input.notes || '').trim(),
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === 'online' && input.paymentReference ? 'paid' : 'pending',
    paymentProvider: input.paymentProvider || (input.paymentMethod === 'online' ? 'stripe' : input.paymentMethod),
    paymentReference: input.paymentReference || null,
    orderStatus: 'new',
    couponCode: appliedCode,
    subtotal,
    discountAmount,
    shippingFee,
    totalAmount: netSub + shippingFee,
    totalCost,
    grossProfit: netSub - totalCost,
    items: orderItems,
    history: [{ status: 'new', note: appliedCode ? `تم استلام الطلب مع كود خصم ${appliedCode}` : 'تم استلام الطلب بنجاح', createdAt: now.toISOString() }],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  db.orders.unshift(order);
  writeDb(db);
  return order;
}

/** التحقق من هوية العميل قبل عرض حالة الطلب */
export function findVerifiedOrder(orderNumber: string, phoneInput: string, userId?: string | null): Order | null {
  const db = readDb();
  const cleanNum = orderNumber.trim().toUpperCase();
  const order = db.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
  if (!order) return null;

  if (userId && order.userId && order.userId === userId) {
    return order;
  }

  const entered = normalizePhoneDigits(phoneInput);
  const saved = normalizePhoneDigits(order.customerPhone);
  if (entered.length < 4 || !saved) return null;
  if (saved === entered || saved.endsWith(entered)) {
    return order;
  }
  return null;
}

export function updateOrderStatus(orderId: string, newStatus: OrderStatus, note?: string): { order: Order; stockChanged: boolean } {
  const db = readDb();
  const order = db.orders.find((o) => o.id === orderId || o.orderNumber === orderId);
  if (!order) throw new Error('الطلب غير موجود');

  const prev = order.orderStatus;
  if (prev === newStatus) return { order, stockChanged: false };

  let stockChanged = false;
  if (prev !== 'cancelled' && newStatus === 'cancelled') {
    for (const it of order.items) {
      for (const ph of db.phones) {
        const v = ph.variants.find((vr) => vr.id === it.variantId);
        if (v) v.stockQty += it.qty;
      }
    }
    stockChanged = true;
  } else if (prev === 'cancelled' && newStatus !== 'cancelled') {
    for (const it of order.items) {
      for (const ph of db.phones) {
        const v = ph.variants.find((vr) => vr.id === it.variantId);
        if (v) {
          if (v.stockQty < it.qty) {
            throw new Error(`المخزون غير كافٍ لإعادة تفعيل الطلب لـ ${it.phoneName}`);
          }
          v.stockQty -= it.qty;
        }
      }
    }
    stockChanged = true;
  }

  order.orderStatus = newStatus;
  if (newStatus === 'delivered' && order.paymentStatus === 'pending') {
    order.paymentStatus = 'paid';
  }
  order.updatedAt = new Date().toISOString();
  order.history.push({
    status: newStatus,
    note: note || `تم تحديث حالة الطلب إلى ${newStatus}`,
    createdAt: order.updatedAt,
  });

  writeDb(db);
  return { order, stockChanged };
}

export function adjustVariantStock(variantId: string, delta?: number, exact?: number): { stockQty: number } {
  const db = readDb();
  for (const ph of db.phones) {
    const v = ph.variants.find((vr) => vr.id === variantId);
    if (v) {
      const next = exact !== undefined ? exact : v.stockQty + (delta || 0);
      v.stockQty = Math.max(0, Math.min(9999, Math.floor(next)));
      writeDb(db);
      return { stockQty: v.stockQty };
    }
  }
  throw new Error('النسخة غير موجودة');
}

export function savePhoneProduct(payload: {
  id?: string;
  brandName: string;
  name: string;
  descriptionAr: string;
  descriptionEn?: string;
  chipset: string;
  displaySize: number;
  displayType: string;
  refreshRateHz: number;
  ramGb: number;
  cameraMainMp: number;
  cameraDetailsAr: string;
  frontCameraMp: number;
  batteryMah: number;
  chargingWatts: number;
  os: string;
  warrantyMonths: number;
  storageGb: number;
  colorNameAr: string;
  colorHex: string;
  price: number;
  costPrice: number;
  stockQty: number;
  tags: string[];
}): Phone {
  const db = readDb();
  const brandSlug = payload.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let brand = db.brands.find((b) => b.slug === brandSlug || b.name.toLowerCase() === payload.brandName.toLowerCase());
  if (!brand) {
    brand = { id: `br-${brandSlug}`, name: payload.brandName, slug: brandSlug };
    db.brands.push(brand);
  }

  const existing = payload.id ? db.phones.find((p) => p.id === payload.id) : null;
  if (existing) {
    existing.brandId = brand.id;
    existing.brandName = brand.name;
    existing.brandSlug = brand.slug;
    existing.name = payload.name;
    existing.descriptionAr = payload.descriptionAr;
    existing.descriptionEn = payload.descriptionEn || payload.descriptionAr;
    existing.chipset = payload.chipset;
    existing.displaySize = payload.displaySize;
    existing.displayType = payload.displayType;
    existing.refreshRateHz = payload.refreshRateHz;
    existing.ramGb = payload.ramGb;
    existing.cameraMainMp = payload.cameraMainMp;
    existing.cameraDetailsAr = payload.cameraDetailsAr;
    existing.frontCameraMp = payload.frontCameraMp;
    existing.batteryMah = payload.batteryMah;
    existing.chargingWatts = payload.chargingWatts;
    existing.os = payload.os;
    existing.warrantyMonths = payload.warrantyMonths;
    existing.tags = payload.tags;
    if (existing.variants[0]) {
      existing.variants[0].storageGb = payload.storageGb;
      existing.variants[0].ramGb = payload.ramGb;
      existing.variants[0].colorNameAr = payload.colorNameAr;
      existing.variants[0].colorHex = payload.colorHex;
      existing.variants[0].price = payload.price;
      existing.variants[0].costPrice = payload.costPrice;
      existing.variants[0].stockQty = payload.stockQty;
    }
    writeDb(db);
    return existing;
  }

  const slug = `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;
  const id = `ph-${crypto.randomUUID().slice(0, 8)}`;
  const phone: Phone = {
    id,
    brandId: brand.id,
    brandName: brand.name,
    brandSlug: brand.slug,
    name: payload.name,
    slug,
    descriptionAr: payload.descriptionAr,
    descriptionEn: payload.descriptionEn || payload.descriptionAr,
    chipset: payload.chipset,
    displaySize: payload.displaySize,
    displayType: payload.displayType,
    refreshRateHz: payload.refreshRateHz,
    ramGb: payload.ramGb,
    cameraMainMp: payload.cameraMainMp,
    cameraDetailsAr: payload.cameraDetailsAr,
    cameraDetailsEn: payload.cameraDetailsAr,
    frontCameraMp: payload.frontCameraMp,
    batteryMah: payload.batteryMah,
    chargingWatts: payload.chargingWatts,
    os: payload.os,
    network5g: true,
    waterResistance: 'IP68',
    weightG: 198,
    warrantyMonths: payload.warrantyMonths,
    warrantyDetailsAr: `ضمان الوكيل الرسمي لمدة ${payload.warrantyMonths} شهراً`,
    warrantyDetailsEn: `${payload.warrantyMonths}-month official warranty`,
    installmentAvailable: true,
    cameraLayout: 'triple-pro',
    tags: payload.tags,
    ratingAvg: 4.8,
    reviewsCount: 1,
    isFeatured: false,
    isActive: true,
    variants: [
      {
        id: `v-${crypto.randomUUID().slice(0, 8)}`,
        phoneId: id,
        sku: `SKU-${Date.now().toString(36).toUpperCase()}`,
        storageGb: payload.storageGb,
        ramGb: payload.ramGb,
        colorNameAr: payload.colorNameAr,
        colorNameEn: payload.colorNameAr,
        colorHex: payload.colorHex || '#1e293b',
        price: payload.price,
        compareAtPrice: null,
        costPrice: payload.costPrice,
        stockQty: payload.stockQty,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
  };

  db.phones.unshift(phone);
  writeDb(db);
  return phone;
}

export function createSupportHandoff(input: {
  sessionId: string;
  customerName: string;
  customerPhone: string;
  reason: string;
  aiSummary: string;
}): SupportHandoff {
  const db = readDb();
  const h: SupportHandoff = {
    id: `hf-${crypto.randomUUID().slice(0, 6)}`,
    sessionId: input.sessionId || `sess-${Date.now()}`,
    customerName: input.customerName.trim() || 'عميل زائر',
    customerPhone: input.customerPhone.trim(),
    reason: input.reason.trim(),
    aiSummary: input.aiSummary.trim(),
    status: 'open',
    assignedTo: null,
    createdAt: new Date().toISOString(),
  };
  db.handoffs.unshift(h);
  writeDb(db);
  return h;
}

export function updateHandoffStatus(id: string, status: HandoffStatus, assignedTo?: string): SupportHandoff {
  const db = readDb();
  const h = db.handoffs.find((x) => x.id === id);
  if (!h) throw new Error('التذكرة غير موجودة');
  h.status = status;
  if (assignedTo) h.assignedTo = assignedTo;
  writeDb(db);
  return h;
}

export function addPhoneReview(input: { phoneId: string; authorName: string; rating: number; comment: string }): {
  review: PhoneReview;
  ratingAvg: number;
  reviewsCount: number;
} {
  const db = readDb();
  const phone = db.phones.find((p) => p.id === input.phoneId);
  if (!phone) throw new Error('الجهاز غير موجود');
  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const newCount = phone.reviewsCount + 1;
  const newAvg = Math.round(((phone.ratingAvg * phone.reviewsCount + rating) / newCount) * 10) / 10;
  phone.reviewsCount = newCount;
  phone.ratingAvg = newAvg;

  const review: PhoneReview = {
    id: `rev-${crypto.randomUUID().slice(0, 6)}`,
    phoneId: phone.id,
    authorName: input.authorName.trim(),
    rating,
    comment: input.comment.trim(),
    verifiedPurchase: false,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  writeDb(db);
  return { review, ratingAvg: newAvg, reviewsCount: newCount };
}

export function addStockAlert(input: { variantId: string; customerPhone: string }): StockAlert {
  const db = readDb();
  let matched: { phone: Phone; variant: Phone['variants'][number] } | null = null;
  for (const ph of db.phones) {
    const v = ph.variants.find((vr) => vr.id === input.variantId);
    if (v) { matched = { phone: ph, variant: v }; break; }
  }
  if (!matched) throw new Error('النسخة غير موجودة');
  const alert: StockAlert = {
    id: `sa-${crypto.randomUUID().slice(0, 6)}`,
    phoneId: matched.phone.id,
    phoneName: matched.phone.name,
    variantId: matched.variant.id,
    variantLabel: `${matched.variant.storageGb}GB / ${matched.variant.ramGb}GB - ${matched.variant.colorNameAr}`,
    customerPhone: input.customerPhone.trim(),
    notified: false,
    createdAt: new Date().toISOString(),
  };
  db.stockAlerts.unshift(alert);
  writeDb(db);
  return alert;
}

export function markStockAlertNotified(id: string): StockAlert {
  const db = readDb();
  const a = db.stockAlerts.find((x) => x.id === id);
  if (!a) throw new Error('التنبيه غير موجود');
  a.notified = !a.notified;
  writeDb(db);
  return a;
}

export function saveCoupon(input: Omit<Coupon, 'uses'>): Coupon {
  const db = readDb();
  const code = input.code.trim().toUpperCase();
  const existing = db.coupons.find((c) => c.code.toUpperCase() === code);
  if (existing) {
    existing.type = input.type;
    existing.value = input.value;
    existing.minOrder = input.minOrder;
    existing.maxDiscount = input.maxDiscount;
    existing.labelAr = input.labelAr;
    existing.active = input.active;
    writeDb(db);
    return existing;
  }
  const cp: Coupon = { ...input, code, uses: 0 };
  db.coupons.unshift(cp);
  writeDb(db);
  return cp;
}

export function toggleCoupon(code: string): Coupon {
  const db = readDb();
  const cp = db.coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());
  if (!cp) throw new Error('الكود غير موجود');
  cp.active = !cp.active;
  writeDb(db);
  return cp;
}

export function deleteCoupon(code: string): void {
  const db = readDb();
  db.coupons = db.coupons.filter((c) => c.code.toUpperCase() !== code.trim().toUpperCase());
  writeDb(db);
}

export function updateStoreSettings(patch: Partial<StoreSettings>): StoreSettings {
  const db = readDb();
  db.settings = { ...db.settings, ...patch };
  writeDb(db);
  return db.settings;
}
