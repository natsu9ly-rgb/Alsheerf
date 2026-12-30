import { NextResponse } from 'next/server';
import { addPhoneReview, readDb } from '@/lib/store';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const phoneId = url.searchParams.get('phoneId') || '';
  const db = readDb();
  const reviews = phoneId ? db.reviews.filter((r) => r.phoneId === phoneId) : db.reviews;
  return NextResponse.json({ ok: true, reviews });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { phoneId?: string; authorName?: string; rating?: number; comment?: string };
    const author = String(body.authorName || '').trim();
    const comment = String(body.comment || '').trim();
    const rating = Number(body.rating || 5);
    if (!body.phoneId || author.length < 2 || comment.length < 5 || rating < 1 || rating > 5) {
      return NextResponse.json({ ok: false, error: 'أدخل اسمك وتقييماً من 1 إلى 5 وتعليقاً من 5 أحرف على الأقل' }, { status: 422 });
    }
    const res = addPhoneReview({ phoneId: body.phoneId, authorName: author, rating, comment });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'تعذر نشر التقييم' }, { status: 400 });
  }
}
