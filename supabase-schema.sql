-- =========================================================================
-- LUXE EVENT AGENCY — SUPABASE DATABASE SCHEMA
-- Скопируйте этот SQL код в Supabase: SQL Editor -> New Query -> Run
-- Скрипт идемпотентен: его можно безопасно запускать и для новой БД,
-- и для обновления уже существующих таблиц.
-- =========================================================================

-- 1. Таблица заявок с сайта
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null,
  phone text not null,
  email text,
  service text,
  message text,
  status text default 'new', -- 'new', 'in_progress', 'completed', 'cancelled'
  notes text
);

-- 2. Таблица категорий услуг
create table if not exists public.categories (
  id text primary key,
  name_ru text not null,
  name_ro text,
  name_en text,
  order_index int default 0
);

-- 3. Таблица услуг и прайсов (поддерживает и Base64 текст, и URL ссылки)
create table if not exists public.catalog_items (
  id text primary key,
  category_id text references public.categories(id) on delete cascade,
  title_ru text not null,
  title_ro text,
  title_en text,
  description_ru text,
  description_ro text,
  description_en text,
  price text not null,
  currency text not null default 'EUR' check (currency in ('EUR', 'MDL')),
  price_from boolean not null default false, -- true = отображать "от / de la / from" перед ценой
  image text not null, -- Хранит ссылку или Base64 строку (data:image/...;base64,...)
  badge text,
  features jsonb default '[]'::jsonb,
  order_index int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- 4. Таблица аналитики и посещаемости
create table if not exists public.analytics_visits (
  id uuid primary key default gen_random_uuid(),
  timestamp timestamptz default now(),
  path text not null,
  referrer text,
  country text,
  city text,
  device text,
  browser text,
  ip text
);

-- 5. Таблица базы клиентов и досье (CRM / Финансы и Прибыль)
create table if not exists public.clients (
  id text primary key,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  name text not null,
  phone text not null,
  email text,
  event_date text,
  event_type text,
  budget text,
  budget_amount numeric default 0,
  budget_currency text not null default 'EUR' check (budget_currency in ('EUR', 'MDL')),
  expenses_amount numeric default 0,
  status text default 'lead', -- 'lead', 'in_discussion', 'contract', 'paid', 'completed', 'archived'
  tags jsonb default '[]'::jsonb,
  notes text,
  preferences text
);

-- 6. Таблица портфолио (хранит фото в Base64 или URL ссылки)
create table if not exists public.portfolio_items (
  id text primary key,
  title_ru text not null,
  title_ro text,
  title_en text,
  category_ru text not null,
  category_ro text,
  category_en text,
  image text not null, -- Хранит Base64 строку (data:image/...;base64,...) или URL
  order_index int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- 7. Таблица B2B предложений и публикаций для бизнеса
create table if not exists public.b2b_items (
  id text primary key,
  title_ru text not null,
  title_ro text,
  title_en text,
  subtitle_ru text,
  subtitle_ro text,
  subtitle_en text,
  description_ru text not null,
  description_ro text,
  description_en text,
  features jsonb default '[]'::jsonb,
  price text,
  currency text default 'EUR' check (currency in ('EUR', 'MDL')),
  price_from boolean default true,
  image text, -- Необязательное фото (Base64 или URL)
  order_index int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- 8. Таблица выгодных бандлов / комбо-пакетов со скидкой
create table if not exists public.bundles (
  id text primary key,
  title_ru text not null,
  title_ro text,
  title_en text,
  description_ru text,
  description_ro text,
  description_en text,
  item_ids jsonb not null default '[]'::jsonb, -- Массив ID позиций из catalog_items
  discount_percent numeric not null default 10,
  badge text,
  order_index int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- 9. Таблица подписок на браузерные Web Push уведомления (iOS / Android / Windows)
create table if not exists public.push_subscriptions (
  id text primary key,
  endpoint text unique not null,
  keys jsonb not null,
  user_agent text,
  created_at timestamptz default now()
);

-- 10. Системные настройки (VAPID ключи для Web Push и др.)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- 11. Видео-отзывы и посты клиентов (Instagram / TikTok / YouTube)
create table if not exists public.reviews (
  id text primary key,
  post_url text not null,
  platform text default 'instagram',
  author_name text not null,
  author_avatar text,
  cover_image text,
  caption_ru text,
  caption_ro text,
  caption_en text,
  order_index int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- =========================================================================
-- МИГРАЦИЯ ДЛЯ УЖЕ СУЩЕСТВУЮЩИХ ТАБЛИЦ (безопасное добавление новых колонок)
-- =========================================================================
alter table public.catalog_items
  add column if not exists currency text not null default 'EUR';

alter table public.catalog_items
  add column if not exists price_from boolean not null default false;

alter table public.clients
  add column if not exists budget_amount numeric default 0;

alter table public.clients
  add column if not exists budget_currency text not null default 'EUR';

alter table public.clients
  add column if not exists expenses_amount numeric default 0;

-- Автоматическая миграция старых строковых цен (если в price было "от", "MDL" или "лей")
update public.catalog_items
set
  currency = case
    when lower(price) like '%mdl%' or lower(price) like '%лей%' or lower(price) like '%lei%' then 'MDL'
    else coalesce(currency, 'EUR')
  end,
  price_from = case
    when lower(price) like 'от %' or lower(price) like 'de la %' or lower(price) like 'from %' then true
    else coalesce(price_from, false)
  end
where price is not null;

-- Включение Row Level Security (RLS) и доступ для чтения/записи
alter table public.leads enable row level security;
alter table public.categories enable row level security;
alter table public.catalog_items enable row level security;
alter table public.analytics_visits enable row level security;
alter table public.clients enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.b2b_items enable row level security;
alter table public.bundles enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.app_settings enable row level security;

-- Политики доступа (идемпотентное пересоздание)
drop policy if exists "Allow all operations for anon" on public.leads;
drop policy if exists "Allow all operations for anon" on public.categories;
drop policy if exists "Allow all operations for anon" on public.catalog_items;
drop policy if exists "Allow all operations for anon" on public.analytics_visits;
drop policy if exists "Allow all operations for anon" on public.clients;
drop policy if exists "Allow all operations for anon" on public.portfolio_items;
drop policy if exists "Allow all operations for anon" on public.b2b_items;
drop policy if exists "Allow all operations for anon" on public.bundles;
drop policy if exists "Allow all operations for anon" on public.push_subscriptions;
drop policy if exists "Allow all operations for anon" on public.app_settings;

create policy "Allow all operations for anon" on public.leads for all using (true) with check (true);
create policy "Allow all operations for anon" on public.categories for all using (true) with check (true);
create policy "Allow all operations for anon" on public.catalog_items for all using (true) with check (true);
create policy "Allow all operations for anon" on public.analytics_visits for all using (true) with check (true);
create policy "Allow all operations for anon" on public.clients for all using (true) with check (true);
create policy "Allow all operations for anon" on public.portfolio_items for all using (true) with check (true);
create policy "Allow all operations for anon" on public.b2b_items for all using (true) with check (true);
create policy "Allow all operations for anon" on public.bundles for all using (true) with check (true);
create policy "Allow all operations for anon" on public.push_subscriptions for all using (true) with check (true);
create policy "Allow all operations for anon" on public.app_settings for all using (true) with check (true);

-- Первоначальные работы в портфолио
insert into public.portfolio_items (id, title_ru, title_ro, title_en, category_ru, category_ro, category_en, image, order_index, active)
values
  ('corporate', 'Корпоративные Мероприятия', 'Evenimente Corporative', 'Corporate Events', 'Корпоративы', 'Corporate', 'Corporate', 'https://static.tildacdn.com/tild3237-3161-4437-a361-383537333038/Screenshot_-_2025-10.png', 1, true),
  ('candybar', 'Кэнди Бары', 'Candy Bars', 'Candy Bars', 'Candy Bar', 'Candy Bar', 'Candy Bar', 'https://catering-muscat.ru/img/blog/blog_candy_6.jpg', 2, true),
  ('birthdays', 'Дни Рождения', 'Zile de Naștere', 'Birthdays', 'Частные события', 'Privat', 'Private', 'https://optim.tildacdn.com/tild3961-6363-4562-b862-356434613264/-/resize/824x/-/format/webp/DSC07101.jpg.webp', 3, true),
  ('decor', 'Эксклюзивный Декор', 'Decor Exclusivist', 'Exclusive Decor', 'Декор', 'Decor', 'Decor', 'https://img.freepik.com/free-photo/pink-chrysanthemums-hang-threads-from-ceiling-dinner-hall_1304-3325.jpg?semt=ais_related_payload_trends&w=740&q=80', 4, true),
  ('photozones', 'Эффектные Фотозоны', 'Foto-zone Spectaculoase', 'Spectacular Photo Zones', 'Инсталляции', 'Instalații', 'Installations', 'https://solaair.ru/upload/iblock/93b/i0dm3pdols5q3paylyrd4hmulhirxm82.JPG', 5, true)
on conflict (id) do nothing;

-- Первоначальные публикации для раздела B2B
insert into public.b2b_items (id, title_ru, title_ro, title_en, subtitle_ru, subtitle_ro, subtitle_en, description_ru, description_ro, description_en, features, price, currency, price_from, image, order_index, active)
values
  (
    'b2b_corporate',
    'Корпоративные события и презентации брендов',
    'Evenimente corporative și lansări de brand',
    'Corporate Events & Brand Launches',
    'Corporate & PR',
    'Corporate & PR',
    'Corporate & PR',
    'Разрабатываем и реализуем брендированные фотозоны, сценографию, свет и комплексное оформление для конференций, открытий магазинов, юбилеев компаний и клиентских вечеров.',
    'Proiectăm și realizăm fotozone personalizate cu logo, scenografie, lumini și decor complet pentru conferințe, inaugurări, aniversări de companie și seri VIP.',
    'Bespoke branded photozones, stage design, architectural lighting, and turnkey styling for conferences, store openings, company anniversaries, and VIP galas.',
    '[{"ru":"Официальный договор и полный пакет закрывающих документов","ro":"Contract oficial și pachet complet de documente fiscale","en":"Official B2B contract and full invoicing documentation"},{"ru":"Интеграция логотипа, фирменных цветов и 3D-визуализация","ro":"Integrare logo, culori de brand și randare 3D prealabilă","en":"Custom logo integration, brand palette & 3D mockup"},{"ru":"Ночной монтаж и демонтаж без остановки работы локации","ro":"Montare și demontare nocturnă fără întreruperea activității","en":"Overnight installation & teardown with zero downtime"}]'::jsonb,
    '450',
    'EUR',
    true,
    '/events.png',
    1,
    true
  ),
  (
    'b2b_horeca',
    'Сезонное оформление ресторанов, отелей и витрин',
    'Decor sezonier pentru restaurante, hoteluri și vitrine',
    'Seasonal Styling for Restaurants, Hotels & Retail',
    'HoReCa & Retail',
    'HoReCa & Retail',
    'HoReCa & Retail',
    'Создаём вирусные входные группы, новогодний и весенний декор фасадов, террас и залов, которые привлекают гостей и генерируют органический охват в Instagram и TikTok.',
    'Creăm intrări spectaculoase, decor de Crăciun și de primăvară pentru fațade, terase și săli, care atrag oaspeți și generează conținut viral pe Instagram și TikTok.',
    'Statement entrance installations, holiday and seasonal facade & interior styling engineered to attract foot traffic and organic social media reach.',
    '[{"ru":"Износостойкие материалы для улицы и интерьера","ro":"Materiale rezistente la intemperii pentru exterior și interior","en":"Weather-resistant commercial-grade materials"},{"ru":"Обслуживание и обновление композиций в течение сезона","ro":"Întreținere și reîmprospătare pe tot parcursul sezonului","en":"Ongoing maintenance throughout the season"},{"ru":"Абонентское сотрудничество со скидкой до 20%","ro":"Abonament anual cu reducere de până la 20%","en":"Annual retainer packages with up to 20% savings"}]'::jsonb,
    '600',
    'EUR',
    true,
    '/decor.png',
    2,
    true
  ),
  (
    'b2b_partners',
    'Партнёрская программа для залов, ведущих и агентств',
    'Program de parteneriat pentru săli, prezentatori și agenții',
    'Partnership Program for Venues & Event Planners',
    'Партнёрство B2B',
    'Parteneriat B2B',
    'B2B Partnership',
    'Приглашаем к постоянному сотрудничеству банкетные залы, свадебных организаторов, ведущих и фотографов. Прозрачные агентские условия, приоритетное бронирование дат и безупречная пунктуальность.',
    'Invităm la colaborare sălile de banchet, organizatorii de evenimente, prezentatorii și fotografii. Comision transparent pentru parteneri, prioritate la rezervarea datelor și punctualitate impecabilă.',
    'We partner with banquet venues, event planners, hosts, and photographers—offering transparent partner commissions, priority date holds, and flawless execution.',
    '[{"ru":"Гарантированное агентское вознаграждение за рекомендацию","ro":"Comision garantat pentru fiecare recomandare confirmată","en":"Guaranteed partner referral commission"},{"ru":"Готовый каталог без наших контактов (White-label презентация)","ro":"Catalog White-label pentru prezentare către clienții dvs.","en":"White-label lookbook ready to share with your clients"},{"ru":"Персональный проектный менеджер 24/7","ro":"Manager de proiect dedicat 24/7","en":"Dedicated 24/7 account manager"}]'::jsonb,
    null,
    'EUR',
    true,
    '/planning.png',
    3,
    true
  )
on conflict (id) do nothing;

-- Первоначальные категории
insert into public.categories (id, name_ru, name_ro, name_en, order_index)
values
  ('photozones', 'Фотозоны', 'Fotozone', 'Photozones', 1),
  ('decor', 'Декор и Свет', 'Decor și Lumini', 'Decor & Lights', 2),
  ('candybar', 'Candy Bar', 'Candy Bar', 'Candy Bar', 3),
  ('coordination', 'Координация', 'Coordonare', 'Coordination', 4),
  ('turnkey', 'Праздники под ключ', 'Evenimente la cheie', 'Turnkey Events', 5)
on conflict (id) do nothing;

-- Первоначальный выгодный комбо-бандл
insert into public.bundles (id, title_ru, title_ro, title_en, description_ru, description_ro, description_en, item_ids, discount_percent, badge, order_index, active)
values
  (
    'bundle_photo_candy',
    'Комбо: Фотозона + Кэнди-бар',
    'Combo: Fotozonă + Candy Bar',
    'Combo: Photozone + Candy Bar',
    'Закажите стильную фотозону вместе со сладким столом в единой цветовой гамме и получите скидку 15% на весь комплект.',
    'Rezervați fotozona împreună cu Candy Bar-ul în aceeași paletă cromatică și beneficiați de 15% reducere.',
    'Book a designer photozone together with a matching Candy Bar and save 15% on the bundle.',
    '["item_photo_1", "item_candy_1"]'::jsonb,
    15,
    '-15% КОМБО',
    1,
    true
  )
on conflict (id) do nothing;
