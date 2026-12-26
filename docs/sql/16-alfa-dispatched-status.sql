-- ============================================================
-- 16 — حالة خامسة: «تم الإنزال للفرع» (dispatched_to_branch) — v228
-- الأمان: مفيش أي صلاحية جديدة ومفيش أي توسيع. الحالة الجديدة محكومة بصلاحية
-- الإنزال الموجودة (dispatch.create)، وبتتطلب حركة إنزال مسجلة على نفس الكود.
-- مفيش أي صف بيتغيّر هنا: السكربت ده بيوسّع القيد ويعيد تعريف تريجر التحويل بس.
--
-- ليه: الإنزال كان بيسجّل الحركة وبس، وحالة التحويل كانت تفضل «معلق خطأ» للأبد،
-- فالكود يفضل مكتوب عليه حالة مش حقيقته بعد ما نزل للفرع.
--
-- ملاحظة: باقي تعريف enforce_transfer_rules زي ما هو بالحرف؛ التغيير الوحيد
-- إضافة dispatch.create في بوابة الصلاحيات، وفرع جديد لحالة الإنزال.
-- ============================================================

-- (١) توسيع قيد الحالات — مفيش حذف ومفيش تغيير لأي قيمة موجودة
alter table public.transfers drop constraint if exists transfers_status_check;
alter table public.transfers add constraint transfers_status_check
  check (status = any (array['delivered_to_sorting'::text, 'accepted_exception'::text,
                             'pending_error'::text, 'pending_relations'::text,
                             'dispatched_to_branch'::text, 'cancelled'::text]));

-- (٢) تريجر التحويل: السماح بالانتقال لـ«تم الإنزال للفرع» من حركة الإنزال
CREATE OR REPLACE FUNCTION public.enforce_transfer_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
 v_actor UUID := COALESCE(auth.uid(),NEW.updated_by,NEW.received_by);
 v_is_pending_to_valid BOOLEAN := FALSE;
 v_today DATE := (now() AT TIME ZONE 'Africa/Cairo')::date;
 v_record_date DATE;
