import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import { verifyAdminToken, getCatalog, getLeads, getPortfolio, getB2BItems, getBundles } from '@/lib/db';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

export async function POST() {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const catalog = await getCatalog();
    const leads = await getLeads();
    const portfolio = await getPortfolio();
    const b2bItems = await getB2BItems();
    const bundles = await getBundles();

    // 1. Sync Categories
    for (const cat of catalog.categories) {
      await supabase.from('categories').upsert({
        id: cat.id,
        name_ru: cat.name.ru,
        name_ro: cat.name.ro,
        name_en: cat.name.en,
        order_index: cat.order || 0
      });
    }

    // 2. Sync Catalog Items
    for (const item of catalog.items) {
      await supabase.from('catalog_items').upsert({
        id: item.id,
        category_id: item.categoryId,
        title_ru: item.title.ru,
        title_ro: item.title.ro,
        title_en: item.title.en,
        description_ru: item.description.ru,
        description_ro: item.description.ro,
        description_en: item.description.en,
        price: item.price,
        currency: item.currency || 'EUR',
        price_from: Boolean(item.priceFrom),
        image: item.image,
        badge: item.badge || '',
        features: item.features || [],
        order_index: item.order || 0,
        active: item.active !== false
      });
    }

    // 3. Sync Leads
    for (const lead of leads) {
      await supabase.from('leads').upsert({
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        service: lead.service,
        message: lead.message,
        status: lead.status,
        notes: lead.notes || ''
      });
    }

    // 4. Sync Portfolio Items (Base64 & URLs)
    for (const p of portfolio) {
      await supabase.from('portfolio_items').upsert({
        id: p.id,
        title_ru: p.title.ru,
        title_ro: p.title.ro,
        title_en: p.title.en,
        category_ru: p.category.ru,
        category_ro: p.category.ro,
        category_en: p.category.en,
        image: p.image,
        order_index: p.order || 0,
        active: p.active !== false,
      });
    }

    // 5. Sync B2B Items
    for (const b of b2bItems) {
      await supabase.from('b2b_items').upsert({
        id: b.id,
        title_ru: b.title.ru,
        title_ro: b.title.ro,
        title_en: b.title.en,
        subtitle_ru: b.subtitle.ru,
        subtitle_ro: b.subtitle.ro,
        subtitle_en: b.subtitle.en,
        description_ru: b.description.ru,
        description_ro: b.description.ro,
        description_en: b.description.en,
        features: b.features || [],
        price: b.price || null,
        currency: b.currency || 'EUR',
        price_from: Boolean(b.priceFrom),
        image: b.image || null,
        order_index: b.order || 0,
        active: b.active !== false,
      });
    }

    // 6. Sync Bundles (Combo Discounts)
    for (const b of bundles) {
      await supabase.from('bundles').upsert({
        id: b.id,
        title_ru: b.title.ru,
        title_ro: b.title.ro,
        title_en: b.title.en,
        description_ru: b.description.ru,
        description_ro: b.description.ro,
        description_en: b.description.en,
        item_ids: b.itemIds || [],
        discount_percent: b.discountPercent || 10,
        badge: b.badge || '',
        order_index: b.order || 0,
        active: b.active !== false,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Все категории, услуги, бандлы и заявки успешно синхронизированы с Supabase!'
    });
  } catch (err: any) {
    console.error('Supabase sync error:', err);
    return NextResponse.json(
      { error: 'Ошибка синхронизации: ' + (err.message || 'Проверьте, созданы ли таблицы в Supabase') },
      { status: 500 }
    );
  }
}
