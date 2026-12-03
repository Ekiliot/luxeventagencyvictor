import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/db';
import {
  checkPushSupabaseReady,
  getOrCreateVapidKeys,
  getPushSubscriptions,
  savePushSubscription,
  removePushSubscription,
  sendAdminPushNotification,
  parseDeviceLabel,
} from '@/lib/webPush';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

export async function GET(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const endpointParam = new URL(request.url).searchParams.get('endpoint') || '';
    const [dbCheck, vapid, subs] = await Promise.all([
      checkPushSupabaseReady(),
      getOrCreateVapidKeys(),
      getPushSubscriptions(),
    ]);
    const deviceRegisteredInDb = endpointParam
      ? subs.some((s) => s.endpoint === endpointParam)
      : false;

    return NextResponse.json({
      publicKey: vapid.publicKey,
      subscriptionsCount: subs.length,
      deviceRegisteredInDb,
      devices: subs.map((s) => ({
        id: s.id,
        endpoint: s.endpoint,
        label: parseDeviceLabel(s.userAgent),
        createdAt: s.createdAt,
        isCurrent: Boolean(endpointParam && s.endpoint === endpointParam),
      })),
      supabaseReady: dbCheck.ready,
      supabaseError: dbCheck.error || null,
    });
  } catch (error) {
    console.error('Push GET error:', error);
    return NextResponse.json({ error: 'Ошибка чтения настроек Push' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, subscription } = body;

    if (action === 'test') {
      const stats = await sendAdminPushNotification({
        title: 'LUXE ADMIN — Тест уведомлений ✓',
        body: 'Браузерные Push-уведомления успешно работают на этом устройстве!',
        url: '/logadmin',
      });
      return NextResponse.json({ success: true, ...stats });
    }

    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json({ error: 'Некорректная подписка браузера' }, { status: 400 });
    }

    const ua = request.headers.get('user-agent') || '';
    const saved = await savePushSubscription(subscription, ua);
    return NextResponse.json({
      success: true,
      persistedToSupabase: saved.persistedToSupabase,
      dbError: saved.error || null,
    });
  } catch (error) {
    console.error('Push POST error:', error);
    return NextResponse.json({ error: 'Ошибка сохранения подписки' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    let endpoint = url.searchParams.get('endpoint') || '';

    if (!endpoint) {
      try {
        const body = await request.json();
        endpoint = body?.endpoint || '';
      } catch {
        // empty body is fine when endpoint is in query string
      }
    }

    if (endpoint) {
      await removePushSubscription(endpoint);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Push DELETE error:', error);
    return NextResponse.json({ error: 'Ошибка отписки' }, { status: 500 });
  }
}
