export type UserRole = 'customer' | 'staff' | 'admin';

export type PaymentMethod = 'cod' | 'online' | 'installment';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus = 'new' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type HandoffStatus = 'open' | 'in_progress' | 'resolved';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
}

export interface PhoneVariant {
  id: string;
  phoneId: string;
  sku: string;
  storageGb: number;
  ramGb: number;
  colorNameAr: string;
  colorNameEn: string;
  colorHex: string;
  price: number;
  compareAtPrice: number | null;
  costPrice: number; // محذوف تلقائياً من الاستجابات العامة والعملاء والموظفين
  stockQty: number;
  lowStockThreshold: number;
  imageUrl?: string | null;
  isActive: boolean;
}

export type PublicPhoneVariant = Omit<PhoneVariant, 'costPrice'>;

export interface Phone {
  id: string;
  brandId: string;
  brandName: string;
  brandSlug: string;
  name: string;
  slug: string;
  descriptionAr: string;
  descriptionEn: string;
  chipset: string;
  displaySize: number;
  displayType: string;
  refreshRateHz: number;
  ramGb: number;
  cameraMainMp: number;
  cameraDetailsAr: string;
  cameraDetailsEn: string;
  frontCameraMp: number;
  batteryMah: number;
  chargingWatts: number;
  os: string;
  network5g: boolean;
  waterResistance: string;
  weightG: number;
  warrantyMonths: number;
  warrantyDetailsAr: string;
  warrantyDetailsEn: string;
  installmentAvailable: boolean;
  cameraLayout: 'triple-pro' | 'quad-ultra' | 'visor' | 'ring' | 'dual';
  tags: string[];
  ratingAvg: number;
  reviewsCount: number;
  isFeatured: boolean;
  isActive: boolean;
  variants: PhoneVariant[];
}

export interface PublicPhone extends Omit<Phone, 'variants'> {
  variants: PublicPhoneVariant[];
}

export interface InstallmentPlan {
  id: string;
  nameAr: string;
  nameEn: string;
  months: number;
  interestRatePct: number;
  minOrderAmount: number;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  maxDiscount: number;
  labelAr: string;
  active: boolean;
  uses: number;
}

export interface PhoneReview {
  id: string;
  phoneId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface StockAlert {
  id: string;
  phoneId: string;
  phoneName: string;
  variantId: string;
  variantLabel: string;
  customerPhone: string;
  notified: boolean;
  createdAt: string;
}

export interface StoreSettings {
  whatsappPhone: string;
  freeShippingMin: number;
  shippingFee: number;
}

export interface OrderItem {
  id: string;
  phoneId: string;
  variantId: string;
  phoneName: string;
  variantLabel: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  lineProfit: number;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  shippingCity: string;
  shippingAddress: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentProvider?: string | null;
  paymentReference?: string | null;
  orderStatus: OrderStatus;
  couponCode?: string | null;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  items: OrderItem[];
  history: OrderHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SupportHandoff {
  id: string;
  sessionId: string;
  customerName: string;
  customerPhone: string;
  reason: string;
  aiSummary: string;
  status: HandoffStatus;
  assignedTo?: string | null;
  createdAt: string;
}

export interface LocalDbSchema {
  version: number;
  updatedAt: string;
  settings: StoreSettings;
  brands: Brand[];
  phones: Phone[];
  installmentPlans: InstallmentPlan[];
  coupons: Coupon[];
  reviews: PhoneReview[];
  stockAlerts: StockAlert[];
  orders: Order[];
  handoffs: SupportHandoff[];
}

export interface AnalyticsSummary {
  generatedAt: string;
  currency: string;
  totals: {
    revenue: number;
    grossProfit: number;
    profitMarginPct: number;
    ordersCount: number;
    cancelledOrdersCount: number;
    unitsSold: number;
    averageOrderValue: number;
    inventoryRetailValue: number;
    inventoryCostValue: number;
    todayRevenue: number;
    todayProfit: number;
    todayOrders: number;
    monthRevenue: number;
    monthProfit: number;
    monthOrders: number;
    openHandoffsCount: number;
    pendingStockAlertsCount: number;
  };
  byStatus: Record<OrderStatus, number>;
  daily: Array<{ date: string; revenue: number; profit: number; orders: number; units: number }>;
  monthly: Array<{ month: string; revenue: number; profit: number; orders: number; units: number }>;
  byBrand: Array<{ brand: string; revenue: number; profit: number; units: number }>;
  topSellers: Array<{ phoneId: string; name: string; brand: string; units: number; revenue: number; profit: number; stockQty: number }>;
  leastSellers: Array<{ phoneId: string; name: string; brand: string; units: number; revenue: number; stockQty: number }>;
  lowStockAlerts: Array<{
    phoneId: string;
    variantId: string;
    phoneName: string;
    variantLabel: string;
    sku: string;
    stockQty: number;
    threshold: number;
    price: number;
  }>;
}

export type WebAnalyticsEventName =
  | 'page_view'
  | 'phone_view'
  | 'search'
  | 'brand_filter'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'wishlist_add'
  | 'compare_add'
  | 'trade_in_calc'
  | 'checkout_start'
  | 'purchase'
  | 'chat_open'
  | 'chat_message'
  | 'scroll_depth'
  | 'page_leave';

export interface WebAnalyticsEvent {
  id: string;
  event: WebAnalyticsEventName;
  vid: string;
  sid: string;
  path: string;
  referrer: string;
  device: 'mobile' | 'desktop' | 'tablet';
  ts: number;
  createdAt: string;
  meta: Record<string, string | number>;
  sample?: boolean;
}

export interface WebAnalyticsSummary {
  summary: {
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    activeNow: number;
    conversionRatePct: number;
    cartAbandonmentPct: number;
    avgSessionSec: number;
    avgScrollPct: number;
    chatInteractions: number;
    tradeInCalcs: number;
    totalEvents: number;
    sampleEventsCount: number;
  };
  funnel: Array<{ step: string; count: number; pct: number }>;
  devices: {
    mobile: { count: number; pct: number };
    desktop: { count: number; pct: number };
    tablet: { count: number; pct: number };
  };
  referrers: Array<{ source: string; sessions: number; pct: number }>;
  daily: Array<{ date: string; views: number; sessions: number }>;
  hourly: number[];
  topPages: Array<{ path: string; views: number }>;
  topPhones: Array<{ phoneId: string; name: string; brand: string; views: number; carts: number; viewToCartPct: number }>;
  topSearches: Array<{ query: string; count: number; avgResults: number; zeroCount: number }>;
  zeroResultSearches: Array<{ query: string; count: number; zeroCount: number }>;
  topBrands: Array<{ brand: string; count: number }>;
  recentEvents: Array<{
    id: string;
    event: string;
    icon: string;
    label: string;
    detail: string;
    device: string;
    createdAt: string;
    sample: boolean;
  }>;
}
