import { NextResponse } from 'next/server';
import { getSessionUser, hasRole } from '@/lib/auth';
import { readDb } from '@/lib/store';
import { computeAnalytics } from '@/lib/analytics';
import { generateAdminAiInsights } from '@/lib/ai-engine';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin'])) {
    return NextResponse.json({ ok: false, error: 'التحليل المالي والتوصيات مخصصة للمدير فقط' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { days?: number };
  const days = [0, 1, 7, 30, 90].includes(Number(body.days)) ? Number(body.days) : 0;

  const db = readDb();
  const summary = computeAnalytics(db, days);
  const ai = await generateAdminAiInsights(summary);

  return NextResponse.json({
    ok: true,
    engine: ai.engine,
    report: ai.report,
    computedAt: summary.generatedAt,
  });
}
