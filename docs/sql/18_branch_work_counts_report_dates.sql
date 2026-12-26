-- ============================================================
-- 18 — تاريخين لأعداد حجم العمل: تاريخ التقرير + تاريخ الرفع (v232)
-- الأمان: لا — مفيش صلاحية جديدة ومفيش توسيع. عمودين جداد بيقبلوا NULL،
-- ودالة التسجيل هي اللي بتكتبهم بنفس صلاحياتها الحالية.
--
-- ليه: الشاشة كانت بتعرض تاريخ واحد بس، وأحمد طلب الاتنين مع بعض:
--   report_month = شهر التقرير، من فترة الأكواد (YYMM) → 'YYYY-MM'
--   upload_day   = يوم رفع الملف، بتوقيت القاهرة → date
--
-- مفيش أي صف موجود بيتغيّر: العمودين بيتضافوا NULL، فالصفوف القديمة
-- (بصمة wv1) بتفضل زي ما هي بالتاريخ اللي كان فيها.
--
-- ليه الملف ده فيه الجزئين مع بعض: الدالة بتقرا العمودين الجداد، فلو
-- اتشغّلوا في ملفين منفصلين وحصل ترتيب غلط (الدالة قبل الأعمدة) التسجيل
-- يفشل. ملف واحد بترتيب من فوق لتحت = مفيش نافذة غلط.
-- ============================================================

-- (١) العمودين الجداد — NULL للصفوف القديمة، ومفيش أي تعديل على صف موجود
alter table public.branch_work_counts
  add column if not exists report_month text,
  add column if not exists upload_day   date;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'branch_work_counts_report_month_check'
      and conrelid = 'public.branch_work_counts'::regclass
  ) then
    alter table public.branch_work_counts
      add constraint branch_work_counts_report_month_check
      check (report_month is null or report_month ~ '^[0-9]{4}-[0-9]{2}$');
  end if;
end $$;

comment on column public.branch_work_counts.report_month is
  'v232 — شهر التقرير من فترة الأكواد (YYMM) بصيغة YYYY-MM. NULL لو الفترة مش مقروءة.';
comment on column public.branch_work_counts.upload_day is
  'v232 — يوم رفع الملف بتوقيت القاهرة. NULL للصفوف اللي اتسجلت قبل v232.';

create index if not exists branch_work_counts_report_month_idx
  on public.branch_work_counts (report_month);

-- (٢) نفس دالة 07 بالحرف + العمودين الجداد.
--     القديم اللي مش بيبعت الحقلين لسه شغال: القيم بتتحول NULL.
create or replace function public.alfa_work_volume_add(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_item     jsonb;
  v_inserted integer := 0;
begin
  if v_uid is null then
    raise exception 'لازم تسجيل دخول';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and coalesce(p.is_active, true)
  ) then
    raise exception 'المستخدم غير مفعّل';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return 0;
  end if;

  for v_item in select * from jsonb_array_elements(p_rows) loop
    continue when coalesce(v_item->>'fingerprint', '') = '';
    continue when coalesce(v_item->>'branch_code', '') = '';
    continue when coalesce(v_item->>'work_day', '') !~ '^\d{4}-\d{2}-\d{2}$';

    insert into public.branch_work_counts
      (branch_code, work_day, cash_count, ajel_count, file_name, fingerprint, created_by,
       report_month, upload_day)
    values (
      left(v_item->>'branch_code', 12),
      (v_item->>'work_day')::date,
      greatest(0, coalesce((v_item->>'cash_count')::int, 0)),
      greatest(0, coalesce((v_item->>'ajel_count')::int, 0)),
      left(coalesce(v_item->>'file_name', ''), 200),
      left(v_item->>'fingerprint', 200),
      v_uid,
      case when coalesce(v_item->>'report_month', '') ~ '^\d{4}-\d{2}$'
           then left(v_item->>'report_month', 7) else null end,
      case when coalesce(v_item->>'upload_day', '') ~ '^\d{4}-\d{2}-\d{2}$'
           then (v_item->>'upload_day')::date else null end
    )
    on conflict (fingerprint) do nothing;

    if found then
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return v_inserted;
end;
$$;

revoke all on function public.alfa_work_volume_add(jsonb) from public;
revoke all on function public.alfa_work_volume_add(jsonb) from anon;
grant execute on function public.alfa_work_volume_add(jsonb) to authenticated;

-- ============================================================
-- التحقق بعد التشغيل (قراءة بس):
--
--   select column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema = 'public' and table_name = 'branch_work_counts'
--     and column_name in ('report_month', 'upload_day');
--   -- لازم يرجّع صفين: text / date
--
--   select branch_code, work_day, report_month, upload_day, fingerprint
--   from public.branch_work_counts order by id desc limit 10;
--   -- الصفوف القديمة: report_month و upload_day فاضيين (NULL) وبصمتها wv1
--   -- الصفوف الجديدة بعد v232: التاريخين موجودين وبصمتها wv2
-- ============================================================
