-- ============================================================
-- 03 — إنزال خطأ إلى فرع + قفل سجل الخطأ في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الإنزال
-- (dispatch.create). مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده الواجهة كانت بتضيف صف branch_dispatches،
-- وبعده في كتابة تانية بتقفل transfer_errors. لو التانية فشلت، الحركة
-- تتسجل والخطأ يفضل مفتوح (أو العكس لو الترتيب اتغيّر).
--
-- لو فيه إنزال مطابق موجود بالفعل (نفس الكود ونفس الفرع المستهدف)، الدالة
-- مابتضيفش واحد تاني — بتقفل الخطأ وترجّع نفس الإنزال، زي ما الواجهة بتعمل.
-- ============================================================

create or replace function public.alfa_error_dispatch(
  p_idem     uuid,
  p_error_id bigint,
  p_dispatch jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_existing  jsonb;
  v_dispatch  bigint;
  v_code      text := nullif(btrim(p_dispatch->>'barcode_full'), '');
  v_target    int  := nullif(p_dispatch->>'target_branch_code', '')::int;
  v_reused    boolean := false;
  v_now       timestamptz := now();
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

  if not public.has_permission('dispatch.create') then
    raise exception 'ليس لديك صلاحية إنزال التحويلات';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_error_id is null then raise exception 'سجل الخطأ مطلوب'; end if;
  if v_code is null or v_target is null then raise exception 'بيانات الإنزال ناقصة'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  if not exists (select 1 from public.transfer_errors where id = p_error_id) then
    raise exception 'سجل الخطأ غير موجود';
  end if;

  select id into v_dispatch
  from public.branch_dispatches
  where barcode_full = v_code
    and target_branch_code = v_target
    and coalesce(is_archived, false) = false
  order by id
  limit 1;

  if v_dispatch is not null then
    v_reused := true;
  else
    insert into public.branch_dispatches (
      transfer_id, barcode_full, original_branch_code, original_branch_name,
      target_branch_code, target_branch_name, branch_was_modified,
      dispatched_by, dispatched_at, notes, is_archived, updated_by, updated_at
    ) values (
      nullif(p_dispatch->>'transfer_id', '')::bigint,
      v_code,
      nullif(p_dispatch->>'original_branch_code', '')::int,
      p_dispatch->>'original_branch_name',
      v_target,
      coalesce(nullif(p_dispatch->>'target_branch_name', ''), ''),
      coalesce((p_dispatch->>'branch_was_modified')::boolean, false),
      v_uid,
      coalesce(nullif(p_dispatch->>'dispatched_at', '')::timestamptz, v_now),
      nullif(p_dispatch->>'notes', ''),
      false,
      v_uid,
      v_now
    )
    returning id into v_dispatch;
  end if;

  update public.transfer_errors
     set is_resolved = true,
         resolved_at = coalesce(resolved_at, v_now),
         updated_by  = v_uid,
         updated_at  = v_now
   where id = p_error_id
     and coalesce(is_resolved, false) = false;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'error_dispatch', jsonb_build_object('dispatch_id', v_dispatch, 'reused', v_reused))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('dispatch_id', v_dispatch, 'reused', v_reused, 'duplicate', false);
end;
$$;

revoke all on function public.alfa_error_dispatch(uuid, bigint, jsonb) from public;
grant execute on function public.alfa_error_dispatch(uuid, bigint, jsonb) to authenticated;

comment on function public.alfa_error_dispatch(uuid, bigint, jsonb) is
  'v217 — إنزال خطأ لفرع وقفل سجل الخطأ في معاملة واحدة، مع مفتاح تكرار.';
