-- ============================================================================
-- متجر سمارت فون (Smart Phone AI) — مخطط قاعدة البيانات الكامل لـ Supabase
-- PostgreSQL 15+ | Row Level Security (RLS) | Atomic Stock RPC | Realtime
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1) الأنواع المخصصة (Enums)
do $$ begin
  create type user_role as enum ('customer', 'staff', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method_type as enum ('cod', 'online', 'installment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status_type as enum ('pending', 'paid', 'failed', 'refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status_type as enum ('new', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type chat_status_type as enum ('bot', 'handoff_requested', 'agent_active', 'closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type handoff_status_type as enum ('open', 'in_progress', 'resolved');
exception when duplicate_object then null; end $$;

-- 2) ملفات المستخدمين والصلاحيات (مرتبطة بـ Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'customer',
  full_name text not null,
  phone text,
  preferred_lang text not null default 'ar' check (preferred_lang in ('ar', 'en')),
  created_at timestamptz not null default now()
);

-- دالة مساعدة للتحقق من الدور الحالي بأمان داخل سياسات RLS
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'customer'::user_role);
$$;

-- إنشاء ملف تعريف تلقائياً عند تسجيل مستخدم جديد
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) الماركات
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4) الهواتف (المواصفات الأساسية + الضمان + وسوم الاستخدام)
create table if not exists public.phones (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description_ar text not null,
  description_en text not null,
  chipset text not null,
  display_size numeric(3,1) not null,
  display_type text not null,
  refresh_rate_hz int not null default 120,
  ram_gb int not null,
  camera_main_mp int not null,
  camera_details_ar text not null,
  camera_details_en text not null,
  front_camera_mp int not null,
  battery_mah int not null,
  charging_watts int not null,
  os text not null,
  network_5g boolean not null default true,
  water_resistance text not null default 'IP68',
  weight_g int not null default 195,
  warranty_months int not null default 12,
  warranty_details_ar text not null default 'ضمان الوكيل الرسمي لمدة 12 شهراً ضد عيوب الصناعة',
  warranty_details_en text not null default '12-month official warranty against manufacturing defects',
  installment_available boolean not null default true,
  tags text[] not null default '{}',
  rating_avg numeric(2,1) not null default 0,
  reviews_count int not null default 0,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5) نسخ الهواتف (الألوان والسعات والأسعار والتكلفة والمخزون)
create table if not exists public.phone_variants (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  sku text not null unique,
  storage_gb int not null,
  ram_gb int not null,
  color_name_ar text not null,
  color_name_en text not null,
  color_hex text not null,
  price numeric(10,2) not null check (price > 0),
  compare_at_price numeric(10,2),
  cost_price numeric(10,2) not null check (cost_price >= 0), -- سري: للمدير فقط
  stock_qty int not null default 0 check (stock_qty >= 0),
  low_stock_threshold int not null default 5,
  image_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 6) صور الهواتف
create table if not exists public.phone_images (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  variant_id uuid references public.phone_variants(id) on delete set null,
  url text not null,
  alt_text text,
  sort_order int not null default 0
);

-- 7) خطط التقسيط
create table if not exists public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  months int not null check (months in (3, 6, 12, 18, 24)),
  interest_rate_pct numeric(5,2) not null default 0,
  min_order_amount numeric(10,2) not null default 0,
  is_active boolean not null default true
);

