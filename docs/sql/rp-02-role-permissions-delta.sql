-- =====================================================================
-- rp-02-role-permissions-delta.sql
-- المسار: Supabase → SQL Editor (مش ملف في الموقع)
-- الهدف: تنفيذ اختيارات أحمد على المصفوفة كتغييرات (insert / delete) على
--        role_permissions — مش إعادة بناء. أي حاجة اتغيرت في القاعدة بعد 24/12
--        بتفضل زي ما هي، وإحنا بنلمس الصفوف اللي في القايمة تحت بس.
--        + ربط بند «مراجعة النقدي» في القايمة بمفتاحه screen.cashreview.
-- آمن لو اتشغّل أكتر من مرة.
-- شغّله بعد rp-01.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0) تأكيد إن كل حاجة لازمة موجودة قبل أي تعديل
--    (لو مفتاح ناقص بنقف ونقول، بدل ما الدلتا تعدي ناقصة بصمت)
-- ---------------------------------------------------------------------
do $chk$
declare
  v_missing text;
begin
  select string_agg(k, ', ' order by k) into v_missing
  from unnest(array['screen.cashreview','report.barcode_status','records.edit_anytime_override']) k
  where not exists (select 1 from public.permissions p where p.perm_key = k);
  if v_missing is not null then
    raise exception 'المفاتيح دي مش موجودة في جدول permissions: % — شغّل rp-01 الأول.', v_missing;
  end if;

  select string_agg(k, ', ' order by k) into v_missing
  from unnest(array['supervisor','reviewer']) k
  where not exists (select 1 from public.roles r where r.role_key = k);
  if v_missing is not null then
    raise exception 'الأدوار دي مش موجودة في جدول roles: %', v_missing;
  end if;
end
$chk$;

-- ---------------------------------------------------------------------
-- 1) دور «مستلم الفروع» — يتأكد إنه موجود (لو اتعمل قبل كده مفيش تغيير)
-- ---------------------------------------------------------------------
insert into public.roles (role_key, role_name_ar, description, is_system)
values ('branch_receiver', 'مستلم الفروع', 'استلام يومية الفروع: فتح الشاشة وتسجيل الاستلام', false)
on conflict (role_key) do nothing;

do $chk2$
begin
  if not exists (select 1 from public.roles where role_key = 'branch_receiver') then
    raise exception 'دور branch_receiver مش موجود ومش اتعمل — وقفنا قبل أي تعديل.';
  end if;
end
$chk2$;

-- مفتاحا القسم («استلام فرع في قسم التواصل» / «... الحسابات») لازم يكونوا
-- موجودين عشان منحهم لمستلم الفروع. لو حزمة استلام الفروع (03) لسه ما اتشغّلتش
-- بنعملهم هنا بنفس التعريف — ولو موجودين مفيش أي تغيير.
insert into public.permissions (perm_key, category, perm_name_ar, description)
values
  ('branch_receipts.dept_contact', 'استلام الفروع', 'استلام فرع في قسم التواصل', 'يسمح بتسجيل استلام الفروع في قسم التواصل'),
  ('branch_receipts.dept_accounts', 'استلام الفروع', 'استلام فرع في قسم الحسابات', 'يسمح بتسجيل استلام الفروع في قسم الحسابات')
on conflict (perm_key) do nothing;

-- السماح بالدور في عمود profiles.role النصي (القيد الأصلي فيه 4 أدوار بس)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['reviewer'::text, 'supervisor'::text, 'relations'::text,
                           'admin'::text, 'branch_receiver'::text]));

-- ---------------------------------------------------------------------
-- 2) الإضافات — 21 مفتاح
-- ---------------------------------------------------------------------
with g (role_key, perm_key) as (values
  -- مشرف المراجعة (8)
  ('supervisor', 'screen.cashreview'),
  ('supervisor', 'screen.reviewers'),
  ('supervisor', 'transfer.resolve_pending'),
  ('supervisor', 'records.edit_anytime_override'),
  ('supervisor', 'errors.edit'),
  ('supervisor', 'errors.manage_types'),
  ('supervisor', 'report.barcode_status'),
  ('supervisor', 'archive.add'),
  -- مراجع الاستقبال (8)
  ('reviewer', 'screen.cashreview'),
  ('reviewer', 'transfer.resolve_pending'),
  ('reviewer', 'errors.edit'),
  ('reviewer', 'errors.export_branch'),
  ('reviewer', 'errors.manage_types'),
  ('reviewer', 'relations.receive_to_sorting'),
  ('reviewer', 'dispatch.change_branch'),
  ('reviewer', 'report.barcode_status'),
  -- مستلم الفروع (5)
  ('branch_receiver', 'screen.branch_receipts'),
  ('branch_receiver', 'branch_receipts.add'),
  ('branch_receiver', 'branch_receipts.cancel'),
  ('branch_receiver', 'branch_receipts.dept_contact'),
  ('branch_receiver', 'branch_receipts.dept_accounts')
)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from g
join public.roles r on r.role_key = g.role_key
join public.permissions p on p.perm_key = g.perm_key
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 3) الشيل — 15 صف (5 مفاتيح × 3 أدوار)
--    ملاحظة: الشيل من «مدير النظام» مالوش أثر على الدخول — الدالة
--    has_permission() بترجّع true للأدمن قبل ما تبص على role_permissions.
--    القفل الحقيقي لأدمن بعينه من «صلاحيات خاصة» في تبويب المستخدمين.
-- ---------------------------------------------------------------------
with d (role_key, perm_key) as (values
  ('admin', 'screen.branch_receipts'),
  ('supervisor', 'screen.branch_receipts'),
  ('reviewer', 'screen.branch_receipts'),
  ('admin', 'branch_receipts.add'),
  ('supervisor', 'branch_receipts.add'),
  ('reviewer', 'branch_receipts.add'),
  ('admin', 'branch_receipts.cancel'),
  ('supervisor', 'branch_receipts.cancel'),
  ('reviewer', 'branch_receipts.cancel'),
  ('admin', 'branch_receipts.dept_contact'),
  ('supervisor', 'branch_receipts.dept_contact'),
  ('reviewer', 'branch_receipts.dept_contact'),
  ('admin', 'branch_receipts.dept_accounts'),
  ('supervisor', 'branch_receipts.dept_accounts'),
  ('reviewer', 'branch_receipts.dept_accounts')
)
delete from public.role_permissions rp
using public.roles r, public.permissions p, d
where rp.role_id = r.id
  and rp.permission_id = p.id
  and r.role_key = d.role_key
  and p.perm_key = d.perm_key;

-- ---------------------------------------------------------------------
-- 4) القايمة: بند «مراجعة النقدي» بقى بمفتاحه هو بدل transfer.receive
--    (ده اللي بيخلي المفتاح يفتح ويقفل البند فعلًا — القايمة بتتبني من
--    ui_navigation_items.required_perm_key. الاسم والترتيب والإظهار زي ما هما)
-- ---------------------------------------------------------------------
update public.ui_navigation_items
   set required_perm_key = 'screen.cashreview'
 where nav_key = 'cashreview'
   and required_perm_key is distinct from 'screen.cashreview';

commit;

-- ملخص اللي حصل
select 'permissions' as item, count(*)::text as value from public.permissions
union all
select 'roles', count(*)::text from public.roles
union all
select 'role_permissions', count(*)::text from public.role_permissions
union all
select 'nav cashreview perm', coalesce(max(required_perm_key), '(مفيش صف)')
from public.ui_navigation_items where nav_key = 'cashreview';