BEGIN
 NEW.updated_at:=now(); NEW.updated_by:=v_actor;

 IF TG_OP='INSERT' THEN
   IF NEW.is_archived THEN
    NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL THEN
        RAISE EXCEPTION 'يجب كتابة سبب الأرشفة';
    END IF;
   END IF;
   IF NEW.received_by IS DISTINCT FROM v_actor AND NOT public.has_permission('admin.users') THEN
     RAISE EXCEPTION 'لا يمكن تسجيل التحويل باسم مستخدم آخر';
   END IF;
   IF NEW.status='accepted_exception' AND
      (nullif(trim(NEW.exception_granted_by),'') IS NULL OR nullif(trim(NEW.exception_notes),'') IS NULL) THEN
     RAISE EXCEPTION 'يجب إدخال اسم من أعطى الاستثناء والملاحظات';
   END IF;
   IF NEW.status='pending_relations' AND nullif(trim(NEW.relations_rep_name),'') IS NULL THEN
     RAISE EXCEPTION 'يجب إدخال اسم مسؤول العلاقات العامة';
   END IF;
   RETURN NEW;
 END IF;

 -- Archived rows are frozen. Only restore or archive-delete flows may touch them.
 IF OLD.is_archived THEN
   IF NEW.is_archived THEN
     RAISE EXCEPTION 'التحويل موجود في الأرشيف ولا يمكن تنفيذ أي حركة عليه قبل إخراجه';
   END IF;
   IF NOT public.has_permission('archive.restore') THEN
     RAISE EXCEPTION 'ليست لديك صلاحية إخراج التحويل من الأرشيف';
   END IF;
   IF auth.uid() IS NULL OR NOT public.is_active_user() OR
       (NOT public.is_active_admin() AND OLD.received_by IS DISTINCT FROM auth.uid()) THEN
        RAISE EXCEPTION 'الأرشفة والإخراج مسموحان لسجلاتك فقط';
    END IF;
    IF (to_jsonb(NEW) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by'])
       IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by']) THEN
        RAISE EXCEPTION 'الأرشفة أو الإخراج عملية منفصلة عن تعديل بيانات السجل';
    END IF;
    NEW.unarchive_reason := public.v45_clean_archive_reason(NEW.unarchive_reason);
    IF NEW.unarchive_reason IS NULL OR NEW.unarchive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.unarchive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب إخراج التحويل من الأرشيف';
    END IF;
   NEW.unarchived_at:=now(); NEW.unarchived_by:=v_actor; NEW.archive_reason:=NULL;
   NEW.archived_at:=NULL; NEW.archived_by:=NULL;
   INSERT INTO public.transfer_archive_events(transfer_id,barcode_full,event_type,reason,actor_id,actor_name)
   SELECT OLD.id,OLD.barcode_full,'UNARCHIVED',NEW.unarchive_reason,v_actor,p.full_name
   FROM public.profiles p WHERE p.id=v_actor;
   RETURN NEW;
 END IF;

 IF NEW.is_archived AND NOT OLD.is_archived THEN
   IF NOT public.has_permission('archive.add') THEN RAISE EXCEPTION 'ليست لديك صلاحية الأرشفة'; END IF;
   IF auth.uid() IS NULL OR NOT public.is_active_user() OR
       (NOT public.is_active_admin() AND OLD.received_by IS DISTINCT FROM auth.uid()) THEN
        RAISE EXCEPTION 'الأرشفة والإخراج مسموحان لسجلاتك فقط';
    END IF;
    IF (to_jsonb(NEW) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by'])
       IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by']) THEN
        RAISE EXCEPTION 'الأرشفة أو الإخراج عملية منفصلة عن تعديل بيانات السجل';
    END IF;
    NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL OR NEW.archive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.archive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب الأرشفة';
    END IF;
   NEW.archived_at:=now(); NEW.archived_by:=v_actor; NEW.unarchive_reason:=NULL;
   INSERT INTO public.transfer_archive_events(transfer_id,barcode_full,event_type,reason,actor_id,actor_name)
   SELECT OLD.id,OLD.barcode_full,'ARCHIVED',NEW.archive_reason,v_actor,p.full_name
   FROM public.profiles p WHERE p.id=v_actor;
   RETURN NEW;
 END IF;

 IF NOT (public.has_permission('transfer.edit_same_day') OR
         public.has_permission('transfer.resolve_pending') OR public.has_permission('transfer.cancel') OR
         public.has_permission('dispatch.create')) THEN
   RAISE EXCEPTION 'صلاحية الأرشفة أو الإخراج لا تسمح بتعديل بيانات التحويل';
 END IF;

 IF NEW.status IS DISTINCT FROM OLD.status THEN
   v_is_pending_to_valid := OLD.status IN ('pending_error','pending_relations') AND NEW.status='delivered_to_sorting';
   IF v_is_pending_to_valid THEN
     IF NOT public.has_permission('transfer.resolve_pending') THEN
       RAISE EXCEPTION 'ليست لديك صلاحية تحويل المعلق إلى مستلم صحيح';
     END IF;
     NEW.delivered_to_sorting_at:=now(); NEW.delivered_to_sorting_by:=v_actor;
   ELSIF NEW.status='dispatched_to_branch' THEN
     /* v228 — «تم الإنزال للفرع» بتتكتب من حركة الإنزال نفسها: صلاحية الإنزال
        + حركة إنزال مسجلة على نفس الكود. مفيش أي صلاحية جديدة. */
     IF NOT public.has_permission('dispatch.create') THEN
       RAISE EXCEPTION 'ليست لديك صلاحية إنزال التحويلات';
     END IF;
     IF NOT EXISTS (SELECT 1 FROM public.branch_dispatches d
                     WHERE d.barcode_full = NEW.barcode_full
                       AND coalesce(d.is_archived,false) = false) THEN
       RAISE EXCEPTION 'مفيش حركة إنزال مسجلة للكود ده';
     END IF;
   ELSIF NEW.status='cancelled' THEN
     IF NOT public.has_permission('transfer.cancel') THEN RAISE EXCEPTION 'ليست لديك صلاحية إلغاء التحويل'; END IF;
     IF nullif(trim(NEW.cancel_reason),'') IS NULL THEN RAISE EXCEPTION 'يجب كتابة سبب الإلغاء'; END IF;
     NEW.cancelled_at:=now(); NEW.cancelled_by:=v_actor;
   ELSE
     v_record_date := (OLD.received_at AT TIME ZONE 'Africa/Cairo')::date;
     IF NOT public.has_permission('records.edit_anytime_override') THEN
       IF v_record_date<>v_today OR OLD.received_by IS DISTINCT FROM v_actor THEN
         RAISE EXCEPTION 'لا يمكن تعديل هذه الحالة إلا بواسطة المستلم وفي نفس اليوم';
       END IF;
     END IF;
   END IF;
 END IF;

 -- v57: التحويل اللي لسه معلق (خطأ أو علاقات) مش مربوط بيوم ولا بكاتب السجل،
 -- بشرط إن اللي بيعدّل معاه صلاحية إغلاق التعليق. التحويل المستقر زي ما هو.
 IF NEW.status IS NOT DISTINCT FROM OLD.status AND
    (to_jsonb(NEW)-ARRAY['updated_at','updated_by']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['updated_at','updated_by']) THEN
   IF OLD.status IN ('pending_error','pending_relations')
      AND (public.is_active_admin() OR public.has_permission('transfer.resolve_pending')) THEN
     NULL;  -- v57 مسموح: تصحيح بيانات تحويل لسه معلق
   ELSE
     v_record_date := (OLD.received_at AT TIME ZONE 'Africa/Cairo')::date;
     IF NOT public.has_permission('records.edit_anytime_override') AND
        (v_record_date<>v_today OR OLD.received_by IS DISTINCT FROM v_actor) THEN
        RAISE EXCEPTION 'غير مسموح بتعديل السجل بعد نهاية اليوم أو لغير المستلم';
     END IF;
   END IF;
 END IF;
 RETURN NEW;
END $function$;

-- ============================================================
-- التحقق بعد التشغيل (قراءة بس):
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--    where conrelid = 'public.transfers'::regclass and conname = 'transfers_status_check';
--   -- لازم تشوف dispatched_to_branch في القيد
--   select proname from pg_proc where proname = 'enforce_transfer_rules';
-- ============================================================
