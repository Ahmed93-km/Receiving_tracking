-- ============================================================
-- 14 — قفل سطور الحالة اللي الكود سابها، في معاملة واحدة (v227)
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل، وبنفس الصلاحيات اللي
-- التطبيق بيطلبها للحركة نفسها: transfer.resolve_pending (تغيير حالة كود معلق)
-- أو dispatch.create (الإنزال). مابيلمسش أي سياسة RLS ولا صلاحية موجودة،
-- ومابيحذفش أي صف ومابيأرشفش أي صف.
--
-- المشكلة اللي بيحلها: تغيير حالة التحويل كان بيكتب الحالة الجديدة ويسيب سطر
-- الحالة القديمة مفتوح (سجل خطأ / ملف علاقات)، والإنزال من شاشة الإنزال مكانش
-- بيقفل الخطأ خالص. فالنتيجة كود واحد في قايمتين، وواحدة فيهم بتقول حالة مش
-- حالته (سطر استثناء مكتوب عليه «معلق خطأ»).
--
-- p_keep — الحالة اللي الكود عليها بعد الحركة:
--   pending_error | pending_relations | accepted_exception | delivered_to_sorting
--   | cancelled   = تغيير حالة
--   none          = إنزال (مفيش حالة نشطة: الكود نزل للفرع)
--
-- اللي بيتقفل:
--   سجل الخطأ    → is_resolved = true لما الكود يسيب «معلق خطأ»
--                  (استثناء مقصود: «مستلم صحيح» — قاعدته في v187 إن الاستلام
--                   يقفل الأنواع اللي الاستلام بيرد عليها بس، وده في مسار الاستلام)
--   ملف العلاقات → case_status = 'received_for_sorting' لما الكود يسيب «معلق علاقات»
--                  (مش في حالة الإنزال: التريجر بيحوّل التحويل لـ«مستلم صحيح»
--                   لما ملف العلاقات يتقفل، والكود المتنزل للفرع مش مستلم صحيح)
--   سطر الاستثناء → مش بيتلمس. الأرشفة بزرار وبسبب، والسطر بيخرج من قايمة
--                  «المفتوح» في الواجهة لأنه مش حالة الكود خلاص.
-- ============================================================

create or replace function public.alfa_code_settle(
  p_idem    uuid,
  p_barcode text,
  p_keep    text,
  p_reason  text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_code     text := nullif(btrim(p_barcode), '');
  v_keep     text := lower(coalesce(nullif(btrim(p_keep), ''), 'none'));
  v_reason   text := coalesce(nullif(btrim(p_reason), ''), 'أُغلق لأن حالة الكود اتغيّرت');
  v_existing jsonb;
  v_err      integer := 0;
  v_rel      integer := 0;
  v_now      timestamptz := now();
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

  if not (public.has_permission('transfer.resolve_pending') or public.has_permission('dispatch.create')) then
    raise exception 'ليست لديك صلاحية تعديل حالة التحويل';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if v_code is null then raise exception 'كود التحويل مطلوب'; end if;
  if v_keep not in ('pending_error','pending_relations','accepted_exception',
                    'delivered_to_sorting','cancelled','none') then
    raise exception 'حالة غير معروفة: %', v_keep;
  end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* سجل الخطأ */
  if v_keep not in ('pending_error', 'delivered_to_sorting') then
    update public.transfer_errors
       set is_resolved = true,
           resolved_at = coalesce(resolved_at, v_now),
           updated_by  = v_uid,
           updated_at  = v_now
     where acc_n = v_code
       and coalesce(is_resolved, false) = false
       and coalesce(is_archived, false) = false;
    get diagnostics v_err = row_count;
  end if;

  /* ملف العلاقات */
  if v_keep not in ('pending_relations', 'none') then
    update public.relations_cases
       set case_status = 'received_for_sorting',
           received_at = coalesce(received_at, v_now),
           received_by = coalesce(received_by, v_uid),
           resolution_notes = coalesce(nullif(resolution_notes, ''), v_reason),
           updated_by  = v_uid,
           updated_at  = v_now
     where barcode_full = v_code
       and coalesce(case_status, 'pending') <> 'received_for_sorting'
       and coalesce(is_archived, false) = false;
    get diagnostics v_rel = row_count;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'code_settle',
          jsonb_build_object('closed_errors', v_err, 'closed_relations', v_rel, 'keep', v_keep))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('closed_errors', v_err, 'closed_relations', v_rel,
                            'keep', v_keep, 'duplicate', false);
end;
$$;

revoke all on function public.alfa_code_settle(uuid, text, text, text) from public;
revoke all on function public.alfa_code_settle(uuid, text, text, text) from anon;
grant execute on function public.alfa_code_settle(uuid, text, text, text) to authenticated;

comment on function public.alfa_code_settle(uuid, text, text, text) is
  'v227 — قفل سطور الحالة اللي الكود سابها (سجل الخطأ / ملف العلاقات) في معاملة واحدة، بمفتاح تكرار.';

-- ============================================================
-- التحقق بعد التشغيل (اختياري، قراءة بس):
--   select proname, prosecdef from pg_proc where proname = 'alfa_code_settle';
--   -- لازم يطلع صف واحد و prosecdef = true
-- ============================================================
