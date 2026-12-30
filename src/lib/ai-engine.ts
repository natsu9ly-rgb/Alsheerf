import type { AnalyticsSummary, PublicPhone } from './types';
import { findVerifiedOrder, getPublicPhones, readDb } from './store';
import { STORE_CURRENCY } from './seed-data';
import { resolveActiveAiConfig } from './ai-settings';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResultPayload {
  reply: string;
  lang: 'ar' | 'en';
  recommendedPhones: PublicPhone[];
  suggestHandoff?: boolean;
  needsOrderVerification?: boolean;
  engine: 'gemini' | 'openai' | 'grounded-local';
}

export function detectLang(text: string): 'ar' | 'en' {
  const ar = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  return en > ar ? 'en' : 'ar';
}

/** استخراج الميزانية والاستخدام من سجل المحادثة */
function extractSalesIntent(messages: ChatTurn[]) {
  const combined = messages.filter((m) => m.role === 'user').map((m) => m.content).join(' \n ');
  const last = messages[messages.length - 1]?.content || '';
  const norm = combined
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه');

  let budgetMax: number | null = null;
  const budgetMatch = norm.match(/(?:ميزانيت[ي]?|حدود|اقل من|تحت|حتي|under|budget|max|below|around|up to|ب)\s*(\d{3,5})(?!\d|\s*(?:gb|mp|mah|hz|w|وات|جيجا|ميغا|ميجا))/i)
    || last.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/\b([1-9]\d{2,4})\b(?!\s*(?:gb|mp|mah|hz|w|وات))/i);
  if (budgetMatch) {
    const val = Number(budgetMatch[1]);
    if (val >= 500 && val <= 20000) budgetMax = val;
  }

  let useCase: string | null = null;
  if (/(العاب|ألعاب|ببجي|جيمنج|gaming|game|pubg|fps|اداء)/.test(norm)) useCase = 'gaming';
  else if (/(تصوير|كاميرا|فيديو|camera|photo|video|portrait|zoom)/.test(norm)) useCase = 'camera';
  else if (/(بطاريه|شحن|بطارية|battery|long lasting|charge)/.test(norm)) useCase = 'battery';
  else if (/(عمل|شغل|يومي|دراسه|business|daily|work|office)/.test(norm)) useCase = 'daily';
  else if (/(اقتصادي|رخيص|توفير|budget|cheap|value)/.test(norm)) useCase = 'budget';
  else if (/(رائد|فخم|افضل|اقوي|flagship|best|pro|ultra)/.test(norm)) useCase = 'flagship';

  const brands = ['apple', 'iphone', 'ايفون', 'آيفون', 'samsung', 'سامسونج', 'galaxy', 'xiaomi', 'شاومي', 'redmi', 'poco', 'honor', 'هونر', 'google', 'pixel', 'بيكسل', 'oneplus', 'ون بلس'];
  let brandSlug: string | null = null;
  for (const b of brands) {
    if (norm.includes(b)) {
      if (['apple', 'iphone', 'ايفون', 'آيفون'].includes(b)) brandSlug = 'apple';
      else if (['samsung', 'سامسونج', 'galaxy'].includes(b)) brandSlug = 'samsung';
      else if (['xiaomi', 'شاومي', 'redmi', 'poco'].includes(b)) brandSlug = 'xiaomi';
      else if (['honor', 'هونر'].includes(b)) brandSlug = 'honor';
      else if (['google', 'pixel', 'بيكسل'].includes(b)) brandSlug = 'google';
      else if (['oneplus', 'ون بلس'].includes(b)) brandSlug = 'oneplus';
      break;
    }
  }

  return { budgetMax, useCase, brandSlug, lastNorm: last.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه') };
}

