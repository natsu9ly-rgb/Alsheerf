import { NextResponse } from 'next/server';
import { getSessionUser, hasRole } from '@/lib/auth';
import { resolveActiveAiConfig, writeServerAiSettings } from '@/lib/ai-settings';
import { deleteCoupon, markStockAlertNotified, readDb, saveCoupon, toggleCoupon, updateStoreSettings } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ ok: false, error: 'غير مصرّح' }, { status: 403 });
  }
  const db = readDb();
  const ai = resolveActiveAiConfig().publicSummary;
  return NextResponse.json({
    ok: true,
    role: user!.role,
    ai: user!.role === 'admin' ? ai : null,
    settings: db.settings,
    coupons: db.coupons,
    stockAlerts: db.stockAlerts,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ ok: false, error: 'غير مصرّح' }, { status: 403 });
  }
  try {
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'toggle_stock_alert') {
      const alert = markStockAlertNotified(String(body.id || ''));
      return NextResponse.json({ ok: true, alert });
    }

    // باقي الإعدادات للمدير (admin) فقط
    if (!hasRole(user, ['admin'])) {
      return NextResponse.json({ ok: false, error: 'تعديل الإعدادات والكوبونات ومفاتيح AI للمدير فقط' }, { status: 403 });
    }

    if (action === 'save_ai') {
      const provider = body.provider === 'openai' ? 'openai' : 'gemini';
      const patch: Parameters<typeof writeServerAiSettings>[0] = { provider };
      if (typeof body.geminiModel === 'string' && /^[a-zA-Z0-9._-]{3,64}$/.test(body.geminiModel.trim())) {
        patch.geminiModel = body.geminiModel.trim();
      }
      if (typeof body.openaiModel === 'string' && /^[a-zA-Z0-9._-]{3,64}$/.test(body.openaiModel.trim())) {
        patch.openaiModel = body.openaiModel.trim();
      }
      if (typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()) {
        patch.geminiApiKey = body.geminiApiKey.trim();
      }
      if (typeof body.openaiApiKey === 'string' && body.openaiApiKey.trim()) {
        patch.openaiApiKey = body.openaiApiKey.trim();
      }
      writeServerAiSettings(patch);
      return NextResponse.json({ ok: true, ai: resolveActiveAiConfig().publicSummary });
    }

    if (action === 'clear_ai_keys') {
      writeServerAiSettings({ geminiApiKey: '', openaiApiKey: '' });
      return NextResponse.json({ ok: true, ai: resolveActiveAiConfig().publicSummary });
    }

    if (action === 'test_ai') {
      const cfg = resolveActiveAiConfig();
      const provider = body.provider === 'openai' ? 'openai' : cfg.provider;
      const t0 = Date.now();
      if (provider === 'gemini') {
        const key = String(body.geminiApiKey || '').trim() || cfg.geminiKey;
        const model = String(body.geminiModel || '').trim() || cfg.geminiModel;
        if (!key) return NextResponse.json({ ok: false, error: 'أدخل مفتاح Google Gemini أولاً' });
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'أجب بكلمة واحدة فقط: متصل' }] }],
          }),
        });
        const data = await res.json().catch(() => ({})) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } };
        const ms = Date.now() - t0;
        if (!res.ok) return NextResponse.json({ ok: false, error: data.error?.message || `HTTP ${res.status}`, ms });
        const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'متصل';
        return NextResponse.json({ ok: true, provider: 'gemini', model, reply: reply.slice(0, 80), ms });
      } else {
        const key = String(body.openaiApiKey || '').trim() || cfg.openaiKey;
        const model = String(body.openaiModel || '').trim() || cfg.openaiModel;
        if (!key) return NextResponse.json({ ok: false, error: 'أدخل مفتاح OpenAI أولاً' });
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with one word: Connected' }] }),
        });
        const data = await res.json().catch(() => ({})) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
        const ms = Date.now() - t0;
        if (!res.ok) return NextResponse.json({ ok: false, error: data.error?.message || `HTTP ${res.status}`, ms });
        return NextResponse.json({ ok: true, provider: 'openai', model, reply: (data.choices?.[0]?.message?.content || 'Connected').slice(0, 80), ms });
      }
    }

    if (action === 'save_store') {
      const s = updateStoreSettings({
        whatsappPhone: String(body.whatsappPhone || '218910000000').replace(/[^\d]/g, ''),
        freeShippingMin: Math.max(0, Number(body.freeShippingMin ?? 1500)),
        shippingFee: Math.max(0, Number(body.shippingFee ?? 25)),
      });
      return NextResponse.json({ ok: true, settings: s });
    }

    if (action === 'save_coupon') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return NextResponse.json({ ok: false, error: 'كود غير صالح (3-20 حرفاً إنجليزياً)' }, { status: 422 });
      const cp = saveCoupon({
        code,
        type: body.type === 'fixed' ? 'fixed' : 'percent',
        value: Math.max(1, Number(body.value || 10)),
        minOrder: Math.max(0, Number(body.minOrder || 0)),
        maxDiscount: Math.max(0, Number(body.maxDiscount || 0)),
        labelAr: String(body.labelAr || `خصم خاص بكود ${code}`).trim(),
        active: true,
      });
      return NextResponse.json({ ok: true, coupon: cp });
    }

    if (action === 'toggle_coupon') {
      return NextResponse.json({ ok: true, coupon: toggleCoupon(String(body.code || '')) });
    }

    if (action === 'delete_coupon') {
      deleteCoupon(String(body.code || ''));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'unknown_action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'فشلت العملية' }, { status: 400 });
  }
}
