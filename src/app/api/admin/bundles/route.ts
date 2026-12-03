import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  verifyAdminToken,
  getBundles,
  addBundle,
  updateBundle,
  deleteBundle,
} from '@/lib/db';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

export async function GET() {
  try {
    const items = await getBundles();
    return NextResponse.json({ items, bundles: items });
  } catch (error) {
    console.error('Bundles GET error:', error);
    return NextResponse.json({ error: 'Ошибка загрузки бандлов' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body?.title?.ru || !Array.isArray(body?.itemIds) || body.itemIds.length < 2) {
      return NextResponse.json(
        { error: 'Укажите название и выберите минимум 2 услуги для бандла' },
        { status: 400 }
      );
    }

    const item = await addBundle({
      title: {
        ru: body.title.ru,
        ro: body.title.ro || body.title.ru,
        en: body.title.en || body.title.ru,
      },
      description: {
        ru: body.description?.ru || '',
        ro: body.description?.ro || body.description?.ru || '',
        en: body.description?.en || body.description?.ru || '',
      },
      itemIds: body.itemIds,
      discountPercent: Number(body.discountPercent) || 10,
      cost: body.cost !== undefined ? String(body.cost) : '',
      badge: body.badge || `-${Number(body.discountPercent) || 10}%`,
      order: Number(body.order) || 1,
      active: body.active !== false,
    });

    return NextResponse.json({ success: true, item, bundle: item }, { status: 201 });
  } catch (error) {
    console.error('Bundles POST error:', error);
    return NextResponse.json({ error: 'Ошибка создания бандла' }, { status: 500 });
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
      return NextResponse.json({ error: 'id и updates обязательны' }, { status: 400 });
    }

    const updated = await updateBundle(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Бандл не найден' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item: updated, bundle: updated });
  } catch (error) {
    console.error('Bundles PUT error:', error);
    return NextResponse.json({ error: 'Ошибка обновления бандла' }, { status: 500 });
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
      return NextResponse.json({ error: 'id обязателен' }, { status: 400 });
    }

    await deleteBundle(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Bundles DELETE error:', error);
    return NextResponse.json({ error: 'Ошибка удаления бандла' }, { status: 500 });
  }
}