/** البحث المقيد بالمخزون الفعلي فقط (لا يرشح أبداً جهازاً مخزونه 0) */
export function selectTop3GroundedPhones(params: {
  budgetMax?: number | null;
  useCase?: string | null;
  brandSlug?: string | null;
}): Array<{ phone: PublicPhone; bestVariant: PublicPhone['variants'][number]; score: number; reasonAr: string; reasonEn: string }> {
  const catalog = getPublicPhones();
  const candidates = catalog
    .map((phone) => {
      const inStockVariants = phone.variants.filter((v) => v.stockQty > 0);
      if (!inStockVariants.length) return null;
      const fitting = params.budgetMax
        ? inStockVariants.filter((v) => v.price <= params.budgetMax!)
        : inStockVariants;
      if (params.budgetMax && !fitting.length) return null;
      if (params.brandSlug && phone.brandSlug !== params.brandSlug) return null;

      const bestVariant = [...fitting].sort((a, b) => a.price - b.price)[0];
      let score = phone.ratingAvg * 10;

      if (params.useCase === 'gaming') {
        score += (phone.ramGb >= 12 ? 25 : 0) + (phone.refreshRateHz >= 120 ? 15 : 0) + (phone.tags.includes('gaming') ? 30 : 0) + phone.chargingWatts * 0.2;
      } else if (params.useCase === 'camera') {
        score += (phone.cameraMainMp >= 100 ? 25 : phone.cameraMainMp >= 48 ? 15 : 0) + (phone.tags.includes('camera') ? 35 : 0);
      } else if (params.useCase === 'battery') {
        score += (phone.batteryMah - 4000) * 0.02 + phone.chargingWatts * 0.25 + (phone.tags.includes('battery') ? 25 : 0);
      } else if (params.useCase === 'budget') {
        score += Math.max(0, 40 - bestVariant.price / 100);
      } else if (params.useCase === 'flagship') {
        score += (phone.tags.includes('flagship') ? 35 : 0) + phone.ramGb;
      } else {
        score += (phone.isFeatured ? 12 : 0) + (phone.tags.includes('value') ? 10 : 0);
      }

      const reasonAr = params.useCase === 'gaming'
        ? `معالج ${phone.chipset} مع ذاكرة ${bestVariant.ramGb}GB RAM وشاشة ${phone.refreshRateHz}Hz وبطارية ${phone.batteryMah}mAh (شحن ${phone.chargingWatts}W).`
        : params.useCase === 'camera'
          ? `كاميرا رئيسية ${phone.cameraMainMp}MP (${phone.cameraDetailsAr}) بتقييم ${phone.ratingAvg}★.`
          : params.useCase === 'battery'
            ? `بطارية قوية ${phone.batteryMah}mAh مع شحن سريع ${phone.chargingWatts}W وضمان ${phone.warrantyMonths} شهراً.`
            : `توازن ممتاز: شاشة ${phone.displaySize}" ${phone.displayType}، كاميرا ${phone.cameraMainMp}MP، وبطارية ${phone.batteryMah}mAh بسعر ${bestVariant.price} ${STORE_CURRENCY}.`;

      const reasonEn = params.useCase === 'gaming'
        ? `${phone.chipset}, ${bestVariant.ramGb}GB RAM, ${phone.refreshRateHz}Hz display & ${phone.batteryMah}mAh (${phone.chargingWatts}W).`
        : params.useCase === 'camera'
          ? `${phone.cameraMainMp}MP camera (${phone.cameraDetailsEn}), rated ${phone.ratingAvg}★.`
          : params.useCase === 'battery'
            ? `Huge ${phone.batteryMah}mAh battery with ${phone.chargingWatts}W fast charging & ${phone.warrantyMonths}-month warranty.`
            : `Great value: ${phone.displaySize}" ${phone.displayType}, ${phone.cameraMainMp}MP camera & ${phone.batteryMah}mAh at ${bestVariant.price} ${STORE_CURRENCY}.`;

      return { phone, bestVariant, score, reasonAr, reasonEn };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  return candidates.slice(0, 3);
}

/** المحرك المقيد بالبيانات الحقيقية (يعمل فوراً ويدعم الاتصال بـ Gemini/OpenAI عند توفر المفتاح) */
export async function generateGroundedChatReply(
  messages: ChatTurn[],
  userId?: string | null
): Promise<ChatResultPayload> {
  const lastMsg = messages[messages.length - 1]?.content || '';
  const lang = detectLang(lastMsg);
  const intent = extractSalesIntent(messages);
  const db = readDb();
  const catalog = getPublicPhones();

  // 1) طلب التحويل لموظف بشري
  if (/(موظف|بشري|خدمه العملاء|اكلم|تواصل مع شخص|شكوي|شكوى|human|agent|representative|support|complaint|speak to)/i.test(lastMsg)) {
    return {
      reply: lang === 'en'
        ? 'I can connect you with a human sales specialist right away. Please click **"Transfer to Agent"** below and share your phone number so our team can assist you immediately.'
        : 'بكل سرور! يمكنني تحويلك مباشرةً إلى أحد موظفي المبيعات لدينا. اضغط على زر **«تحويل لموظف الآن»** أدناه واترك رقم هاتفك وسيتواصل معك فريقنا فوراً مع ملخص محادثتنا.',
      lang,
      recommendedPhones: [],
      suggestHandoff: true,
      engine: 'grounded-local',
    };
  }

  // 2) تتبع حالة الطلب — يتحقق دائماً من هوية العميل أولاً!
  const orderCodeMatch = lastMsg.toUpperCase().match(/MOB-\d{6}-[A-Z0-9]{4,6}/);
  const phoneDigitsMatch = lastMsg.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/(?:\+?0?9\d{7,9}|\b\d{4}\b)/);
  if (orderCodeMatch || /(حاله الطلب|تتبع|طلبي|اين طلبي|order status|track.*order|my order)/i.test(lastMsg)) {
    if (orderCodeMatch && (phoneDigitsMatch || userId)) {
      const order = findVerifiedOrder(orderCodeMatch[0], phoneDigitsMatch?.[0] || '', userId);
      if (order) {
        const stAr: Record<string, string> = {
          new: 'جديد (بانتظار التأكيد)',
          confirmed: 'تم تأكيد الطلب',
          processing: 'قيد التجهيز والتغليف',
          shipped: 'تم الشحن وفي الطريق إليك',
          delivered: 'تم التسليم بنجاح',
          cancelled: 'ملغي',
        };
        const reply = lang === 'en'
          ? `✅ Identity verified!\n**Order \`${order.orderNumber}\`**\n- Status: **${order.orderStatus.toUpperCase()}**\n- Items: ${order.items.map((i) => `${i.phoneName} ×${i.qty}`).join(', ')}\n- Total: **${order.totalAmount} ${STORE_CURRENCY}** (${order.paymentStatus})`
          : `✅ تم التحقق من هويتك بنجاح!\n**الطلب \`${order.orderNumber}\`**\n- الحالة الحالية: **${stAr[order.orderStatus] || order.orderStatus}**\n- الأجهزة: ${order.items.map((i) => `${i.phoneName} (${i.variantLabel}) ×${i.qty}`).join('، ')}\n- الإجمالي: **${order.totalAmount} ${STORE_CURRENCY}** • الدفع: ${order.paymentStatus === 'paid' ? 'مدفوع' : 'عند الاستلام'}`;
        return { reply, lang, recommendedPhones: [], engine: 'grounded-local' };
      }
      return {
        reply: lang === 'en'
          ? '⚠️ I could not verify that order with the provided phone digits. Please double-check your order number (e.g. `MOB-261228-A101`) and the last 4 digits of your phone number.'
          : '⚠️ لم نتمكن من التحقق من هذا الطلب بالبيانات المدخلة. يرجى التأكد من رقم الطلب (مثال: `MOB-261228-A101`) وآخر 4 أرقام من رقم الهاتف المسجل في الطلب.',
        lang,
        recommendedPhones: [],
        needsOrderVerification: true,
        engine: 'grounded-local',
      };
    }

    return {
      reply: lang === 'en'
        ? '🔐 For your privacy, please share your **Order Number** (e.g., `MOB-261228-A101`) along with the **last 4 digits of your phone number** so I can verify your identity and check your order status.'
        : '🔐 لحماية خصوصيتك، يرجى إرسال **رقم الطلب** (مثال: `MOB-261228-A101`) مع **آخر 4 أرقام من رقم هاتفك** للتحقق من هويتك وعرض حالة الطلب فوراً.',
      lang,
      recommendedPhones: [],
      needsOrderVerification: true,
      engine: 'grounded-local',
    };
  }

  // 3) أسئلة الضمان والتقسيط
  if (/(ضمان|كفاله|تقسيط|اقساط|warranty|installment|monthly)/i.test(lastMsg)) {
    const plansTxt = db.installmentPlans
      .map((p) => lang === 'en'
        ? `- **${p.nameEn}**: ${p.interestRatePct}% interest (orders from ${p.minOrderAmount} ${STORE_CURRENCY})`
        : `- **${p.nameAr}**: فائدة ${p.interestRatePct}% (للطلبات من ${p.minOrderAmount} ${STORE_CURRENCY})`)
      .join('\n');
    const reply = lang === 'en'
      ? `🛡️ **Warranty & Installments (Official Store Policy):**\n- All phones include **12 to 24 months official warranty** depending on the brand (Apple & Samsung Ultra: 24 months; Xiaomi/Honor/OnePlus: 12–18 months).\n\n💳 **Available Installment Plans:**\n${plansTxt}\n\nTell me your budget & usage if you'd like me to recommend 3 phones!`
      : `🛡️ **الضمان والتقسيط في متجر سمارت فون:**\n- جميع الأجهزة أصلية بضمان رسمي من **12 إلى 24 شهراً** (أجهزة Apple و Galaxy S25 Ultra بضمان 24 شهراً، وXiaomi/Honor/OnePlus من 12 إلى 18 شهراً).\n\n💳 **خطط التقسيط المتوفرة:**\n${plansTxt}\n\nأخبرني بميزانيتك واستخدامك وسأرشّح لك أفضل 3 أجهزة متوفرة الآن!`;
    return { reply, lang, recommendedPhones: [], engine: 'grounded-local' };
  }

  // 3.5) أسئلة أكواد الخصم والاستبدال (Trade-In)
  if (/(كود|كوبون|خصم|تخفيض|coupon|promo|discount)/i.test(lastMsg) && !intent.budgetMax) {
    const activeCp = db.coupons.filter((c) => c.active);
    const cpText = activeCp.length
      ? activeCp.map((c) => `- **\`${c.code}\`**: ${c.labelAr}`).join('\n')
      : 'لا توجد أكواد خصم نشطة حالياً.';
    return {
      reply: lang === 'en'
        ? `🎟️ **Active Promo Codes:**\n${activeCp.map((c) => `- **\`${c.code}\`**: ${c.type === 'percent' ? `${c.value}% off` : `${c.value} ${STORE_CURRENCY} off`} (min ${c.minOrder} ${STORE_CURRENCY})`).join('\n')}\n\nApply any code directly inside your Cart or Checkout!`
        : `🎟️ **أكواد الخصم الفعّالة حالياً:**\n${cpText}\n\nيمكنك إدخال الكود مباشرةً في سلة التسوق أو صفحة إتمام الطلب!`,
      lang,
      recommendedPhones: [],
      engine: 'grounded-local',
    };
  }

  if (/(استبدال|جهازي القديم|هاتفي القديم|تبديل|trade.?in|old phone)/i.test(lastMsg)) {
    return {
      reply: lang === 'en'
        ? '♻️ **Instant Trade-In Available!** Open our **Trade-In Calculator (`/trade-in`)** to get an immediate credit estimate for your old phone and deduct it from your new device.'
        : '♻️ **خدمة استبدال الهاتف القديم متاحة الآن!** يمكنك استخدام حاسبة **«استبدال جهازك»** من القائمة العلوية (`/trade-in`) لحساب قيمة هاتفك القديم فوراً وخصمها من سعر الهاتف الجديد.',
      lang,
      recommendedPhones: [],
      engine: 'grounded-local',
    };
  }

  // 4) إذا توفّر مفتاح Gemini أو OpenAI على الخادم (من البيئة أو لوحة الإعدادات)، نستخدمه مع حقن الكتالوج الفعلي فقط!
  const groundedPicks = selectTop3GroundedPhones(intent);
  const aiCfg = resolveActiveAiConfig();
  const hasRealLlm = aiCfg.hasLiveKey;

  // تدفق المبيعات الذكي: إذا كانت رسالة العميل عامة ولم يذكر ميزانية ولا استخدام، نسأله أولاً
  const isGreetingOrVague = !intent.budgetMax && !intent.useCase && !intent.brandSlug && messages.filter((m) => m.role === 'user').length <= 1;
  if (isGreetingOrVague && !hasRealLlm) {
    return {
      reply: lang === 'en'
        ? 'Welcome to **Smart Phone**! 👋 I can help you pick the exact right smartphone from our live in-stock inventory.\n\nTo recommend the **top 3 phones** for you, tell me:\n1. **Your budget** (e.g., under 2000 or 4500 LYD)\n2. **Main use** (Gaming 🎮, Photography 📸, Long Battery 🔋, or Daily Work 💼)'
        : 'أهلاً بك في **سمارت فون**! 👋 يسعدني مساعدتك في اختيار أفضل هاتف من مخزوننا الفعلي.\n\nلأرشّح لك **أفضل 3 أجهزة** بدقة، أخبرني بـ:\n1. **ميزانيتك التقريبية** (مثلاً: تحت 2000 أو 4500 د.ل)\n2. **استخدامك الأساسي** (ألعاب 🎮، تصوير 📸، بطارية قوية 🔋، أم استخدام يومي وعمل 💼)؟',
      lang,
      recommendedPhones: [],
      engine: 'grounded-local',
    };
  }

  if (hasRealLlm) {
    const llmReply = await callExternalLlmGrounded(messages, catalog, db.installmentPlans, lang);
    if (llmReply) {
      const mentioned = catalog.filter((p) => llmReply.text.toLowerCase().includes(p.name.toLowerCase())).slice(0, 3);
      return {
        reply: llmReply.text,
        lang,
        recommendedPhones: mentioned.length ? mentioned : groundedPicks.map((x) => x.phone),
        engine: llmReply.engine,
      };
    }
  }

  // 5) المحرك المحلي السريع المقيد بالمخزون الفعلي
  if (groundedPicks.length > 0) {
    const header = lang === 'en'
      ? `Here are the **top ${groundedPicks.length} in-stock phones** matching your needs${intent.budgetMax ? ` within **${intent.budgetMax} ${STORE_CURRENCY}**` : ''}:`
      : `بناءً على مخزوننا وأسعارنا الفعلية الآن، إليك **أفضل ${groundedPicks.length} أجهزة** تناسب طلبك${intent.budgetMax ? ` ضمن ميزانية **${intent.budgetMax} ${STORE_CURRENCY}**` : ''}:`;
    const lines = groundedPicks.map((pick, i) => lang === 'en'
      ? `${i + 1}. **${pick.phone.name}** (${pick.bestVariant.storageGb}GB / ${pick.bestVariant.colorNameEn}) — **${pick.bestVariant.price} ${STORE_CURRENCY}** (${pick.bestVariant.stockQty} in stock)\n   *Why:* ${pick.reasonEn}`
      : `${i + 1}. **${pick.phone.name}** (${pick.bestVariant.storageGb}GB — ${pick.bestVariant.colorNameAr}) — **${pick.bestVariant.price} ${STORE_CURRENCY}** *(متوفر ${pick.bestVariant.stockQty} قطع)*\n   **السبب:** ${pick.reasonAr}`
    );
    const footer = lang === 'en'
      ? '\nYou can compare these 3 phones side-by-side or ask about warranty & installments!'
      : '\nيمكنك مقارنة الأجهزة الثلاثة مباشرةً أو سؤالي عن الضمان والتقسيط أو التحويل لموظف!';
    return {
      reply: `${header}\n\n${lines.join('\n\n')}\n${footer}`,
      lang,
      recommendedPhones: groundedPicks.map((x) => x.phone),
      engine: 'grounded-local',
    };
  }

  const lowestInStock = selectTop3GroundedPhones({ budgetMax: null, useCase: 'budget', brandSlug: null });
  return {
    reply: lang === 'en'
      ? `Currently no in-stock phone matches that exact filter. Here are our closest in-stock options starting from **${lowestInStock[0]?.bestVariant.price ?? ''} ${STORE_CURRENCY}**:`
      : `لا يتوفر حالياً جهاز في المخزون يطابق هذا السعر/الشرط بدقة. إليك أقرب 3 أجهزة متوفرة فعلياً تبدأ من **${lowestInStock[0]?.bestVariant.price ?? ''} ${STORE_CURRENCY}**:`,
    lang,
    recommendedPhones: lowestInStock.map((x) => x.phone),
    engine: 'grounded-local',
  };
}

async function callExternalLlmGrounded(
  messages: ChatTurn[],
  catalog: PublicPhone[],
  plans: Array<{ nameAr: string; months: number; interestRatePct: number; minOrderAmount: number }>,
  lang: 'ar' | 'en'
): Promise<{ text: string; engine: 'gemini' | 'openai' } | null> {
  const catalogLines = catalog.map((p) => {
    const vars = p.variants
      .filter((v) => v.stockQty > 0)
      .map((v) => `${v.storageGb}GB/${v.ramGb}GB ${v.colorNameAr}: ${v.price} ${STORE_CURRENCY} (مخزون ${v.stockQty})`)
      .join(' | ');
    if (!vars) return null;
    return `- ${p.name} (${p.brandName}) | معالج: ${p.chipset} | شاشة: ${p.displaySize}" ${p.displayType} ${p.refreshRateHz}Hz | كاميرا: ${p.cameraMainMp}MP | بطارية: ${p.batteryMah}mAh (${p.chargingWatts}W) | ضمان: ${p.warrantyMonths} شهر | النسخ المتوفرة: ${vars}`;
  }).filter(Boolean).join('\n');

  const systemPrompt = `أنت مساعد مبيعات هواتف محترف لمتجر "سمارت فون".
قواعد صارمة لا يجوز مخالفتها أبداً:
1) أجب بنفس لغة العميل (${lang === 'en' ? 'English' : 'العربية'}) بأسلوب ودود ومختصر ومنظم.
2) إذا لم يذكر العميل ميزانيته أو استخدامه، اسأله بلطف عن الميزانية والاستخدام ثم رشّح 3 أجهزة فقط مع ذكر السبب.
3) اعتمد حصراً على الأسعار والمواصفات والمخزون في القائمة أدناه. يُمنع منعاً باتاً اختراع أي مواصفة أو سعر أو جهاز غير موجود أو مخزونه 0.
4) خطط التقسيط المتاحة: ${plans.map((p) => `${p.nameAr} (${p.interestRatePct}% فائدة من ${p.minOrderAmount} ${STORE_CURRENCY})`).join('، ')}.
5) لحالة الطلبات: اطلب دائماً رقم الطلب وآخر 4 أرقام من الهاتف للتحقق قبل إعطاء أي تفاصيل.

الكتالوج المتوفر فعلياً في المخزون الآن:
${catalogLines}`;

  const aiCfg = resolveActiveAiConfig();

  try {
    if (aiCfg.provider === 'gemini' && aiCfg.geminiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiCfg.geminiModel)}:generateContent`;
      const contents = messages.slice(-10).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.slice(0, 1500) }],
      }));
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiCfg.geminiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
        }),
      });
      if (!res.ok) return null;
      const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
      const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
      return text ? { text, engine: 'gemini' } : null;
    }

    if (aiCfg.openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiCfg.openaiKey}` },
        body: JSON.stringify({
          model: aiCfg.openaiModel,
          temperature: 0.4,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })),
          ],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content?.trim() || '';
      return text ? { text, engine: 'openai' } : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** ملخص وتوصيات تنفيذية للإدارة مبنية حصراً على الأرقام المحسوبة بالكود */
