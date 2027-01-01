-- ============================================================
-- 06-verify — تحقق من نطاق الكتابة (قراءة بس، مابيغيّرش حاجة)
--
-- الأمان: أيوه
-- شغّله بعد 06-edit-scope.sql.
-- ============================================================

-- 1) الدالة والتريجر موجودين؟
select p.proname,
       p.prosecdef as security_definer,
       p.prosrc like '%can_read_all%' as uses_read_key,
       p.prosrc like '%pending_error%' as knows_pending
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('can_write_record', 'enforce_write_scope')
order by p.proname;

-- 2) التريجر مركّب على الجداول الخمسة؟
select c.relname as table_name, t.tgname, t.tgenabled,
       pg_get_triggerdef(t.oid) as definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
where t.tgname = 'trg_00_write_scope'
order by c.relname;

-- 3) السياسات ماتغيّرتش (06 مابيلمسش RLS)
select count(*) as total_policies_in_public
from pg_policies where schemaname = 'public';

-- 4) مين معاه المفتاح (نفس بند 2 في 05-verify — للتذكير)
select r.role_key,
       (rp.role_id is not null) as has_read_all
from public.roles r
left join public.role_permissions rp
       on rp.role_id = r.id
      and rp.permission_id = (select id from public.permissions where perm_key = 'data.read_all')
order by r.role_key;

-- 5) التريجرات القديمة لسه موجودة (06 مابيشيلهاش)
select c.relname as table_name, t.tgname
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
where not t.tgisinternal
  and c.relname in ('transfers','transfer_errors','relations_cases','transfer_exceptions','branch_dispatches')
order by c.relname, t.tgname;
