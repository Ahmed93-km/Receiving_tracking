-- ============================================================
-- 08 — ملخص الفروع في تقرير الأخطاء، محسوب في القاعدة
-- الأمان: لا — مابيغيّرش أي صلاحية ولا سياسة ولا RLS. الدالة بتشتغل
-- بصلاحيات اللي بيناديها (SECURITY INVOKER، الوضع الافتراضي)، يعني سياسات
-- transfer_errors شغالة عليها زي ما هي: أي مستخدم بيشوف نفس الصفوف اللي
-- بيشوفها في الشاشة، ومفيش فرع بيظهر لحد مش من حقه. قراءة بس، مفيش كتابة.
--
-- الترتيب: يتشغّل بعد 07 (أو أي وقت بعد سكيما الأخطاء). رقمه 08.
-- ملف واحد، تغيير واحد: دالة قراءة واحدة.
--
-- ليه: جدول الفروع جوه تقرير الأخطاء كان بيتجمع من الصفوف المعروضة (٣٠٠ كحد
-- أقصى)، فلو المطابق أكتر الأعداد كانت أقل من الحقيقة. الدالة دي بترجع نفس
-- التجميع بـ group by على كل الصفوف المطابقة، بنفس فلاتر الشاشة.
-- ============================================================

create or replace function public.alfa_error_branch_summary(
  p_from    timestamptz default null,   -- بداية الفترة (فجر القاهرة) أو null
  p_to      timestamptz default null,   -- نهاية الفترة (آخر اليوم بتوقيت القاهرة) أو null
  p_branch  text        default null,   -- اسم الفرع أو كوده، أو null
  p_search  text        default null,   -- نص البحث زي خانة البحث في الشاشة
  p_status  text        default null,   -- 'open' أو 'resolved' أو null لكل الحالات
  p_own     boolean     default false,  -- true = سجلات المستخدم الحالي بس
  p_archived boolean    default false   -- false = استبعد المؤرشف زي الشاشة
) returns table (
  br_name     text,
  br_total    bigint,
  br_open     bigint,
  br_resolved bigint
)
language sql
stable
set search_path = public, pg_temp
as $$
  with base as (
    select
      coalesce(nullif(btrim(e.branch), ''), '-') as branch_name,
      coalesce(e.is_resolved, false)             as is_resolved
    from public.transfer_errors e
    where (p_from   is null or e.created_at >= p_from)
      and (p_to     is null or e.created_at <= p_to)
      and (p_own    is not true or e.created_by = auth.uid())
      and (p_archived is true or coalesce(e.is_archived, false) = false)
      and (
        p_branch is null or btrim(p_branch) = ''
        or btrim(e.branch) = btrim(p_branch)
        or (e.branch_code is not null and btrim(p_branch) ~ '^[0-9]+$' and e.branch_code = btrim(p_branch)::int)
      )
      and (
        p_status is null or p_status = ''
        or (p_status = 'resolved' and coalesce(e.is_resolved, false))
        or (p_status = 'open'     and not coalesce(e.is_resolved, false))
      )
      and (
        p_search is null or btrim(p_search) = ''
        /* نفس الخمس أعمدة اللي الشاشة بتدوّر فيها، ونفس تنضيف النص:
           [%,()] بتتحول مسافة، وبعدها trim، وبعدها ilike. */
        or concat_ws(' ', e.acc_n, e.patient_name, e.branch, e.mistake, e.contract)
           ilike '%' || btrim(regexp_replace(btrim(p_search), '[%,()]', ' ', 'g')) || '%'
      )
  )
  select
    b.branch_name          as br_name,
    count(*)               as br_total,
    count(*) filter (where not b.is_resolved) as br_open,
    count(*) filter (where b.is_resolved)     as br_resolved
  from base b
  group by b.branch_name
  order by count(*) desc, b.branch_name asc;
$$;

revoke all on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) from public;
revoke all on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) from anon;
grant execute on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) to authenticated;

comment on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) is
  'v219 — ملخص أخطاء الفروع بـ group by على كل الصفوف المطابقة، بصلاحيات المستخدم نفسه (RLS شغالة).';

-- ============================================================
-- سكربت التحقق — شغّله بعد الإنشاء. لازم يرجّع صف واحد:
--   exists = true، و same_numbers = true
-- نفس الاستعلام بيتحسب مرتين: مرة من الدالة، ومرة بـ group by مباشر على
-- الجدول. لو الرقمين متساويين يبقى الدالة بتشوف نفس الصفوف بالظبط.
-- (شغّله بحساب مدير عشان يشوف كل الصفوف؛ وبحساب مراجع عادي لازم يرجّع
--  أرقام أقل أو صفر لو مفيش عنده صلاحية رؤية الكل — وده هو المطلوب.)
-- ============================================================

with fn as (
  select coalesce(sum(br_total), 0)::bigint as total
  from public.alfa_error_branch_summary(null, null, null, null, null, false, false)
),
direct as (
  select count(*)::bigint as total
  from public.transfer_errors e
  where coalesce(e.is_archived, false) = false
)
select
  exists (
    select 1 from pg_proc
    where proname = 'alfa_error_branch_summary'
      and pronamespace = 'public'::regnamespace
  ) as exists,
  (select total from fn) = (select total from direct) as same_numbers,
  (select total from fn) as summary_total,
  (select total from direct) as direct_total;
