-- ============================================================
-- 15 — الصفوف القديمة العالقة: قراءة أولاً، وبعدين إصلاح (v227)
--
-- ليه الصفوف دي موجودة: قبل v227 كانت تغيير الحالة بتكتب الحالة الجديدة وتسيب
-- سطر الحالة القديمة مفتوح، والإنزال من شاشة الإنزال مكانش بيقفل الخطأ خالص.
-- يعني سجل خطأ فضل مفتوح على كود بقى «معلق علاقات» أو «مقبول كاستثناء» أو «ملغي»
-- أو اتنزل للفرع، وسطر استثناء فضل ظاهر على كود بقى «معلق خطأ».
--
-- الشغل هنا على جدول واحد بس: transfer_errors (أعلام الحل).
--   • سطور الاستثناء مش محتاجة أي كتابة: الشاشة بقت بتعرضها في «إظهار المكتمل»
--     لأنها مش حالة الكود خلاص، والأرشفة بزرار وبسبب زي ما هي (مفيش أرشفة تلقائية).
--   • ملفات العلاقات مش بتتقفل من هنا: ملف العلاقات شغل فريق العلاقات (استلام للفرز)،
--     وقفله على كود مش «معلق علاقات» مش إصلاح.
--
-- طريقة التشغيل: الجزء (١) قراءة بس — شغّله الأول واقرا الأرقام والعيّنة.
-- الجزء (٢) هو الإصلاح — شغّله بعد ما تتأكد إن الأرقام منطقية.
-- كل جزء بيتشغّل لوحده في Supabase SQL Editor.
-- ============================================================


-- ============================================================
-- (١) قراءة بس — مفيش أي كتابة في الجزء ده
-- ============================================================

-- ١-أ) سجلات خطأ مفتوحة على كود حالته مش «معلق خطأ»
--      (الكود اتحول لمعلق علاقات / مقبول كاستثناء / ملغي، والخطأ فضل مفتوح)
select count(*) as open_errors_on_other_status
from public.transfer_errors e
join lateral (
  select t.status
  from public.transfers t
  where (e.transfer_id is not null and t.id = e.transfer_id)
     or t.barcode_full = e.acc_n
  order by (t.id = e.transfer_id) desc nulls last, t.received_at desc
  limit 1
) t on true
where coalesce(e.is_resolved, false) = false
  and coalesce(e.is_archived, false) = false
  and t.status in ('pending_relations', 'accepted_exception', 'cancelled');

-- ١-ب) سجلات خطأ مفتوحة على كود اتنزل للفرع بعد ما الخطأ اتسجل
--      (الإنزال بيقفل الخطأ، فالسطر ده فضل من قبل v227)
select count(*) as open_errors_after_dispatch
from public.transfer_errors e
where coalesce(e.is_resolved, false) = false
  and coalesce(e.is_archived, false) = false
  and exists (
    select 1 from public.branch_dispatches d
    where d.barcode_full = e.acc_n
      and coalesce(d.is_archived, false) = false
      and d.dispatched_at >= e.created_at
  );

-- ١-ج) العيّنة: أول ٥٠ صف من الحالتين، بالكود والحالة والتواريخ
select e.id, e.acc_n, e.mistake, e.created_at, t.status as transfer_status,
       (select max(d.dispatched_at) from public.branch_dispatches d
         where d.barcode_full = e.acc_n and coalesce(d.is_archived, false) = false) as last_dispatch_at
from public.transfer_errors e
left join lateral (
  select t.status
  from public.transfers t
  where (e.transfer_id is not null and t.id = e.transfer_id)
     or t.barcode_full = e.acc_n
  order by (t.id = e.transfer_id) desc nulls last, t.received_at desc
  limit 1
) t on true
where coalesce(e.is_resolved, false) = false
  and coalesce(e.is_archived, false) = false
  and (
    t.status in ('pending_relations', 'accepted_exception', 'cancelled')
    or exists (
      select 1 from public.branch_dispatches d
      where d.barcode_full = e.acc_n
        and coalesce(d.is_archived, false) = false
        and d.dispatched_at >= e.created_at
    )
  )
order by e.created_at desc
limit 50;

-- ١-د) للعلم بس (مفيش إصلاح ليه هنا): سطور استثناء غير مؤرشفة على كود مش
--      «مقبول كاستثناء». الشاشة بقت بتعرضها في «إظهار المكتمل».
select count(*) as exception_rows_not_in_exception_state
from public.transfer_exceptions x
join lateral (
  select t.status
  from public.transfers t
  where (x.transfer_id is not null and t.id = x.transfer_id)
     or t.barcode_full = x.barcode_full
  order by (t.id = x.transfer_id) desc nulls last, t.received_at desc
  limit 1
) t on true
where coalesce(x.is_archived, false) = false
  and t.status <> 'accepted_exception';

