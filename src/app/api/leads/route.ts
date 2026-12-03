import { NextRequest, NextResponse } from 'next/server';
import { addLead } from '@/lib/db';
import { sendAdminPushNotification } from '@/lib/webPush';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, phone, email, message, service } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Имя и номер телефона обязательны' },
        { status: 400 }
      );
    }

    const lead = await addLead({
      name,
      phone,
      email: email || '',
      message: message || '',
      service: service || ''
    });

    // Await Web Push notification so Vercel Serverless doesn't kill it before delivery
    try {
      await Promise.race([
        sendAdminPushNotification({
          title: `Новая заявка: ${name}`,
          body: `${phone} — ${service || 'Обращение с сайта'}`,
          url: '/logadmin',
        }),
        new Promise((resolve) => setTimeout(resolve, 4500)),
      ]);
    } catch (err) {
      console.error('Push notify error:', err);
    }

    return NextResponse.json({ success: true, lead }, { status: 201 });
  } catch (error) {
    console.error('Error adding lead:', error);
    return NextResponse.json(
      { error: 'Ошибка сервера при создании заявки' },
      { status: 500 }
    );
  }
}
