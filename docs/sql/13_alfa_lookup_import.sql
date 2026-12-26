-- ============================================================
-- 13 — استيراد القوائم المرجعية في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص مستخدم مفعّل، ونفس شرط شاشة
-- الاستيراد بالحرف: مدير نظام نشط، أو صلاحية errors.manage_types لقائمة
-- أنواع الأخطاء بس. قائمة الجداول ثابتة، ومفيش أسماء أعمدة جاية من العميل.
--
-- اللي بيعمله نفس اللي الكود بيعمله النهاردة لكل صف، في معاملة واحدة:
--   insert  → صف جديد (نفس أعمدة الاستيراد)
--   rename  → تحديث اسم فرع موجود (id + branch_name) — ده اللي الكود بيعمله فعلًا
--   restore → إرجاع عنصر كان معطّل (id + is_active = true، واسم جديد للفرع لو جه)
-- يا كل الصفوف يا مفيش. مفتاح تكرار بيمنع تنفيذ نفس الدفعة مرتين.
-- ============================================================

create or replace function public.alfa_lookup_import(
  p_idem uuid,
  p_ops  jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_existing jsonb;
  v_item    jsonb;
  v_table   text;
  v_action  text;
  v_id      bigint;
  v_cols    text;
  v_row     jsonb;
  v_count   integer := 0;
  v_ids     bigint[] := '{}';
  v_tables  text[] := array['branches','contracts','exception_authorities','relations_reps','error_catalog'];
begin
  if v_uid is null then raise exception 'لازم تسجيل دخول'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_active, true)) then
    raise exception 'المستخدم غير مفعّل';
  end if;
  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_ops is null or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) = 0 then
    raise exception 'مفيش صفوف للاستيراد';
  end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* تحقق كامل قبل أي كتابة */
  for v_item in select * from jsonb_array_elements(p_ops) loop
    v_table := v_item->>'table';
    v_action := coalesce(v_item->>'action', 'insert');
    if v_table is null or not (v_table = any(v_tables)) then
      raise exception 'جدول غير مسموح: %', coalesce(v_table, '(فاضي)');
    end if;
    if v_action not in ('insert','rename','restore') then
      raise exception 'نوع عملية غير معروف: %', v_action;
    end if;
    if v_action = 'insert' and (v_item->'row') is null then
      raise exception 'صف إدخال من غير بيانات';
    end if;
    if v_action = 'rename' and v_table <> 'branches' then
      raise exception 'تعديل الاسم متاح للفروع بس';
    end if;
    if v_action in ('rename','restore') and coalesce(v_item->>'id', '') = '' then
      raise exception 'عملية % من غير معرّف', v_action;
    end if;
    /* نفس شرط سياسات الجداول دي: is_active_admin() OR has_permission('lookups.manage') */
    if not (public.is_active_admin() or public.has_permission('lookups.manage')) then
      raise exception 'ليس لديك صلاحية استيراد عناصر لهذه القائمة';
    end if;
  end loop;

  for v_item in select * from jsonb_array_elements(p_ops) loop
    v_table  := v_item->>'table';
    v_action := coalesce(v_item->>'action', 'insert');

    if v_action = 'insert' then
      v_row := v_item->'row';
      select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
      from (select distinct k.key from jsonb_object_keys(v_row) k(key)) keys
      join information_schema.columns c
        on c.table_schema = 'public' and c.table_name = v_table and c.column_name = keys.key;
      if v_cols is null or v_cols = '' then raise exception 'صف بدون أعمدة معروفة في %', v_table; end if;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id',
                     v_table, v_cols, v_cols, v_table)
        into v_id using v_row;
      v_ids := v_ids || v_id;
      v_count := v_count + 1;

    elsif v_action = 'rename' then
      /* الفروع بس — العمود branch_name. مفيش updated_at في الجداول دي. */
      v_id := (v_item->>'id')::bigint;
      update public.branches set branch_name = (v_item->>'value') where id = v_id;
      v_count := v_count + 1;

    else  /* restore */
      v_id := (v_item->>'id')::bigint;
      if v_table = 'branches' and coalesce(v_item->>'new_name', '') <> '' then
        update public.branches set is_active = true, branch_name = (v_item->>'new_name') where id = v_id;
      else
        execute format('update public.%I set is_active = true where id = $1', v_table) using v_id;
      end if;
      v_count := v_count + 1;
    end if;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'lookup_import', jsonb_build_object('applied', v_count, 'ids', to_jsonb(v_ids)))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('applied', v_count, 'ids', to_jsonb(v_ids), 'duplicate', false);
end;
$$;

revoke all on function public.alfa_lookup_import(uuid, jsonb) from public;
revoke all on function public.alfa_lookup_import(uuid, jsonb) from anon;
grant execute on function public.alfa_lookup_import(uuid, jsonb) to authenticated;