-- ١-هـ) تحقق: كل كود لازم يطلع في قايمة نشطة واحدة على الأكثر
--      (خطأ مفتوح + ملف علاقات مفتوح + استثناء غير مؤرشف على نفس الكود = عالق)
select count(*) as codes_in_more_than_one_list
from (
  select c.barcode_full
  from (
    select e.acc_n as barcode_full, 'error' as kind
      from public.transfer_errors e
     where coalesce(e.is_resolved, false) = false and coalesce(e.is_archived, false) = false
    union all
    select r.barcode_full, 'relations'
      from public.relations_cases r
     where coalesce(r.case_status, 'pending') <> 'received_for_sorting'
       and coalesce(r.is_archived, false) = false
    union all
    select x.barcode_full, 'exception'
      from public.transfer_exceptions x
     where coalesce(x.is_archived, false) = false
  ) c
  group by c.barcode_full
  having count(distinct c.kind) > 1
) z;


-- ============================================================
-- (٢) الإصلاح — شغّله بعد ما تقرا أرقام الجزء (١)
--
-- التريجرات بتمنع تعديل سجل خطأ مش من نفس اليوم من غير صلاحية، فالكتابة هنا
-- بتتم بترتيب صريح: قفل التريجرات → الكتابة → رجوع التريجرات → تسجيل الحركة
-- في تاريخ الكود. كله في معاملة واحدة: لو أي خطوة فشلت، مفيش أي حاجة بتتغيّر.
-- ============================================================

begin;

-- قايمة الصفوف العالقة، مرة واحدة، عشان الكتابة وحركة تاريخ الكود يبقوا على نفس السطور بالحرف
create temp table _stale_errors on commit drop as
select e.id, e.acc_n, e.transfer_id, e.branch_code, e.branch, e.mistake
from public.transfer_errors e
left join lateral (
  select t.status
  from public.transfers t
  where (e.transfer_id is not null and t.id = e.transfer_id)
     or t.barcode_full = e.acc_n
  order by (t.id = e.transfer_id) desc nulls last, t.received_at desc
  limit 1
) t on true
where coalesce(e.is_resolved, false) = false
  and coalesce(e.is_archived, false) = false
  and (
    t.status in ('pending_relations', 'accepted_exception', 'cancelled')
    or exists (
      select 1 from public.branch_dispatches d
      where d.barcode_full = e.acc_n
        and coalesce(d.is_archived, false) = false
        and d.dispatched_at >= e.created_at
    )
  );

alter table public.transfer_errors disable trigger user;

-- ٢-أ) الخطأ بيتقفل (نفس أعمدة «تم الحل»): الكود مش «معلق خطأ» خلاص،
--      أو اتنزل للفرع بعد ما الخطأ اتسجل
update public.transfer_errors e
   set is_resolved = true,
       resolved_at = now(),
       updated_at  = now()
  from _stale_errors s
 where e.id = s.id;

alter table public.transfer_errors enable trigger user;

-- ٢-ب) الحركة تتسجل في تاريخ الكود (زي ما التريجر كان بيعمل لو الكتابة كانت عادية)
insert into public.transfer_lifecycle_events
  (barcode_full, transfer_id, event_type, event_title_ar, event_details,
   from_status, to_status, branch_code, branch_name, actor_id, metadata)
select s.acc_n, s.transfer_id, 'ERROR_RESOLVED',
       'قفل الخطأ المسجل على الكود',
       'إصلاح صفوف قديمة (v227): الخطأ اتقفل لأن الكود مش حالة خطأ خلاص | نوع الخطأ: ' || coalesce(s.mistake, '-'),
       'pending_error', null, s.branch_code, s.branch, null,
       jsonb_build_object('repair', 'v227', 'error_id', s.id)
from _stale_errors s
where not exists (
  select 1 from public.transfer_lifecycle_events l
  where l.event_type = 'ERROR_RESOLVED'
    and l.barcode_full = s.acc_n
    and l.metadata->>'error_id' = s.id::text
);

commit;

-- ============================================================
-- بعد الإصلاح: شغّل استعلامات (١-أ) و(١-ب) و(١-هـ) تاني — لازم يطلعوا ٠.
-- (١-د) هيفضل فيه رقم: دي سطور الاستثناء، ومكانها بقى «إظهار المكتمل».
-- ============================================================
