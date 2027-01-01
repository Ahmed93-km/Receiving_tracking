-- ============================================================
-- 06-rollback — رجوع كامل عن نطاق الكتابة
--
-- الأمان: لا (بيرجّع السلوك القديم: الصلاحية على نوع الحركة مش على الصف)
--
-- بيشيل التريجرات الخمسة والدالتين. مابيرجّعش أي سياسة أو صلاحية لأن
-- 06 مابيلمسهمش أصلًا. المفتاح نفسه (data.read_all) بيفضل — رجوعه في
-- 05-rollback-data-scope.sql.
--
-- آمن لو اتشغّل أكتر من مرة.
-- ============================================================

begin;

drop trigger if exists trg_00_write_scope on public.transfers;
drop trigger if exists trg_00_write_scope on public.transfer_errors;
drop trigger if exists trg_00_write_scope on public.relations_cases;
drop trigger if exists trg_00_write_scope on public.transfer_exceptions;
drop trigger if exists trg_00_write_scope on public.branch_dispatches;

drop function if exists public.enforce_write_scope();
drop function if exists public.can_write_record(uuid, boolean);

commit;