-- 8) الطلبات وبنودها وسجل الحالات (لا تُخزَّن أي بيانات بطاقات إطلاقاً)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  shipping_city text not null,
  shipping_address text not null,
  notes text,
  payment_method payment_method_type not null default 'cod',
  payment_status payment_status_type not null default 'pending',
  payment_provider text,         -- 'stripe' | 'cod' | 'installment'
  payment_reference text,        -- معرّف جلسة البوابة الخارجية فقط
  order_status order_status_type not null default 'new',
  subtotal numeric(10,2) not null,
  discount_amount numeric(10,2) not null default 0,
  shipping_fee numeric(10,2) not null default 0,
  total_amount numeric(10,2) not null,
  total_cost numeric(10,2) not null default 0,
  gross_profit numeric(10,2) generated always as (subtotal - discount_amount - total_cost) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  phone_id uuid not null references public.phones(id) on delete restrict,
  variant_id uuid not null references public.phone_variants(id) on delete restrict,
  phone_name text not null,
  variant_label text not null,
  qty int not null check (qty > 0 and qty <= 10),
  unit_price numeric(10,2) not null,
  unit_cost numeric(10,2) not null,
  line_total numeric(10,2) generated always as (qty * unit_price) stored,
  line_profit numeric(10,2) generated always as (qty * (unit_price - unit_cost)) stored
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status order_status_type not null,
  note text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9) التقييمات
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  phone_id uuid not null references public.phones(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  rating int not null check (rating between 1 and 5),
  comment text not null,
  is_verified_purchase boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10) جلسات ورسائل الشات بوت + التحويل لموظف بشري
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  guest_token text,
  lang text not null default 'ar' check (lang in ('ar', 'en')),
  budget_min numeric(10,2),
  budget_max numeric(10,2),
  use_case text,
  status chat_status_type not null default 'bot',
  assigned_staff_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'assistant', 'staff', 'system')),
  content text not null,
  recommended_phone_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.support_handoffs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  customer_name text,
  customer_phone text,
  reason text not null,
  ai_summary text not null,
  status handoff_status_type not null default 'open',
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 11) سجل التدقيق الأمني
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 12) View عام لنسخ الهواتف بدون cost_price (آمن للعملاء)
create or replace view public.public_phone_variants as
select
  id, phone_id, sku, storage_gb, ram_gb,
  color_name_ar, color_name_en, color_hex,
  price, compare_at_price, stock_qty, low_stock_threshold, image_url, is_active
from public.phone_variants
where is_active = true;

-- 13) دالة ذرية لإنشاء الطلب وخصم المخزون وحفظ التكلفة الفعلية
create or replace function public.create_order_atomic(
  p_user_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_shipping_city text,
  p_shipping_address text,
  p_notes text,
  p_payment_method payment_method_type,
  p_payment_provider text,
  p_payment_reference text,
  p_shipping_fee numeric,
  p_discount_amount numeric,
  p_items jsonb -- [{"variant_id":"uuid","qty":1}]
)
returns table (order_id uuid, order_number text, total_amount numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_order_num text := 'MOB-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
  v_item jsonb;
  v_var record;
  v_qty int;
  v_subtotal numeric(10,2) := 0;
  v_total_cost numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
begin
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'السلة فارغة';
  end if;

  insert into public.orders (
    id, order_number, user_id, customer_name, customer_phone,
    shipping_city, shipping_address, notes,
    payment_method, payment_status, payment_provider, payment_reference,
    order_status, subtotal, discount_amount, shipping_fee, total_amount, total_cost
  ) values (
    v_order_id, v_order_num, p_user_id, p_customer_name, p_customer_phone,
    p_shipping_city, p_shipping_address, p_notes,
    p_payment_method,
    case when p_payment_method = 'online' and p_payment_reference is not null then 'paid'::payment_status_type else 'pending'::payment_status_type end,
    p_payment_provider, p_payment_reference,
    'new', 0, coalesce(p_discount_amount, 0), coalesce(p_shipping_fee, 0), 0, 0
  );

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 10 then
      raise exception 'كمية غير صالحة';
    end if;

    select pv.*, ph.name as phone_name
      into v_var
    from public.phone_variants pv
    join public.phones ph on ph.id = pv.phone_id
    where pv.id = (v_item->>'variant_id')::uuid and pv.is_active = true
    for update of pv;

    if not found then
      raise exception 'النسخة المطلوبة غير موجودة';
    end if;
    if v_var.stock_qty < v_qty then
      raise exception 'الكمية المتاحة من % هي % فقط', v_var.phone_name, v_var.stock_qty;
    end if;

    update public.phone_variants
       set stock_qty = stock_qty - v_qty, updated_at = now()
     where id = v_var.id;

    insert into public.order_items (
      order_id, phone_id, variant_id, phone_name, variant_label, qty, unit_price, unit_cost
    ) values (
      v_order_id, v_var.phone_id, v_var.id, v_var.phone_name,
      v_var.storage_gb || 'GB / ' || v_var.ram_gb || 'GB - ' || v_var.color_name_ar,
      v_qty, v_var.price, v_var.cost_price
    );

    v_subtotal   := v_subtotal + (v_var.price * v_qty);
    v_total_cost := v_total_cost + (v_var.cost_price * v_qty);
  end loop;

  v_total := greatest(0, v_subtotal - coalesce(p_discount_amount, 0)) + coalesce(p_shipping_fee, 0);

  update public.orders
     set subtotal = v_subtotal,
         total_cost = v_total_cost,
         total_amount = v_total,
         updated_at = now()
   where id = v_order_id;

  insert into public.order_status_history (order_id, status, note, changed_by)
  values (v_order_id, 'new', 'تم استلام الطلب بنجاح', p_user_id);

  return query select v_order_id, v_order_num, v_total;
end;
$$;

-- 14) فهارس الأداء
create index if not exists idx_phones_filters on public.phones (brand_id, ram_gb, camera_main_mp, battery_mah) where is_active;
create index if not exists idx_variants_price_stock on public.phone_variants (phone_id, price, storage_gb, stock_qty) where is_active;
create index if not exists idx_orders_created_status on public.orders (created_at desc, order_status);
create index if not exists idx_order_items_phone on public.order_items (phone_id, order_id);
create index if not exists idx_handoffs_status on public.support_handoffs (status, created_at desc);

