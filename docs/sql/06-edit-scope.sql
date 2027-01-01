-- ============================================================
-- 06 — نطاق الكتابة: «يشوف كل السجلات» يحكم التعديل كمان
--
-- الأمان: أيوه
--   • مابيوسّعش أي كتابة: بيضيّق فقط — كل حركة كانت مسموحة وبتخص سجل
--     مستخدم تاني بقت مرفوضة لغير حامل المفتاح.
--   • مابيلمسش أي سياسة RLS ولا أي صلاحية موجودة، ولا بيغيّر أي تريجر قديم.
--   • قاعدة «المعلقات مفتوحة للكل» وقاعدة «نفس اليوم» زي ما هما.
--
-- آمن لو اتشغّل أكتر من مرة (create or replace + drop trigger if exists).
--
-- الترتيب: بعد 05-data-scope-read-all.sql (بيستخدم can_read_all()).
--
-- القاعدة:
--   اللي معاه data.read_all        → يعدّل ويحذف أي سجل (زي دلوقتي).
--   اللي من غيره                   → سجلاته هو + المعلقات بس.
--   المعلقات = transfer معلق خطأ/معلق علاقات، سجل خطأ لسه مفتوح،
--              ملف علاقات لسه مفتوح. أي سجل تاني (مستلم صحيح / مستثنى /
--              ملغي / منزل / مؤرشف / خطأ مقفول / علاقات مقفولة) بتاع حد
--              تاني = مرفوض.
--
-- التطبيق: تريجر واحد على UPDATE و DELETE على الجداول الخمسة اللي فيها ملكية،
-- فبيغطي كل المسارات: التعديل المباشر من الشاشات، ودوال القاعدة
-- (alfa_resolve_pending_error، alfa_code_settle، alfa_error_dispatch،
-- alfa_receive_delivered، الأرشفة، الحذف النهائي، التنظيف).
--
-- جلسة إدارية من غير مستخدم (SQL Editor / service role) مابتتأثرش — الشرط
-- بيتطبق على المستخدمين بس.
-- ============================================================

begin;

-- ---------- 1) دالة النطاق للكتابة ----------
create or replace function public.can_write_record(p_owner uuid, p_pending boolean default false)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select auth.uid() is null              -- جلسة إدارية (SQL Editor / service role)
      or public.can_read_all()           -- حامل مفتاح «يشوف كل السجلات»
      or (p_owner is not distinct from auth.uid())  -- سجله هو
      or coalesce(p_pending, false);     -- معلق: مفتوح للكل زي قاعدة 13/12
$function$;

-- ---------- 2) تريجر الحماية ----------
create or replace function public.enforce_write_scope()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_kind    text := coalesce(TG_ARGV[0], '');
  v_row     jsonb;
  v_owner   uuid;
  v_pending boolean := false;
begin
  -- جلسة إدارية: SQL Editor أو service role (مفيش مستخدم داخل)
  if auth.uid() is null then
    if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
  end if;

  v_row := to_jsonb(OLD);

  case v_kind
    when 'transfer' then
      v_owner   := (v_row->>'received_by')::uuid;
      v_pending := coalesce(v_row->>'status', '') in ('pending_error', 'pending_relations');
    when 'error' then
      v_owner   := (v_row->>'created_by')::uuid;
      v_pending := not coalesce((v_row->>'is_resolved')::boolean, false);
    when 'relations' then
      v_owner   := (v_row->>'opened_by')::uuid;
      v_pending := coalesce(v_row->>'case_status', 'pending') <> 'received_for_sorting';
    when 'exception' then
      v_owner   := (v_row->>'approved_by')::uuid;
      v_pending := false;
    when 'dispatch' then
      v_owner   := (v_row->>'dispatched_by')::uuid;
      v_pending := false;
    else
      raise exception 'نوع غير معروف في enforce_write_scope: %', v_kind;
  end case;

  if public.can_write_record(v_owner, v_pending) then
    if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
  end if;

  raise exception 'مش مسموح تعدّل أو تحذف سجل مستخدم تاني — محتاج مفتاح «يشوف كل السجلات»';
end $function$;

-- ---------- 3) التركيب على الجداول ----------
drop trigger if exists trg_00_write_scope on public.transfers;
create trigger trg_00_write_scope
  before update or delete on public.transfers
  for each row execute function public.enforce_write_scope('transfer');

drop trigger if exists trg_00_write_scope on public.transfer_errors;
create trigger trg_00_write_scope
  before update or delete on public.transfer_errors
  for each row execute function public.enforce_write_scope('error');

drop trigger if exists trg_00_write_scope on public.relations_cases;
create trigger trg_00_write_scope
  before update or delete on public.relations_cases
  for each row execute function public.enforce_write_scope('relations');

drop trigger if exists trg_00_write_scope on public.transfer_exceptions;
create trigger trg_00_write_scope
  before update or delete on public.transfer_exceptions
  for each row execute function public.enforce_write_scope('exception');

drop trigger if exists trg_00_write_scope on public.branch_dispatches;
create trigger trg_00_write_scope
  before update or delete on public.branch_dispatches
  for each row execute function public.enforce_write_scope('dispatch');

commit;

-- ============================================================
-- اللي بيتغيّر في الأمان
--   • قبل: أي مستخدم عنده الصلاحية (transfer.cancel، transfer.resolve_pending،
--     archive.add، dispatch.change_branch، records.delete_hard …) كان يقدر
--     يعدّل أو يحذف سجل أي مستخدم تاني — الصلاحية كانت على النوع مش على الصف.
--   • بعد: نفس الصلاحية بقت على سجلاته هو + المعلقات. اللي معاه المفتاح زي ما هو.
--   • records.edit_anytime_override لسه بيرفع شرط «نفس اليوم» بس — مابقاش
--     بيرفع شرط الملكية. الملكية بقت للمفتاح.
--   • الحذف النهائي والتنظيف: الأدمن معاه المفتاح، فمابيتأثرش.
-- ============================================================
