-- ============================================================
-- 09 — استلام «مستلم صحيح» + قفل السجلات المفتوحة في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الاستلام
-- (transfer.receive) زي 02 بالظبط، وبيحترم صلاحية archive.add قبل ما يقفل
-- سطر استثناء (نفس شرط الواجهة). مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده التحويل بيتحفظ في كتابة، وبعده ملف العلاقات
-- وسطر الاستثناء وسجل الخطأ بيتقفلوا في كتابات منفصلة. لو واحدة فيهم فشلت،
-- الكود يبقى «مستلم صحيح» وسطر مفتوح وراه.
--
-- p_close: {"relations":true,"exceptions":true,"errors":true,"reason":"..."}
-- p_idem : مفتاح التكرار — نفس المفتاح بيرجّع نفس النتيجة من غير تنفيذ تاني.
-- ============================================================

create or replace function public.alfa_receive_delivered(
  p_idem     uuid,
  p_transfer jsonb,
  p_close    jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_id       bigint;
  v_existing jsonb;
  v_code     text := nullif(btrim(p_transfer->>'barcode_full'), '');
  v_now      timestamptz := now();
  v_reason   text := coalesce(nullif(p_close->>'reason', ''), 'أُغلق مع استلام التحويل كتحويل صحيح');
  v_rel      integer := 0;
  v_exc      integer := 0;
  v_err      integer := 0;
  v_can_arch boolean := false;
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

  if not public.has_permission('transfer.receive') then
    raise exception 'ليس لديك صلاحية تسجيل استلام تحويل';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if v_code is null then raise exception 'كود التحويل مطلوب'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  insert into public.transfers (
    barcode_full, entry_method, branch_code, branch_name, code_year, code_month, sequence_no,
    status, received_by, received_at, delivered_to_sorting_by, delivered_to_sorting_at,
    updated_by, updated_at, is_archived, receipt_notes, patient_name, contract
  ) values (
    v_code,
    coalesce(nullif(p_transfer->>'entry_method', ''), 'barcode'),
    nullif(p_transfer->>'branch_code', '')::int,
    p_transfer->>'branch_name',
    nullif(p_transfer->>'code_year', '')::int,
    nullif(p_transfer->>'code_month', '')::int,
    p_transfer->>'sequence_no',
    'delivered_to_sorting',
    v_uid,
    coalesce(nullif(p_transfer->>'received_at', '')::timestamptz, v_now),
    v_uid,
    v_now,
    v_uid,
    v_now,
    false,
    nullif(p_transfer->>'receipt_notes', ''),
    nullif(p_transfer->>'patient_name', ''),
    nullif(p_transfer->>'contract', '')
  )
  returning id into v_id;

  /* ملف العلاقات المفتوح بيتقفل */
  if coalesce((p_close->>'relations')::boolean, false) then
    update public.relations_cases
       set case_status = 'received_for_sorting',
           received_at = v_now,
           received_by = v_uid,
           resolution_notes = v_reason,
           updated_by = v_uid,
           updated_at = v_now
     where barcode_full = v_code
       and coalesce(case_status, 'pending') <> 'received_for_sorting'
       and coalesce(is_archived, false) = false;
    get diagnostics v_rel = row_count;
  end if;

  /* سطر الاستثناء بيتأرشف — التريجر بيطلب archive.add، فبنتأكد قبلها */
  if coalesce((p_close->>'exceptions')::boolean, false) then
    v_can_arch := public.has_permission('archive.add');
    if v_can_arch then
      update public.transfer_exceptions
         set is_archived = true,
             archive_reason = v_reason || ' — ' || to_char(v_now at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI'),
             updated_by = v_uid,
             updated_at = v_now
       where barcode_full = v_code
         and coalesce(is_archived, false) = false;
      get diagnostics v_exc = row_count;
    end if;
  end if;

  /* سجل الخطأ اللي معناه «الكود ملوش تحويل» بس هو اللي الاستلام بيرد عليه */
  if coalesce((p_close->>'errors')::boolean, false) and public.has_permission('transfer.resolve_pending') then
    update public.transfer_errors
       set is_resolved = true,
           resolved_at = coalesce(resolved_at, v_now),
           updated_by = v_uid,
           updated_at = v_now
     where acc_n = v_code
       and coalesce(is_resolved, false) = false
       and coalesce(is_archived, false) = false
       and btrim(coalesce(mistake, '')) in ('نقدي بدون مستند', 'آجل بدون تحويل');
    get diagnostics v_err = row_count;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'receive_delivered',
          jsonb_build_object('transfer_id', v_id, 'closed_relations', v_rel,
                             'closed_exceptions', v_exc, 'closed_errors', v_err))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('transfer_id', v_id, 'closed_relations', v_rel,
                            'closed_exceptions', v_exc, 'closed_errors', v_err,
                            'duplicate', false);

exception
  when unique_violation then
    raise exception 'الكود مسجل بالفعل' using errcode = '23505';
end;
$$;

revoke all on function public.alfa_receive_delivered(uuid, jsonb, jsonb) from public;
revoke all on function public.alfa_receive_delivered(uuid, jsonb, jsonb) from anon;
grant execute on function public.alfa_receive_delivered(uuid, jsonb, jsonb) to authenticated;

comment on function public.alfa_receive_delivered(uuid, jsonb, jsonb) is
  'v225 — استلام «مستلم صحيح» وقفل ملف العلاقات والاستثناء وسجل الخطأ في معاملة واحدة، بمفتاح تكرار.';
