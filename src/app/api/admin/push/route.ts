import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/db';
import {
  getOrCreateVapidKeys,
  getPushSubscriptions,
  savePushSubscription,
  removePushSubscription,
  sendAdminPushNotification,
} from '@/lib/webPush';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

export async function GET() {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const [vapid, subs] = await Promise.all([
      getOrCreateVapidKeys(),
      getPushSubscriptions(),
    ]);
    return NextResponse.json({
      publicKey: vapid.publicKey,
      subscriptionsCount: subs.length,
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
    await savePushSubscription(subscription, ua);
    return NextResponse.json({ success: true });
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
    const body = await request.json();
    if (body?.endpoint) {
      await removePushSubscription(body.endpoint);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Push DELETE error:', error);
    return NextResponse.json({ error: 'Ошибка отписки' }, { status: 500 });
  }
}
