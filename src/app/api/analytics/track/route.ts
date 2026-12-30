import { NextResponse } from 'next/server';
import { clearSampleWebEvents, recordWebEvent } from '@/lib/web-analytics';
import { getSessionUser, hasRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ ok: false, error: 'empty' }, { status: 400 });
    }
    const ev = recordWebEvent({
      event: body.event,
      vid: body.vid,
      sid: body.sid,
      path: body.path,
      referrer: body.referrer,
      screenW: Number(body.screenW || 0),
      userAgent: req.headers.get('user-agent') || '',
      meta: body.meta && typeof body.meta === 'object' ? body.meta : {},
    });
    return NextResponse.json({ ok: true, id: ev.id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'server_error';
    return NextResponse.json({ ok: false, error: msg }, { status: msg === 'invalid_event' ? 422 : 400 });
  }
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!hasRole(user, ['admin'])) {
    return NextResponse.json({ ok: false, error: 'مخصص للمدير فقط' }, { status: 403 });
  }
  const removed = clearSampleWebEvents();
  return NextResponse.json({ ok: true, removed });
}