-- 15) تفعيل سياسات أمان الصفوف (Row Level Security - RLS)
alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.phones enable row level security;
alter table public.phone_variants enable row level security;
alter table public.phone_images enable row level security;
alter table public.installment_plans enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.reviews enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.support_handoffs enable row level security;
alter table public.audit_logs enable row level security;

-- سياسات القراءة العامة للكتالوج
create policy "public_read_brands" on public.brands for select using (is_active = true or current_user_role() in ('staff','admin'));
create policy "public_read_phones" on public.phones for select using (is_active = true or current_user_role() in ('staff','admin'));
create policy "public_read_images" on public.phone_images for select using (true);
create policy "public_read_plans"  on public.installment_plans for select using (is_active = true or current_user_role() = 'admin');
create policy "public_read_reviews" on public.reviews for select using (true);

-- سياسة phone_variants: العميل يقرأ عبر public_phone_variants، أما الجدول المباشر فللموظف/المدير أو عبر الخادم
create policy "staff_admin_variants" on public.phone_variants
  for all using (current_user_role() in ('staff','admin'))
  with check (current_user_role() in ('staff','admin'));

-- إدارة الكتالوج للمدير فقط
create policy "admin_manage_brands" on public.brands for all using (current_user_role() = 'admin') with check (current_user_role() = 'admin');
create policy "admin_manage_phones" on public.phones for all using (current_user_role() = 'admin') with check (current_user_role() = 'admin');

-- الملفات الشخصية
create policy "own_or_admin_profile" on public.profiles
  for select using (id = auth.uid() or current_user_role() in ('staff','admin'));
create policy "own_profile_update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- الطلبات وبنودها
create policy "orders_read" on public.orders
  for select using (user_id = auth.uid() or current_user_role() in ('staff','admin'));
create policy "orders_staff_update" on public.orders
  for update using (current_user_role() in ('staff','admin'))
  with check (current_user_role() in ('staff','admin'));

create policy "order_items_read" on public.order_items
  for select using (
    exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or current_user_role() in ('staff','admin')))
  );

-- الشات بوت وتحويلات الموظفين
create policy "chat_sessions_access" on public.chat_sessions
  for all using (user_id = auth.uid() or current_user_role() in ('staff','admin'));
create policy "chat_messages_access" on public.chat_messages
  for all using (
    exists (select 1 from public.chat_sessions s where s.id = session_id and (s.user_id = auth.uid() or current_user_role() in ('staff','admin')))
  );
create policy "handoffs_staff_admin" on public.support_handoffs
  for all using (current_user_role() in ('staff','admin'))
  with check (current_user_role() in ('staff','admin'));

-- سجل التدقيق للمدير فقط
create policy "audit_admin_only" on public.audit_logs
  for select using (current_user_role() = 'admin');

-- 15) تحليلات الويب وتتبع سلوك المستخدمين (First-Party)
create table if not exists public.web_analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  visitor_id text not null,
  session_id text not null,
  page_path text not null default '/',
  referrer text not null default '',
  device_type text not null default 'desktop' check (device_type in ('mobile', 'desktop', 'tablet')),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_web_analytics_created on public.web_analytics_events (created_at desc);
create index if not exists idx_web_analytics_event on public.web_analytics_events (event_name, created_at desc);
create index if not exists idx_web_analytics_session on public.web_analytics_events (session_id);

alter table public.web_analytics_events enable row level security;

create policy "analytics_public_insert" on public.web_analytics_events
  for insert with check (true);

create policy "analytics_staff_admin_read" on public.web_analytics_events
  for select using (current_user_role() in ('staff','admin'));

create policy "analytics_admin_delete" on public.web_analytics_events
  for delete using (current_user_role() = 'admin');

-- تفعيل Supabase Realtime للجداول الحية
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.phone_variants;
alter publication supabase_realtime add table public.support_handoffs;
alter publication supabase_realtime add table public.web_analytics_events;
