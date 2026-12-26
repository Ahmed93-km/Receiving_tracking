-- ============================================================
-- 12 — تصحيح الافتراضي في 02 (entry_method)
-- الأمان: لا — نفس دالة 02 بالحرف، التغيير الوحيد إن الافتراضي بقى 'barcode'
-- بدل 'يدوي' عشان يطابق transfers_entry_method_check. مفيش أي صلاحية ولا سياسة
-- بتتغيّر، ومفيش أي سلوك تاني بيختلف.
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل، وإدخال بس.
-- مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده الواجهة كانت بتكتب صف التحويل، وبعده في
-- كتابة تانية منفصلة بتكتب سجل العلاقات أو الاستثناء. لو التانية فشلت،
-- التحويل يفضل «معلق علاقات» من غير سجل علاقات (أو «مقبول كاستثناء»
-- من غير سجل استثناء). الدالة دي بتعمل الاتنين في معاملة واحدة.
--
-- p_child: null أو {"kind":"relations", ...} أو {"kind":"exception", ...}
-- p_idem : مفتاح التكرار من الواجهة. نفس المفتاح = نفس النتيجة، مفيش تكرار.
-- ============================================================

create or replace function public.alfa_receive_atomic(
  p_idem     uuid,
  p_transfer jsonb,
  p_child    jsonb default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_id       bigint;
  v_child_id bigint;
  v_existing jsonb;
  v_kind     text := coalesce(p_child->>'kind', '');
  v_status   text := coalesce(p_transfer->>'status', 'pending_relations');
  v_code     text := nullif(btrim(p_transfer->>'barcode_full'), '');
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

  /* نفس مفتاح الصلاحية اللي الواجهة بتطلبه قبل الاستلام (transfer.receive).
     القاعدة هي اللي بتحكم، مش الشاشة. */
  if not public.has_permission('transfer.receive') then
    raise exception 'ليس لديك صلاحية تسجيل استلام تحويل';
  end if;

  if p_idem is null then
    raise exception 'مفتاح التكرار مطلوب';
  end if;

  if v_code is null then
    raise exception 'كود التحويل مطلوب';
  end if;

  if v_status not in ('delivered_to_sorting', 'pending_relations', 'accepted_exception', 'pending_error', 'cancelled') then
    raise exception 'حالة الاستلام غير مسموحة: %', v_status;
  end if;

  if v_status = 'pending_relations' and v_kind is distinct from 'relations' then
    raise exception 'حالة «معلق علاقات» لازم معاها سجل علاقات في نفس المعاملة';
  end if;

  if v_status = 'accepted_exception' and v_kind is distinct from 'exception' then
    raise exception 'حالة «مقبول كاستثناء» لازم معاها سجل استثناء في نفس المعاملة';
  end if;

  /* إعادة المحاولة بنفس المفتاح: نرجّع نفس النتيجة من غير تنفيذ تاني */
  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  insert into public.transfers (
    barcode_full, entry_method, branch_code, branch_name, code_year, code_month, sequence_no,
    status, relations_rep_name, relations_notes, exception_granted_by, exception_notes,
    received_by, received_at, delivered_to_sorting_by, delivered_to_sorting_at,
    updated_by, updated_at, is_archived, receipt_notes, patient_name, contract
  ) values (
    v_code,
    coalesce(nullif(p_transfer->>'entry_method', ''), 'barcode'),
    nullif(p_transfer->>'branch_code', '')::int,
    p_transfer->>'branch_name',
    nullif(p_transfer->>'code_year', '')::int,
    nullif(p_transfer->>'code_month', '')::int,
    p_transfer->>'sequence_no',
    v_status,
    nullif(p_transfer->>'relations_rep_name', ''),
    nullif(p_transfer->>'relations_notes', ''),
    nullif(p_transfer->>'exception_granted_by', ''),
    nullif(p_transfer->>'exception_notes', ''),
    v_uid,
    coalesce(nullif(p_transfer->>'received_at', '')::timestamptz, now()),
    nullif(p_transfer->>'delivered_to_sorting_by', '')::uuid,
    nullif(p_transfer->>'delivered_to_sorting_at', '')::timestamptz,
    v_uid,
    now(),
    coalesce((p_transfer->>'is_archived')::boolean, false),
    nullif(p_transfer->>'receipt_notes', ''),
    nullif(p_transfer->>'patient_name', ''),
    nullif(p_transfer->>'contract', '')
  )
  returning id into v_id;

  if v_kind = 'relations' then
    insert into public.relations_cases (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      rep_id, rep_name, follow_up_notes, case_status, opened_by, opened_at,
      is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'rep_id', '')::int,
      coalesce(nullif(p_child->>'rep_name', ''), 'غير محدد'),
      nullif(p_child->>'follow_up_notes', ''),
      coalesce(nullif(p_child->>'case_status', ''), 'pending'),
      v_uid,
      coalesce(nullif(p_child->>'opened_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  elsif v_kind = 'exception' then
    insert into public.transfer_exceptions (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      granted_by_id, granted_by_name, internal_responsible_name, exception_notes,
      approved_by, approved_at, is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'granted_by_id', '')::int,
      coalesce(nullif(p_child->>'granted_by_name', ''), 'غير محدد'),
      nullif(p_child->>'internal_responsible_name', ''),
      nullif(p_child->>'exception_notes', ''),
      v_uid,
      coalesce(nullif(p_child->>'approved_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'receive', jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id, 'duplicate', false);

exception
  when unique_violation then
    raise exception 'الكود مسجل بالفعل' using errcode = '23505';
end;
$$;

revoke all on function public.alfa_receive_atomic(uuid, jsonb, jsonb) from public;
grant execute on function public.alfa_receive_atomic(uuid, jsonb, jsonb) to authenticated;

comment on function public.alfa_receive_atomic(uuid, jsonb, jsonb) is
  'v217 — استلام تحويل وسجل العلاقات/الاستثناء في معاملة واحدة، مع مفتاح تكرار.';
