-- ============================================================
-- 20 — نوع عمل الخطأ (نقدي / آجل) ونسبة الأخطاء من حجم العمل
-- الأمان: لا — مابيوسّعش أي صلاحية ومابيلمسش أي سياسة RLS.
--   * العمود الجديد بقيد check، وبيتسجّل يدويًا من شاشة الخطأ.
--   * الدالة SECURITY INVOKER (الوضع الافتراضي)، يعني سياسات
--     transfer_errors و branch_work_counts شغالة عليها زي ما هي:
--     اللي مش من حقه يشوف صف مش هيشوفه في النسبة كمان.
--   * قراءة بس. مفيش كتابة ومفيش تعديل بيانات موجودة.
-- الترتيب: شغّله بعد 08 (بيستخدم نفس فلاتر ملخص الفروع) وبعد 05
--   (جدول أعداد حجم العمل). آمن لو اتشغّل أكتر من مرة.
-- ============================================================

-- ١) عمود نوع العمل. القيم: 'cash' نقدي، 'ajel' آجل، null = غير محدد.
alter table public.transfer_errors
  add column if not exists work_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'transfer_errors_work_type_check'
      and conrelid = 'public.transfer_errors'::regclass
  ) then
    alter table public.transfer_errors
      add constraint transfer_errors_work_type_check
      check (work_type is null or work_type in ('cash', 'ajel'));
  end if;
end $$;

comment on column public.transfer_errors.work_type is
  'v239 — نوع عمل الكود اللي عليه الخطأ: cash نقدي، ajel آجل، null = غير محدد (السجلات القديمة قبل السكربت 20).';

-- فهرس للنسبة: فرع + نوع + تاريخ
create index if not exists idx_transfer_errors_work_type
  on public.transfer_errors (branch_code, work_type, created_at desc);

-- ============================================================
-- ٢) نسبة الأخطاء لكل فرع من حجم عمله، بنفس فلاتر الشاشة
--    الأخطاء: transfer_errors بنفس فلاتر الدالة 08 (فترة/فرع/بحث/حالة/ملكية/مؤرشف)
--    الحجم  : branch_work_counts على work_day داخل نفس الفترة، بنفس الفرع
--    النسبة null لو الحجم صفر أو مش موجود (الشاشة بتكتب «—»)
-- ============================================================
create or replace function public.alfa_error_rate_by_branch(
  p_from     timestamptz default null,
  p_to       timestamptz default null,
  p_branch   text        default null,
  p_search   text        default null,
  p_status   text        default null,
  p_own      boolean     default false,
  p_archived boolean     default false
) returns table (
  br_name        text,
  br_total       bigint,
  br_cash        bigint,
  br_ajel        bigint,
  br_unknown     bigint,
  vol_cash       bigint,
  vol_ajel       bigint,
  vol_total      bigint,
  rate_total     numeric,
  rate_cash      numeric,
  rate_ajel      numeric
)
language sql
stable
set search_path = public, pg_temp
as $$
  with errs as (
    select
      coalesce(nullif(btrim(e.branch), ''), '-')  as branch_name,
      btrim(coalesce(e.branch_code::text, ''))    as branch_code,
      e.work_type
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
        or concat_ws(' ', e.acc_n, e.patient_name, e.branch, e.mistake, e.contract)
           ilike '%' || btrim(regexp_replace(btrim(p_search), '[%,()]', ' ', 'g')) || '%'
      )
  ),
  err_by_branch as (
    select
      branch_name,
      branch_code,
      count(*)                                                  as total,
      count(*) filter (where work_type = 'cash')                as cash,
      count(*) filter (where work_type = 'ajel')                as ajel,
      count(*) filter (where work_type is null)                 as unknown
    from errs
    group by branch_name, branch_code
  ),
  vol as (
    select
      btrim(w.branch_code)                                      as branch_code,
      sum(coalesce(w.cash_count, 0))::bigint                    as vol_cash,
      sum(coalesce(w.ajel_count, 0))::bigint                    as vol_ajel
    from public.branch_work_counts w
    where (p_from is null or w.work_day >= (p_from at time zone 'Africa/Cairo')::date)
      and (p_to   is null or w.work_day <= (p_to   at time zone 'Africa/Cairo')::date)
    group by btrim(w.branch_code)
  )
  select
    e.branch_name,
    e.total,
    e.cash,
    e.ajel,
    e.unknown,
    coalesce(v.vol_cash, 0)                                     as vol_cash,
    coalesce(v.vol_ajel, 0)                                     as vol_ajel,
    coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0)           as vol_total,
    /* النسبة % بمنزلة عشرية واحدة. null لو الحجم صفر أو مش موجود */
    case when coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0) > 0
      then round(e.total::numeric * 100 / (coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0)), 1)
      else null end                                             as rate_total,
    case when coalesce(v.vol_cash, 0) > 0
      then round(e.cash::numeric * 100 / v.vol_cash, 1)
      else null end                                             as rate_cash,
    case when coalesce(v.vol_ajel, 0) > 0
      then round(e.ajel::numeric * 100 / v.vol_ajel, 1)
      else null end                                             as rate_ajel
  from err_by_branch e
  left join vol v on v.branch_code = e.branch_code
  order by e.total desc, e.branch_name asc;
$$;

revoke all on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) from public;
revoke all on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) from anon;
grant execute on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) to authenticated;

comment on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) is
  'v239 — أخطاء كل فرع مقسومة نقدي/آجل/غير محدد، وحجم عمله في نفس الفترة، والنسب المئوية. قراءة بس بصلاحيات اللي بيناديها.';

-- ============================================================
-- سكربت التحقق — شغّله بعد الإنشاء. لازم يرجّع صف واحد:
--   col_ok = true (العمود موجود)، fn_ok = true (الدالة موجودة)،
--   same_numbers = true (إجمالي الأخطاء زي الدالة 08 لنفس الفلاتر)
-- ============================================================
with chk as (
  select
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'transfer_errors' and column_name = 'work_type'
    ) as col_ok,
    exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'alfa_error_rate_by_branch'
    ) as fn_ok
),
a as (select coalesce(sum(br_total), 0) as t from public.alfa_error_rate_by_branch()),
b as (select coalesce(sum(br_total), 0) as t from public.alfa_error_branch_summary())
select chk.col_ok, chk.fn_ok, (a.t = b.t) as same_numbers
from chk, a, b;
