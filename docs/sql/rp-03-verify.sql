-- =====================================================================
-- rp-03-verify.sql
-- المسار: Supabase → SQL Editor
-- قراءة بس — مفيش أي تعديل. بيتأكد إن الدلتا اتطبقت فعلًا.
-- =====================================================================

-- 1) المفاتيح التلاتة الجديدة
select id, perm_key, category, perm_name_ar
from public.permissions
where perm_key in ('screen.cashreview', 'report.barcode_status', 'records.edit_anytime_override')
order by perm_key;

-- 2) كل صف في الدلتا: متوقع إيه، والواقع إيه
with expected (role_key, perm_key, want) as (values
  ('supervisor', 'screen.cashreview', 'موجود'),
  ('supervisor', 'screen.reviewers', 'موجود'),
  ('supervisor', 'transfer.resolve_pending', 'موجود'),
  ('supervisor', 'records.edit_anytime_override', 'موجود'),
  ('supervisor', 'errors.edit', 'موجود'),
  ('supervisor', 'errors.manage_types', 'موجود'),
  ('supervisor', 'report.barcode_status', 'موجود'),
  ('supervisor', 'archive.add', 'موجود'),
  ('reviewer', 'screen.cashreview', 'موجود'),
  ('reviewer', 'transfer.resolve_pending', 'موجود'),
  ('reviewer', 'errors.edit', 'موجود'),
  ('reviewer', 'errors.export_branch', 'موجود'),
  ('reviewer', 'errors.manage_types', 'موجود'),
  ('reviewer', 'relations.receive_to_sorting', 'موجود'),
  ('reviewer', 'dispatch.change_branch', 'موجود'),
  ('reviewer', 'report.barcode_status', 'موجود'),
  ('branch_receiver', 'screen.branch_receipts', 'موجود'),
  ('branch_receiver', 'branch_receipts.add', 'موجود'),
  ('branch_receiver', 'branch_receipts.cancel', 'موجود'),
  ('branch_receiver', 'branch_receipts.dept_contact', 'موجود'),
  ('branch_receiver', 'branch_receipts.dept_accounts', 'موجود'),
  ('admin', 'screen.branch_receipts', 'مش موجود'),
  ('supervisor', 'screen.branch_receipts', 'مش موجود'),
  ('reviewer', 'screen.branch_receipts', 'مش موجود'),
  ('admin', 'branch_receipts.add', 'مش موجود'),
  ('supervisor', 'branch_receipts.add', 'مش موجود'),
  ('reviewer', 'branch_receipts.add', 'مش موجود'),
  ('admin', 'branch_receipts.cancel', 'مش موجود'),
  ('supervisor', 'branch_receipts.cancel', 'مش موجود'),
  ('reviewer', 'branch_receipts.cancel', 'مش موجود'),
  ('admin', 'branch_receipts.dept_contact', 'مش موجود'),
  ('supervisor', 'branch_receipts.dept_contact', 'مش موجود'),
  ('reviewer', 'branch_receipts.dept_contact', 'مش موجود'),
  ('admin', 'branch_receipts.dept_accounts', 'مش موجود'),
  ('supervisor', 'branch_receipts.dept_accounts', 'مش موجود'),
  ('reviewer', 'branch_receipts.dept_accounts', 'مش موجود')
),
actual as (
  select e.role_key, e.perm_key, e.want,
         exists (
           select 1
           from public.roles r
           join public.role_permissions rp on rp.role_id = r.id
           join public.permissions p on p.id = rp.permission_id
           where r.role_key = e.role_key and p.perm_key = e.perm_key
         ) as has
  from expected e
)
select role_key,
       perm_key,
       want,
       case when has then 'موجود' else 'مش موجود' end as actual,
       case when (want = 'موجود') = has then 'OK' else 'FAIL' end as result
from actual
order by (case when (want = 'موجود') = has then 0 else 1 end), role_key, perm_key;

-- 3) بند «مراجعة النقدي» في القايمة (المتوقع screen.cashreview)
select nav_key, label_ar, required_perm_key, is_visible, sort_order
from public.ui_navigation_items
where nav_key = 'cashreview';

-- 4) دور «مستلم الفروع» وصلاحياته
select r.role_key, r.role_name_ar, count(rp.permission_id) as perms
from public.roles r
left join public.role_permissions rp on rp.role_id = r.id
where r.role_key = 'branch_receiver'
group by 1, 2;

select p.perm_key, p.category
from public.roles r
join public.role_permissions rp on rp.role_id = r.id
join public.permissions p on p.id = rp.permission_id
where r.role_key = 'branch_receiver'
order by p.perm_key;

-- 5) عدد الصلاحيات لكل دور
select r.role_key, count(rp.permission_id) as perms
from public.roles r
left join public.role_permissions rp on rp.role_id = r.id
group by 1
order by 1;
