-- ============================================================
-- 10 — «أضف إلى أخطاء الفروع»: كل الكودات في عملية واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية إضافة
-- الأخطاء (errors.add) زي الشاشة. إدخال بس، ومابيلمسش أي سياسة ولا صلاحية.
--
-- المشكلة اللي بيحلها: قبل كده كل سطر بيتكتب بنداء منفصل، فلو النص فشل،
-- نص الدفعة يتحفظ والباقي لأ، والمستخدم ميعرفش إيه اللي اتحفظ.
-- دلوقتي: يا كلهم يا مفيش، ومفتاح تكرار بيمنع إضافة نفس الدفعة مرتين.
--
-- p_rows: مصفوفة صفوف بنفس أعمدة transfer_errors اللي الشاشة بتبعتها.
-- الصفوف الناقصة (من غير acc_n أو branch أو mistake أو contract) بتترفض
-- كلها قبل أي إدخال، وبنرجّع سبب واضح.
-- ============================================================

create or replace function public.alfa_errors_bulk_add(
  p_idem uuid,
  p_rows jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_existing jsonb;
  v_item     jsonb;
  v_bad      integer := 0;
  v_count    integer := 0;
  v_ids      bigint[] := '{}';
  v_id       bigint;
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

  if not public.has_permission('errors.add') then
    raise exception 'ليس لديك صلاحية إضافة أخطاء';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'مفيش صفوف للإضافة'; end if;
  if jsonb_array_length(p_rows) = 0 then raise exception 'مفيش صفوف للإضافة'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* تحقق كامل قبل أي كتابة: لو صف واحد ناقص، مفيش حاجة بتتحفظ */
  select count(*) into v_bad
  from jsonb_array_elements(p_rows) r
  where coalesce(btrim(r->>'acc_n'), '') = ''
     or coalesce(btrim(r->>'branch'), '') = ''
     or coalesce(btrim(r->>'mistake'), '') = ''
     or coalesce(btrim(r->>'contract'), '') = '';

  if v_bad > 0 then
    raise exception 'فيه % سطر ناقص (كود أو فرع أو نوع خطأ أو شركة) — مفيش أي سطر اتحفظ', v_bad;
  end if;

  for v_item in select * from jsonb_array_elements(p_rows) loop
    insert into public.transfer_errors (
      transfer_id, is_manual_entry, branch_code, branch, acc_n, patient_name, contract,
      mistake, notes, code_year, code_month, is_resolved, created_by, created_at,
      updated_by, updated_at, is_archived, error_catalog_id, contract_id
    ) values (
      nullif(v_item->>'transfer_id', '')::bigint,
      coalesce((v_item->>'is_manual_entry')::boolean, false),
      nullif(v_item->>'branch_code', '')::int,
      v_item->>'branch',
      btrim(v_item->>'acc_n'),
      nullif(v_item->>'patient_name', ''),
      btrim(v_item->>'contract'),
      btrim(v_item->>'mistake'),
      nullif(v_item->>'notes', ''),
      nullif(v_item->>'code_year', '')::int,
      nullif(v_item->>'code_month', '')::int,
      coalesce((v_item->>'is_resolved')::boolean, false),
      v_uid,
      coalesce(nullif(v_item->>'created_at', '')::timestamptz, now()),
      v_uid,
      now(),
      false,
      nullif(v_item->>'error_catalog_id', '')::int,
      nullif(v_item->>'contract_id', '')::int
    )
    returning id into v_id;

    v_ids := v_ids || v_id;
    v_count := v_count + 1;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'errors_bulk_add', jsonb_build_object('inserted', v_count, 'ids', to_jsonb(v_ids)))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('inserted', v_count, 'ids', to_jsonb(v_ids), 'duplicate', false);
end;
$$;

revoke all on function public.alfa_errors_bulk_add(uuid, jsonb) from public;
revoke all on function public.alfa_errors_bulk_add(uuid, jsonb) from anon;
grant execute on function public.alfa_errors_bulk_add(uuid, jsonb) to authenticated;

comment on function public.alfa_errors_bulk_add(uuid, jsonb) is
  'v225 — إضافة دفعة أخطاء فروع في معاملة واحدة (كلهم أو مفيش)، بمفتاح تكرار.';
