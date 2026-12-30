import { generateGroundedChatReply, type ChatTurn } from '@/lib/ai-engine';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * بث تدريجي سريع (SSE Stream) لمساعد المبيعات الذكي بالعربية والإنجليزية
 * يعتمد حصراً على المخزون والأسعار الفعلية من الخادم، ولا يُرسل مفاتيح AI للمتصفح.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { messages?: ChatTurn[] };
    const raw = Array.isArray(body.messages) ? body.messages : [];
    const messages: ChatTurn[] = raw
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 1000) }))
      .filter((m) => m.content.length > 0)
      .slice(-12);

    if (!messages.length) {
      return new Response(JSON.stringify({ ok: false, error: 'أدخل رسالتك' }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const user = await getSessionUser();
    const result = await generateGroundedChatReply(messages, user?.id || null);

    const encoder = new TextEncoder();
    const words = result.reply.split(/(\s+)/);

    const stream = new ReadableStream({
      async start(controller) {
        // إرسال البيانات المرجعية أولاً
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: 'meta',
              lang: result.lang,
              engine: result.engine,
              suggestHandoff: Boolean(result.suggestHandoff),
              needsOrderVerification: Boolean(result.needsOrderVerification),
            })}\n\n`
          )
        );

        // بث النص تدريجياً بسرعة سلسة جداً
        const chunkSize = 3;
        for (let i = 0; i < words.length; i += chunkSize) {
          const piece = words.slice(i, i + chunkSize).join('');
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'token', text: piece })}\n\n`));
          await new Promise((r) => setTimeout(r, 18));
        }

        // إرسال بطاقات الأجهزة المرشحة (من المخزون الفعلي فقط)
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: 'done',
              recommendedPhones: result.recommendedPhones,
            })}\n\n`
          )
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'تعذر معالجة المحادثة' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
