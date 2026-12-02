import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  verifyAdminToken,
  getB2BItems,
  addB2BItem,
  updateB2BItem,
  deleteB2BItem,
} from '@/lib/db';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

export async function GET() {
  try {
    const items = await getB2BItems();
    return NextResponse.json({ items });
  } catch (error) {
    console.error('B2B GET error:', error);
    return NextResponse.json({ error: 'Ошибка загрузки B2B раздела' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body?.title?.ru || !body?.description?.ru) {
      return NextResponse.json({ error: 'Название и описание обязательны' }, { status: 400 });
    }

    const item = await addB2BItem({
      title: {
        ru: body.title.ru,
        ro: body.title.ro || body.title.ru,
        en: body.title.en || body.title.ru,
      },
      subtitle: {
        ru: body.subtitle?.ru || '',
        ro: body.subtitle?.ro || body.subtitle?.ru || '',
        en: body.subtitle?.en || body.subtitle?.ru || '',
      },
      description: {
        ru: body.description.ru,
        ro: body.description.ro || body.description.ru,
        en: body.description.en || body.description.ru,
      },
      features: Array.isArray(body.features) ? body.features : [],
      price: body.price || '',
      currency: body.currency === 'MDL' ? 'MDL' : 'EUR',
      priceFrom: body.priceFrom !== false,
      image: body.image || '',
      order: Number(body.order) || 0,
      active: body.active !== false,
    });

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    console.error('B2B POST error:', error);
    return NextResponse.json({ error: 'Ошибка добавления B2B публикации' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, updates } = body;

    if (!id || !updates) {
      return NextResponse.json({ error: 'Параметры id и updates обязательны' }, { status: 400 });
    }

    const updated = await updateB2BItem(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Публикация не найдена' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error('B2B PUT error:', error);
    return NextResponse.json({ error: 'Ошибка обновления B2B публикации' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Параметр id обязателен' }, { status: 400 });
    }

    await deleteB2BItem(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('B2B DELETE error:', error);
    return NextResponse.json({ error: 'Ошибка удаления B2B публикации' }, { status: 500 });
  }
}
