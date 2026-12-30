'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Coupon, PublicPhone, PublicPhoneVariant, SessionUser } from '@/lib/types';
import { trackEvent } from '@/lib/tracker';

export interface CartItem {
  phoneId: string;
  phoneSlug: string;
  phoneName: string;
  brandName: string;
  variantId: string;
  variantLabel: string;
  colorHex: string;
  price: number;
  maxStock: number;
  qty: number;
}

export interface TradeInEstimate {
  model: string;
  storage: string;
  condition: string;
  credit: number;
}

interface StoreContextValue {
  currency: string;
  whatsappPhone: string;
  freeShippingMin: number;
  shippingFee: number;
  activeCoupons: Coupon[];
  appliedCoupon: string;
  couponDiscount: number;
  couponError: string;
  applyCouponCode: (code: string) => Promise<boolean>;
  clearCoupon: () => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  addToCart: (phone: PublicPhone, variant: PublicPhoneVariant, qty?: number) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  wishlistSlugs: string[];
  wishlistOpen: boolean;
  setWishlistOpen: (v: boolean) => void;
  toggleWishlist: (slug: string, name?: string) => void;
  compareSlugs: string[];
  toggleCompare: (slug: string, name?: string) => void;
  clearCompare: () => void;
  tradeIn: TradeInEstimate | null;
  setTradeIn: (est: TradeInEstimate | null) => void;
  chatOpen: boolean;
  setChatOpen: (v: boolean) => void;
  chatSeedPrompt: string;
  openChatWithPrompt: (prompt: string) => void;
  clearChatSeedPrompt: () => void;
  user: SessionUser | null;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  toastMsg: string;
  showToast: (msg: string) => void;
  formatMoney: (n: number) => string;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const currency = process.env.NEXT_PUBLIC_CURRENCY || 'د.ل';
  const [whatsappPhone, setWhatsappPhone] = useState('218910000000');
  const [freeShippingMin, setFreeShippingMin] = useState(1500);
  const [shippingFee, setShippingFee] = useState(25);
  const [activeCoupons, setActiveCoupons] = useState<Coupon[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistSlugs, setWishlistSlugs] = useState<string[]>([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [tradeIn, setTradeInState] = useState<TradeInEstimate | null>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatSeedPrompt, setChatSeedPrompt] = useState('');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = useCallback((msg: string) => setToastMsg(msg), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    try {
      const savedCart = JSON.parse(localStorage.getItem('mobily_cart') || '[]');
      if (Array.isArray(savedCart)) setCart(savedCart);
      const savedCmp = JSON.parse(localStorage.getItem('mobily_compare') || '[]');
      if (Array.isArray(savedCmp)) setCompareSlugs(savedCmp.slice(0, 3));
      const savedWish = JSON.parse(localStorage.getItem('mobily_wish') || '[]');
      if (Array.isArray(savedWish)) setWishlistSlugs(savedWish);
      const savedTrade = JSON.parse(localStorage.getItem('mobily_tradein') || 'null');
      if (savedTrade && typeof savedTrade.credit === 'number') setTradeInState(savedTrade);
    } catch { /* ignore */ }

    fetch('/api/phones')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          if (d.whatsappPhone) setWhatsappPhone(d.whatsappPhone);
          if (typeof d.freeShippingMin === 'number') setFreeShippingMin(d.freeShippingMin);
          if (typeof d.shippingFee === 'number') setShippingFee(d.shippingFee);
          if (Array.isArray(d.coupons)) setActiveCoupons(d.coupons);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => { try { localStorage.setItem('mobily_cart', JSON.stringify(cart)); } catch { /* ignore */ } }, [cart]);
  useEffect(() => { try { localStorage.setItem('mobily_compare', JSON.stringify(compareSlugs)); } catch { /* ignore */ } }, [compareSlugs]);
  useEffect(() => { try { localStorage.setItem('mobily_wish', JSON.stringify(wishlistSlugs)); } catch { /* ignore */ } }, [wishlistSlugs]);

  const setTradeIn = useCallback((est: TradeInEstimate | null) => {
    setTradeInState(est);
    if (est) trackEvent('trade_in_calc', { model: est.model, credit: est.credit });
    try { localStorage.setItem('mobily_tradein', JSON.stringify(est)); } catch { /* ignore */ }
  }, []);

  const cartCount = cart.reduce((a, b) => a + b.qty, 0);
  const cartSubtotal = cart.reduce((a, b) => a + b.price * b.qty, 0);

  // إعادة التحقق من الكوبون تلقائياً عند تغيّر مجموع السلة
  useEffect(() => {
    if (!appliedCoupon || cartSubtotal <= 0) {
      setCouponDiscount(0);
      setCouponError('');
      return;
    }
    fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: appliedCoupon, subtotal: cartSubtotal }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setCouponDiscount(d.discount || 0);
          setCouponError('');
        } else {
          setCouponDiscount(0);
          setCouponError(d.error || 'كود الخصم غير مستوفٍ للشروط');
        }
      })
      .catch(() => {});
  }, [appliedCoupon, cartSubtotal]);

  const applyCouponCode = useCallback(async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return false;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal: cartSubtotal }),
      });
      const d = await res.json();
      setAppliedCoupon(code);
      if (d.ok) {
        setCouponDiscount(d.discount || 0);
        setCouponError('');
        showToast(`🎟️ تم تفعيل كود ${code} (خصم ${d.discount} ${currency})`);
        return true;
      }
      setCouponDiscount(0);
      setCouponError(d.error || 'كود الخصم غير صالح');
      return false;
    } catch {
      setCouponError('تعذر التحقق من الكود');
      return false;
    }
  }, [cartSubtotal, currency, showToast]);

  const clearCoupon = useCallback(() => {
    setAppliedCoupon('');
    setCouponDiscount(0);
    setCouponError('');
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok) setUser(data.user || null);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { refreshUser(); }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    showToast('تم تسجيل الخروج بنجاح');
  }, [showToast]);

  const addToCart = useCallback((phone: PublicPhone, variant: PublicPhoneVariant, qty = 1) => {
    if (variant.stockQty < 1) {
      showToast('عذراً، نفدت كمية هذه النسخة حالياً');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.variantId === variant.id);
      if (idx >= 0) {
        const nextQty = Math.min(prev[idx].qty + qty, variant.stockQty, 10);
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: nextQty, price: variant.price, maxStock: variant.stockQty };
        return copy;
      }
      return [
        ...prev,
        {
          phoneId: phone.id,
          phoneSlug: phone.slug,
          phoneName: phone.name,
          brandName: phone.brandName,
          variantId: variant.id,
          variantLabel: `${variant.storageGb}GB / ${variant.ramGb}GB — ${variant.colorNameAr}`,
          colorHex: variant.colorHex,
          price: variant.price,
          maxStock: variant.stockQty,
          qty: Math.min(qty, variant.stockQty, 10),
        },
      ];
    });
    showToast(`✔ تمت إضافة ${phone.name} إلى السلة`);
    trackEvent('add_to_cart', { phoneId: phone.id, phoneName: phone.name, brand: phone.brandName, qty, value: variant.price * qty });
  }, [showToast]);

  const updateQty = useCallback((variantId: string, qty: number) => {
    setCart((prev) =>
      qty < 1
        ? prev.filter((i) => i.variantId !== variantId)
        : prev.map((i) => (i.variantId === variantId ? { ...i, qty: Math.min(qty, i.maxStock, 10) } : i))
    );
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => {
      const target = prev.find((i) => i.variantId === variantId);
      if (target) trackEvent('remove_from_cart', { phoneId: target.phoneId, phoneName: target.phoneName });
      return prev.filter((i) => i.variantId !== variantId);
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon('');
    setCouponDiscount(0);
    setCouponError('');
  }, []);

  const toggleWishlist = useCallback((slug: string, name?: string) => {
    setWishlistSlugs((prev) => {
      if (prev.includes(slug)) {
        showToast('تمت الإزالة من المفضلة');
        return prev.filter((s) => s !== slug);
      }
      showToast(`❤️ تمت إضافة ${name || 'الجهاز'} إلى المفضلة`);
      trackEvent('wishlist_add', { phoneName: name || slug });
      return [...prev, slug];
    });
  }, [showToast]);

  const toggleCompare = useCallback((slug: string, name?: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) {
        showToast('تمت الإزالة من المقارنة');
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 3) {
        showToast('يمكنك مقارنة 3 أجهزة كحد أقصى في نفس الوقت');
        return prev;
      }
      showToast(`⚖️ تمت إضافة ${name || 'الجهاز'} للمقارنة`);
      trackEvent('compare_add', { phoneName: name || slug });
      return [...prev, slug];
    });
  }, [showToast]);

  const clearCompare = useCallback(() => setCompareSlugs([]), []);

  const openChatWithPrompt = useCallback((prompt: string) => {
    setChatSeedPrompt(prompt);
    setChatOpen(true);
    trackEvent('chat_open');
  }, []);

  const clearChatSeedPrompt = useCallback(() => setChatSeedPrompt(''), []);

  const formatMoney = useCallback(
    (n: number) => `${Number(n || 0).toLocaleString('ar-LY', { maximumFractionDigits: 2 })} ${currency}`,
    [currency]
  );

  return (
    <StoreContext.Provider
      value={{
        currency,
        whatsappPhone,
        freeShippingMin,
        shippingFee,
        activeCoupons,
        appliedCoupon,
        couponDiscount,
        couponError,
        applyCouponCode,
        clearCoupon,
        cart,
        cartCount,
        cartSubtotal,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        wishlistSlugs,
        wishlistOpen,
        setWishlistOpen,
        toggleWishlist,
        compareSlugs,
        toggleCompare,
        clearCompare,
        tradeIn,
        setTradeIn,
        chatOpen,
        setChatOpen,
        chatSeedPrompt,
        openChatWithPrompt,
        clearChatSeedPrompt,
        user,
        refreshUser,
        logout,
        toastMsg,
        showToast,
        formatMoney,
      }}
    >
      {children}
      {toastMsg && (
        <div className="no-print fixed bottom-5 right-1/2 translate-x-1/2 z-[90] px-5 py-3 rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-bold shadow-2xl border border-white/15">
          {toastMsg}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be inside StoreProvider');
  return ctx;
}
