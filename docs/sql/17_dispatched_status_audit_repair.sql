-- ============================================================
-- 17 — الأكواد اللي اتنزلت للفرع وحالتها لسه معلق خطأ/علاقات (v228)
--
-- بعد v228 الإنزال بيسيب الحالة «تم الإنزال للفرع». الأكواد اللي اتنزلت قبل كده
-- حالتها فضلت زي ما هي، فالسطور دي بتتعرض هنا.
--
-- طريقة التشغيل: الجزء (١) قراءة بس. الجزء (٢) إصلاح منفصل — شغّله بعد ما تقرا
-- الأرقام وتوافق. مفيش أي حاجة بتتشغّل لوحدها.
-- ============================================================


-- ============================================================
-- (١) قراءة بس — مفيش أي كتابة
-- ============================================================

-- ١-أ) العدد: كود ليه حركة إنزال غير مؤرشفة، وآخر حركة عليه هي الإنزال،
--      وحالته لسه واحدة من حالات «معلق / ملغي» بدل «تم الإنزال للفرع».
--      الأكواد اللي استلمتها تاني بعد الإنزال مستثناة (استلامها أحدث من الإنزال).
select count(*) as dispatched_but_not_marked
from public.transfers t
where t.status in ('pending_error', 'pending_relations', 'accepted_exception', 'cancelled')
  and exists (
    select 1 from public.branch_dispatches d
    where d.barcode_full = t.barcode_full
      and coalesce(d.is_archived, false) = false
      and d.dispatched_at >= greatest(
            t.received_at,
            coalesce(t.delivered_to_sorting_at, t.received_at),
            coalesce(t.cancelled_at, t.received_at)
          )
  );

-- ١-ب) العيّنة: أول ٥٠ كود بالحالة والتواريخ
select t.id, t.barcode_full, t.status, t.received_at,
       (select max(d.dispatched_at) from public.branch_dispatches d
         where d.barcode_full = t.barcode_full and coalesce(d.is_archived, false) = false) as last_dispatch_at
from public.transfers t
where t.status in ('pending_error', 'pending_relations', 'accepted_exception', 'cancelled')
  and exists (
    select 1 from public.branch_dispatches d
    where d.barcode_full = t.barcode_full
      and coalesce(d.is_archived, false) = false
      and d.dispatched_at >= greatest(
            t.received_at,
            coalesce(t.delivered_to_sorting_at, t.received_at),
            coalesce(t.cancelled_at, t.received_at)
          )
  )
order by t.received_at desc
limit 50;

-- ١-ج) للعلم: توزيع الحالات الحالي (عشان تشوف أثر التحويل قبل ما تشغّله)
select status, count(*) as rows
from public.transfers
where coalesce(is_archived, false) = false
group by status
order by rows desc;


-- ============================================================
-- (٢) الإصلاح — شغّله بعد ما تقرا أرقام الجزء (١) وتوافق
--
-- التريجر بيمنع تعديل حالة قديمة من غير صلاحية، فبنقفل التريجرات جوه المعاملة
-- ونرجّعها قبل الـcommit، ونسجّل الحركة في تاريخ الكود. لو أي خطوة فشلت،
-- مفيش أي حاجة بتتغيّر.
-- ============================================================

begin;

create temp table _to_mark on commit drop as
select t.id, t.barcode_full, t.status as old_status, t.branch_code, t.branch_name
from public.transfers t
where t.status in ('pending_error', 'pending_relations', 'accepted_exception', 'cancelled')
  and exists (
    select 1 from public.branch_dispatches d
    where d.barcode_full = t.barcode_full
      and coalesce(d.is_archived, false) = false
      and d.dispatched_at >= greatest(
            t.received_at,
            coalesce(t.delivered_to_sorting_at, t.received_at),
            coalesce(t.cancelled_at, t.received_at)
          )
  );

alter table public.transfers disable trigger user;

update public.transfers t
   set status = 'dispatched_to_branch',
       updated_at = now()
  from _to_mark m
 where t.id = m.id;

alter table public.transfers enable trigger user;

insert into public.transfer_lifecycle_events
  (barcode_full, transfer_id, event_type, event_title_ar, event_details,
   from_status, to_status, branch_code, branch_name, actor_id, metadata)
select m.barcode_full, m.id, 'STATUS_CHANGED', 'تم إنزال الكود للفرع',
       'إصلاح صفوف قديمة (v228): الكود اتنزل للفرع قبل إضافة الحالة | من ' || m.old_status || ' إلى تم الإنزال للفرع',
       m.old_status, 'dispatched_to_branch', m.branch_code, m.branch_name, null,
       jsonb_build_object('repair', 'v228')
from _to_mark m;

commit;

-- ============================================================
-- بعد الإصلاح: شغّل (١-أ) تاني — لازم يطلع ٠، و(١-ج) بيوريك الحالة الجديدة.
-- ============================================================
