'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, X, Send, Sparkles, Headphones, Trash2, ShoppingCart, Scale } from 'lucide-react';
import type { PublicPhone } from '@/lib/types';
import { useStore } from './StoreContext';
import { trackEvent } from '@/lib/tracker';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  phones?: PublicPhone[];
  suggestHandoff?: boolean;
  engine?: string;
}

export function ChatWidget() {
  const {
    chatOpen,
    setChatOpen,
    chatSeedPrompt,
    clearChatSeedPrompt,
    addToCart,
    toggleCompare,
    formatMoney,
    showToast,
  } = useStore();

  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'مرحباً بك في **سمارت فون** 👋\nأنا مساعد المبيعات الفوري (أجيب بالعربية والإنجليزية بناءً على المخزون والأسعار الفعلية فقط).\nأخبرني بميزانيتك واستخدامك (ألعاب / تصوير / بطارية) لأرشّح لك **أفضل 3 أجهزة** مع السبب!',
    },
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showHandoffForm, setShowHandoffForm] = useState(false);
  const [handoffName, setHandoffName] = useState('');
  const [handoffPhone, setHandoffPhone] = useState('');
  const [handoffReason, setHandoffReason] = useState('');
  const [handoffSent, setHandoffSent] = useState(false);

  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, chatOpen, showHandoffForm]);

  const sendMessage = async (textToSend: string) => {
    const text = textToSend.trim();
    if (!text || streaming) return;
    trackEvent('chat_message', { topic: text.slice(0, 60) });

    const userMsg: UiMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    const botId = `b-${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { id: botId, role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok || !res.body) throw new Error('تعذر الاتصال بالمساعد');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          const line = ev.trim();
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.slice(5).trim()) as {
            type: string;
            text?: string;
            engine?: string;
            suggestHandoff?: boolean;
            recommendedPhones?: PublicPhone[];
          };

          if (payload.type === 'meta') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? { ...m, engine: payload.engine, suggestHandoff: payload.suggestHandoff }
                  : m
              )
            );
          } else if (payload.type === 'token' && payload.text) {
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, content: m.content + payload.text } : m))
            );
          } else if (payload.type === 'done' && payload.recommendedPhones) {
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, phones: payload.recommendedPhones } : m))
            );
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId ? { ...m, content: '⚠️ عذراً، حدث خلل مؤقت بالاتصال. حاول مرة أخرى.' } : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  useEffect(() => {
    if (chatOpen && chatSeedPrompt) {
      const p = chatSeedPrompt;
      clearChatSeedPrompt();
      sendMessage(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatOpen, chatSeedPrompt]);

  const submitHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    const summary = messages
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'العميل' : 'البوت'}: ${m.content.slice(0, 140)}`)
      .join(' | ');
    try {
      const res = await fetch('/api/handoffs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: `sess-${Date.now()}`,
          customerName: handoffName || 'عميل عبر الشات',
          customerPhone: handoffPhone,
          reason: handoffReason || 'طلب التحدث مع موظف مبيعات',
          aiSummary: summary,
        }),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setHandoffSent(true);
      setShowHandoffForm(false);
      showToast('✅ تم تحويل المحادثة لموظف المبيعات وسيتواصل معك فوراً');
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          content: `✅ تم فتح تذكرة تحويل رقم **${d.handoff.id}** وتبليغ موظف المبيعات فوراً على لوحة الإدارة. سيتواصل معك على الرقم **${handoffPhone}** قريباً.`,
        },
      ]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تأكد من رقم الهاتف');
    }
  };

  const renderRichText = (text: string) => {
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-xs" dir="ltr">$1</code>')
      .replace(/\n/g, '<br/>');
    return { __html: escaped };
  };

  return (
    <div className="no-print">
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="hidden lg:flex fixed bottom-5 left-5 z-40 px-4 py-3 rounded-full bg-gradient-to-l from-indigo-600 to-cyan-500 text-white font-extrabold text-sm shadow-2xl shadow-indigo-600/40 items-center gap-2 hover:scale-105 active:scale-95 transition border border-white/20"
        >
          <Bot className="w-5 h-5" />
          <span>مساعد المبيعات AI</span>
        </button>
      )}

      {chatOpen && (
        <section
          aria-label="مساعد المبيعات الذكي"
          className="fixed inset-0 sm:inset-auto sm:bottom-4 sm:left-4 z-50 w-full sm:w-[min(430px,calc(100vw-2rem))] h-[var(--vvh,100dvh)] sm:h-[min(640px,calc(100vh-5rem))] bg-white dark:bg-slate-900 border-0 sm:border border-slate-200 dark:border-slate-800 rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-sheet-up overscroll-contain"
        >
          <header className="px-4 py-3 bg-gradient-to-l from-slate-950 to-blue-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 grid place-items-center">
                <Sparkles className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <strong className="block text-sm">مساعد مبيعات سمارت فون AI</strong>
                <span className="text-[11px] text-blue-200 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  عربي / English • مخزون وأسعار فعلية
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowHandoffForm((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold flex items-center gap-1"
                title="تحويل لموظف بشري"
              >
                <Headphones className="w-3.5 h-3.5" />
                موظف
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessages([messages[0]]);
                  setShowHandoffForm(false);
                  setHandoffSent(false);
                }}
                className="p-1.5 rounded-lg hover:bg-white/15"
                title="محادثة جديدة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15"
                aria-label="إغلاق المحادثة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          <div ref={logRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-slate-950/60">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-bl-sm'
                  }`}
                >
                  {m.content ? (
                    <div dangerouslySetInnerHTML={renderRichText(m.content)} />
                  ) : (
                    <span className="inline-flex gap-1 py-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" />
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:120ms]" />
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:240ms]" />
                    </span>
                  )}

                  {m.phones && m.phones.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                      {m.phones.map((ph) => {
                        const v = ph.variants.find((x) => x.stockQty > 0) || ph.variants[0];
                        return (
                          <div
                            key={ph.id}
                            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <Link href={`/phones/${ph.slug}`} onClick={() => setChatOpen(false)} className="min-w-0 flex-1">
                              <strong className="block text-xs hover:text-blue-600 truncate">{ph.name}</strong>
                              <span className="text-[11px] text-slate-500 block">
                                {v.storageGb}GB • {ph.cameraMainMp}MP • {ph.batteryMah}mAh
                              </span>
                              <strong className="text-xs text-blue-600 dark:text-blue-400">
                                {formatMoney(v.price)}
                              </strong>
                            </Link>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleCompare(ph.slug, ph.name)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                                title="قارن"
                              >
                                <Scale className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => addToCart(ph, v, 1)}
                                className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1"
                              >
                                <ShoppingCart className="w-3 h-3" />
                                أضف
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {m.suggestHandoff && !handoffSent && (
                    <button
                      type="button"
                      onClick={() => setShowHandoffForm(true)}
                      className="mt-2.5 w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                    >
                      🎧 تحويل لموظف الآن
                    </button>
                  )}
                </div>
              </div>
            ))}

            {showHandoffForm && (
              <form
                onSubmit={submitHandoff}
                className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2 text-xs"
              >
                <strong className="block text-amber-900 dark:text-amber-200">🎧 تحويل المحادثة لموظف مبيعات</strong>
                <input
                  value={handoffName}
                  onChange={(e) => setHandoffName(e.target.value)}
                  placeholder="الاسم"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  required
                />
                <input
                  value={handoffPhone}
                  onChange={(e) => setHandoffPhone(e.target.value)}
                  placeholder="رقم الهاتف (09XXXXXXXX)"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  required
                />
                <input
                  value={handoffReason}
                  onChange={(e) => setHandoffReason(e.target.value)}
                  placeholder="سبب التحويل أو استفسارك باختصار"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-slate-900 text-white font-bold">
                    تأكيد التحويل
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHandoffForm(false)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar bg-white dark:bg-slate-900">
            {[
              'أفضل 3 أجهزة ألعاب تحت 2500',
              'أفضل 3 أجهزة تصوير تحت 5000',
              'أقوى بطارية تحت 2000',
              'عندكم كود خصم؟',
              'ما هي شروط الضمان والتقسيط؟',
              'عندي جهاز قديم للاستبدال',
              'Recommend 3 flagship phones',
            ].map((s) => (
              <button
                key={s}
                type="button"
                disabled={streaming}
                onClick={() => sendMessage(s)}
                className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-[11px] font-semibold whitespace-nowrap border border-slate-200 dark:border-slate-700"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex gap-2 bg-white dark:bg-slate-900"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب ميزانيتك واستخدامك… أو اسأل بالإنجليزية"
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-blue-500"
              maxLength={1000}
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
