-- ============================================================================
-- بيانات تجريبية أولية (Seed) لمتجر الهواتف النقالة الذكي — Supabase
-- تُشغَّل بعد supabase/schema.sql
-- ============================================================================

insert into public.brands (name, slug) values
  ('Apple', 'apple'),
  ('Samsung', 'samsung'),
  ('Xiaomi', 'xiaomi'),
  ('Honor', 'honor'),
  ('Google', 'google'),
  ('OnePlus', 'oneplus')
on conflict (slug) do nothing;

insert into public.installment_plans (name_ar, name_en, months, interest_rate_pct, min_order_amount) values
  ('تقسيط 3 أشهر بدون فوائد', '3-Month 0% Installment', 3, 0, 800),
  ('تقسيط 6 أشهر بدون فوائد', '6-Month 0% Installment', 6, 0, 1500),
  ('تقسيط 12 شهراً ميسّر', '12-Month Easy Plan', 12, 6, 2000),
  ('تقسيط 18 شهراً مريح', '18-Month Flex Plan', 18, 10, 3000)
on conflict do nothing;

-- ملاحظة: يتضمن التطبيق طبقة بذر تلقائية (src/lib/seed-data.ts) تحتوي 12 هاتفاً
-- بأكثر من 28 نسخة (ألوان وسعات مختلفة) و36 طلباً تاريخياً عبر 60 يوماً
-- لحساب المبيعات والأرباح اليومية والشهرية بدقة فوراً سواء في وضع Supabase أو الوضع المحلي.
