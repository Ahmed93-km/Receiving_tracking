-- ============================================================
-- 07 — دالة تسجيل الأعداد وقت رفع ملف Work amount (v212، سكربت 3 من 3)
-- الأمان: أيوه — SECURITY DEFINER، والتنفيذ للمسجّلين بس، وإدخال بس.
-- الدالة مابتقراش ولا بترجّع أي بيانات من الجدول، فالمستخدم العادي يقدر
-- يسجّل أعداد الفرع اللي رفعه من غير ما يشوف أرقام الفروع التانية.
--
-- القيم بتتظبط هنا: أعداد سالبة بتتحول لصفر، والتكرار بيتلغي بالـ fingerprint.
-- نفس السكربت اللي اتشغّل على القاعدة الحالية — من غير أي تغيير في المنطق.
-- ============================================================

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
      (branch_code, work_day, cash_count, ajel_count, file_name, fingerprint, created_by)
    values (
      left(v_item->>'branch_code', 12),
      (v_item->>'work_day')::date,
      greatest(0, coalesce((v_item->>'cash_count')::int, 0)),
      greatest(0, coalesce((v_item->>'ajel_count')::int, 0)),
      left(coalesce(v_item->>'file_name', ''), 200),
      left(v_item->>'fingerprint', 200),
      v_uid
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