export async function generateAdminAiInsights(summary: AnalyticsSummary): Promise<{ report: string; engine: string }> {
  const factsJson = JSON.stringify({
    currency: summary.currency,
    totals: summary.totals,
    byBrand: summary.byBrand,
    topSellers: summary.topSellers,
    leastSellers: summary.leastSellers,
    lowStockCount: summary.lowStockAlerts.length,
    lowStockItems: summary.lowStockAlerts.slice(0, 8),
    monthly: summary.monthly,
  });

  const system = `أنت مستشار مالي وتجاري خبير في متاجر الهواتف النقالة.
قاعدة صارمة: جميع الأرقام التالية محسوبة بدقة برمجياً. يُمنع تغيير أو اختراع أي رقم.
قدّم تقريراً عربياً مختصراً ومنظماً بصيغة Markdown يشمل:
1) ملخص تنفيذي في 3 نقاط بالأرقام الدقيقة (المبيعات، صافي الربح، هامش الربح).
2) أهم 3 فرص لزيادة الأرباح بناءً على الأكثر والأقل مبيعاً.
3) خطة عاجلة لإعادة تزويد المخزون المنخفض وتصريف الأجهزة الراكدة.`;

  const aiCfg = resolveActiveAiConfig();
  if (aiCfg.geminiKey) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiCfg.geminiModel)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiCfg.geminiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: factsJson }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 1500 },
        }),
      });
      if (res.ok) {
        const data = await res.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
        const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
        if (text) return { report: text, engine: `gemini (${aiCfg.geminiModel})` };
      }
    } catch { /* fallback below */ }
  } else if (aiCfg.openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiCfg.openaiKey}` },
        body: JSON.stringify({
          model: aiCfg.openaiModel,
          temperature: 0.3,
          messages: [{ role: 'system', content: system }, { role: 'user', content: factsJson }],
        }),
      });
      if (res.ok) {
        const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
        const text = data.choices?.[0]?.message?.content?.trim() || '';
        if (text) return { report: text, engine: `openai (${aiCfg.openaiModel})` };
      }
    } catch { /* fallback below */ }
  }

  // تحليل حتمي ذكي دقيق يعمل دائماً بدون مفتاح خارجي
  const t = summary.totals;
  const top1 = summary.topSellers[0];
  const low1 = summary.leastSellers[0];
  const topBrand = summary.byBrand[0];
  const outItems = summary.lowStockAlerts.filter((a) => a.stockQty === 0);
  const lowItems = summary.lowStockAlerts.filter((a) => a.stockQty > 0);

  const lines = [
    `### 📌 الملخص التنفيذي (أرقام محسوبة برمجياً)`,
    `- **إجمالي المبيعات:** ${t.revenue.toLocaleString()} ${summary.currency} عبر **${t.ordersCount}** طلباً نشطاً (${t.unitsSold} جهازاً)، بمتوسط طلب **${t.averageOrderValue.toLocaleString()} ${summary.currency}**.`,
    `- **صافي الربح الإجمالي:** **${t.grossProfit.toLocaleString()} ${summary.currency}** بهامش ربح **${t.profitMarginPct}%** (أرباح هذا الشهر: ${t.monthProfit.toLocaleString()} ${summary.currency} من ${t.monthOrders} طلبات).`,
    `- **قيمة المخزون الحالية:** ${t.inventoryRetailValue.toLocaleString()} ${summary.currency} بسعر البيع (التكلفة: ${t.inventoryCostValue.toLocaleString()} ${summary.currency}).`,
    ``,
    `### 🎯 توصيات عملية مرتبة حسب الأولوية`,
    outItems.length
      ? `1. **إعادة تزويد فورية لأجهزة نفدت تماماً (${outItems.length}):** مثل **${outItems.map((i) => `${i.phoneName} (${i.variantLabel})`).slice(0, 3).join('، ')}** لتفادي فقدان مبيعات فورية.`
      : `1. **حالة توفر ممتازة:** لا توجد نسخ نافدة بالكامل حالياً في الكتالوج.`,
    lowItems.length
      ? `2. **تنبيه نقص مخزون (${lowItems.length} نسخ):** أبرزها **${lowItems.slice(0, 3).map((i) => `${i.phoneName} [${i.stockQty}]`).join('، ')}** — يُنصح بإصدار أمر شراء خلال 48 ساعة.`
      : `2. **المخزون متوازن:** جميع النسخ فوق الحد الأدنى للتنبيه.`,
    top1
      ? `3. **تعزيز الجهاز الأكثر ربحية:** **${top1.name}** حقق إيراداً قدره **${top1.revenue.toLocaleString()} ${summary.currency}** (ربح ${top1.profit.toLocaleString()} ${summary.currency}) — ضعه في واجهة الحملات مع خيار تقسيط 6 أشهر.`
      : `3. **تحفيز المبيعات الأولى:** فعّل عروض التقسيط بدون فوائد في الصفحة الرئيسية.`,
    low1
      ? `4. **تحريك الأجهزة الأقل مبيعاً:** **${low1.name}** حقق ${low1.units} مبيعة فقط (المخزون: ${low1.stockQty}) — يُنصح بباقة عرض مع شاحن/حماية مجانية أو ترويجه عبر مساعد المبيعات.`
      : ``,
    topBrand && topBrand.revenue > 0
      ? `5. **تركيز الماركة الأقوى (${topBrand.brand}):** تمثل **${Math.round((topBrand.revenue / Math.max(1, t.revenue)) * 100)}%** من الإيرادات (${topBrand.revenue.toLocaleString()} ${summary.currency}) — وسّع توفر السعات 256GB و512GB منها.`
      : ``,
  ].filter(Boolean);

  return { report: lines.join('\n'), engine: 'deterministic-ai' };
}
