-- ============================================================
-- 11 — استرداد النسخة الاحتياطية في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الاسترداد
-- (admin.backup_restore) زي الشاشة. إدخال بس، ومابيلمسش أي سياسة ولا صلاحية.
-- الجداول المسموحة ثابتة في الدالة (whitelist)، فمفيش أي اسم جدول جاي من العميل.
--
-- المشكلة اللي بيحلها: قبل كده الاسترداد كان بيكتب جدول ورا جدول في نداءات
-- منفصلة، فلو واحد فشل كان فيه نص استعادة في القاعدة. دلوقتي: يا النسخة كلها
-- بتتحفظ يا مفيش حاجة خالص.
--
-- ملاحظة: الدالة بتضيف صفوف (insert) زي الشاشة الحالية بالظبط، مش بتمسح القديم.
-- ============================================================

create or replace function public.alfa_restore_backup(
  p_idem    uuid,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_existing jsonb;
  v_tables   text[] := array[
    'branches', 'transfers', 'transfer_errors', 'relations_cases',
    'transfer_exceptions', 'branch_dispatches', 'transfer_lifecycle_events', 'audit_logs'
  ];
  v_lookups  text[] := array[
    'contracts', 'exception_authorities', 'relations_reps', 'error_catalog', 'ui_lookup_lists'
  ];
  v_t        text;
  v_n        integer := 0;
  v_total    integer := 0;
  v_item     jsonb;
  v_cols     text;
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

  if not public.has_permission('admin.backup_restore') then
    raise exception 'ليس لديك صلاحية استرداد النسخ الاحتياطية';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'ملف النسخة غير صالح';
  end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* أعمدة صريحة بس: مفاتيح الصفوف اللي في النسخة والموجودة فعلًا في الجدول.
     باقي الأعمدة بتاخد افتراضياتها، فمفيش NULL بيتحط في عمود NOT NULL. */
  foreach v_t in array v_tables loop
    if p_payload ? v_t then
      select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
      from (
        select distinct k.key
        from jsonb_array_elements(coalesce(p_payload->v_t, '[]'::jsonb)) e,
             lateral jsonb_object_keys(e) k(key)
      ) keys
      join information_schema.columns c
        on c.table_schema = 'public' and c.table_name = v_t and c.column_name = keys.key;
      if v_cols is not null and v_cols <> '' then
        execute format(
          'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)',
          v_t, v_cols, v_cols, v_t
        ) using (p_payload->v_t);
        get diagnostics v_n = row_count;
        v_total := v_total + v_n;
      end if;
    end if;
  end loop;

  for v_item in select * from jsonb_array_elements(coalesce(p_payload->'lookups', '[]'::jsonb)) loop
    v_t := v_item->>'table';
    if v_t is null or not (v_t = any(v_lookups)) then
      raise exception 'جدول قوائم غير مسموح: %', coalesce(v_t, '(فاضي)');
    end if;
    select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
    from (select distinct k.key from jsonb_object_keys(coalesce(v_item->'row', '{}'::jsonb)) k(key)) keys
    join information_schema.columns c
      on c.table_schema = 'public' and c.table_name = v_t and c.column_name = keys.key;
    if v_cols is not null and v_cols <> '' then
      execute format(
        'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)',
        v_t, v_cols, v_cols, v_t
      ) using (coalesce(v_item->'row', '{}'::jsonb));
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
    end if;
  end loop;

  /* تسلسل الأرقام يتظبط على أكبر قيمة موجودة، وإلا أول إدخال جديد يصطدم */
  foreach v_t in array v_tables loop
    begin
      execute format(
        'select setval(pg_get_serial_sequence(%L, %L), greatest((select coalesce(max(id), 1) from public.%I), 1), true)',
        'public.' || v_t, 'id', v_t
      );
    exception when others then
      null;  /* الجدول معندوش تسلسل رقمي (معرّفاته uuid) — مفيش حاجة تتظبط */
    end;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'restore_backup', jsonb_build_object('inserted', v_total))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('inserted', v_total, 'duplicate', false);
end;
$$;

revoke all on function public.alfa_restore_backup(uuid, jsonb) from public;
revoke all on function public.alfa_restore_backup(uuid, jsonb) from anon;
grant execute on function public.alfa_restore_backup(uuid, jsonb) to authenticated;

comment on function public.alfa_restore_backup(uuid, jsonb) is
  'v225 — استرداد نسخة احتياطية في معاملة واحدة، بمفتاح تكرار، وجداول مسموحة ثابتة.';
