-- ============================================================
-- 04 — قفل جدول cash_excluded_codes
-- الأمان: أيوه — بيغيّر الأمان فعلاً. بيشيل سياسات (true) ويسحب صلاحيات anon.
--
-- قبل السكربت: أي مستخدم مسجّل (وأي واحد بـ anon key) يقدر يقرا ويكتب
-- قايمة المستثنين من النقدي، فتعديلها بيغيّر نتائج مراجعة النقدي لكل الفروع.
-- بعد السكربت: القراءة لكل مستخدم مفعّل (الواجهة محتاجاها لحساب النقدي)،
-- والكتابة لمدير النظام أو مشرف المراجعة بس، وanon مالوش أي وصول.
--
-- الحذف: مفيش سياسة حذف ولا هتتضاف. الصف واحد (scope = 'all') وبيتحدّث،
-- فالحذف مش محتاج أصلاً.
-- ============================================================

alter table public.cash_excluded_codes enable row level security;

-- 1) السياسات القديمة المفتوحة
drop policy if exists cash_excluded_read   on public.cash_excluded_codes;
drop policy if exists cash_excluded_insert on public.cash_excluded_codes;
drop policy if exists cash_excluded_update on public.cash_excluded_codes;
drop policy if exists cash_excluded_delete on public.cash_excluded_codes;

-- 2) القراءة: أي مستخدم مفعّل (شاشة النقدي بتحسب المستثنين لكل المستخدمين)
create policy cash_excluded_read on public.cash_excluded_codes
  for select
  to authenticated
  using (public.is_active_user());

-- 3) الكتابة: مدير النظام أو مشرف المراجعة بس
create policy cash_excluded_insert on public.cash_excluded_codes
  for insert
  to authenticated
  with check (public.is_active_admin() or public.alfa_is_review_supervisor());

create policy cash_excluded_update on public.cash_excluded_codes
  for update
  to authenticated
  using (public.is_active_admin() or public.alfa_is_review_supervisor())
  with check (public.is_active_admin() or public.alfa_is_review_supervisor());

-- 4) سحب وصول anon بالكامل
revoke all on public.cash_excluded_codes from anon;
revoke all on public.cash_excluded_codes from public;

-- 5) إعادة منح ما تحتاجه الواجهة للمسجّلين (RLS هي اللي بتحكم بعد كده)
grant select, insert, update on public.cash_excluded_codes to authenticated;
grant all on public.cash_excluded_codes to service_role;

comment on table public.cash_excluded_codes is
  'v217 — قايمة أكواد مستثناة من النقدي. قراءة لكل مستخدم مفعّل، كتابة لمدير النظام أو مشرف المراجعة بس.';

-- تحقق سريع بعد التشغيل:
-- select polname, polcmd from pg_policy where polrelid = 'public.cash_excluded_codes'::regclass;
