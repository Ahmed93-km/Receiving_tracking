-- =====================================================================
-- rp-90-rollback.sql
-- المسار: Supabase → SQL Editor
-- الهدف: رجوع الدلتا بالكامل للحالة اللي قبلها.
--        بيشيل الـ21 إضافة، ويرجّع الـ15 اللي اتشالوا، ويرجّع مفتاح بند
--        «مراجعة النقدي» لـ transfer.receive، ويشيل المفاتيح التلاتة الجديدة.
--        (المفاتيح التلاتة بتتشال ومعاها أي منح/منع اتعمل عليها من الشاشة)
-- =====================================================================

begin;

-- 1) شيل الـ21 إضافة
with g (role_key, perm_key) as (values
  ('supervisor', 'screen.cashreview'),
  ('supervisor', 'screen.reviewers'),
  ('supervisor', 'transfer.resolve_pending'),
  ('supervisor', 'records.edit_anytime_override'),
  ('supervisor', 'errors.edit'),
  ('supervisor', 'errors.manage_types'),
  ('supervisor', 'report.barcode_status'),
  ('supervisor', 'archive.add'),
  ('reviewer', 'screen.cashreview'),
  ('reviewer', 'transfer.resolve_pending'),
  ('reviewer', 'errors.edit'),
  ('reviewer', 'errors.export_branch'),
  ('reviewer', 'errors.manage_types'),
  ('reviewer', 'relations.receive_to_sorting'),
  ('reviewer', 'dispatch.change_branch'),
  ('reviewer', 'report.barcode_status')
  -- صلاحيات «مستلم الفروع» مش بتتشال في الرجوع: هي أصلاً بتاعة حزمة استلام
  -- الفروع (01 + 03)، والدلتا بتتأكد منها بس. شيلها كان هيوقف الدور.
)
delete from public.role_permissions rp
using public.roles r, public.permissions p, g
where rp.role_id = r.id
  and rp.permission_id = p.id
  and r.role_key = g.role_key
  and p.perm_key = g.perm_key;

-- 2) رجّع الـ15 اللي اتشالوا
with b (role_key, perm_key) as (values
  ('admin', 'screen.branch_receipts'),
  ('supervisor', 'screen.branch_receipts'),
  ('reviewer', 'screen.branch_receipts'),
  ('admin', 'branch_receipts.add'),
  ('supervisor', 'branch_receipts.add'),
  ('reviewer', 'branch_receipts.add'),
  ('admin', 'branch_receipts.cancel'),
  ('supervisor', 'branch_receipts.cancel'),
  ('reviewer', 'branch_receipts.cancel'),
  -- مفتاحا القسم بيرجعوا للمشرف والمراجع بس (زي ما حزمة استلام الفروع منحتهم)،
  -- والأدمن مش محتاجهم: has_permission() بترجّع له true أصلًا.
  ('supervisor', 'branch_receipts.dept_contact'),
  ('reviewer', 'branch_receipts.dept_contact'),
  ('supervisor', 'branch_receipts.dept_accounts'),
  ('reviewer', 'branch_receipts.dept_accounts')
)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from b
join public.roles r on r.role_key = b.role_key
join public.permissions p on p.perm_key = b.perm_key
on conflict do nothing;

-- 3) رجّع مفتاح بند «مراجعة النقدي»
update public.ui_navigation_items
   set required_perm_key = 'transfer.receive'
 where nav_key = 'cashreview';

-- 4) شيل المفاتيح التلاتة (بيتشال معاها role_permissions و
--    user_permission_overrides المرتبطين بيها بـ ON DELETE CASCADE)
delete from public.permissions
where perm_key in ('screen.cashreview', 'report.barcode_status', 'records.edit_anytime_override');

commit;

-- دور «مستلم الفروع» مش بيتشال هنا: هو اتعمل في حزمة تانية (01) قبل الدلتا،
-- وممكن يكون عليه مستخدمين. لو عايز تشيله (ومفيش حد عليه) شغّل ده لوحده:
-- delete from public.roles where role_key = 'branch_receiver'
--   and not exists (select 1 from public.profiles where role = 'branch_receiver' or role_id = public.roles.id);
