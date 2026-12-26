-- ============================================================================
-- 19 — فهارس التحميل والتقارير
-- فهارس بس. مفيش أي تغيير في البيانات ولا في الصلاحيات ولا في أي دالة.
-- كل فهرس مكتوب فوقه الاستعلام اللي بيخدمه (الملف والسطر).
-- كلها `create index if not exists` فتقدر تشغّلها أكتر من مرة بأمان.
-- ============================================================================

-- ١) قايمة الاستلام في الرئيسية + تقرير الباركود:
--    transfers where is_archived = false and received_at >= اليوم order by received_at desc
--    (js/core/data-loading.js:67 fetchTransfersFor، js/reports/report-db-source.js:69)
create index if not exists idx_transfers_archived_received_at
  on public.transfers (is_archived, received_at desc);

-- ٢) تقارير «سجلي»: كل تقرير بيقدر يفلتر على صاحب السجل
--    transfers where received_by = أنا order by received_at desc
create index if not exists idx_transfers_received_by_received_at
  on public.transfers (received_by, received_at desc);

-- ٣) تقرير الباركود بحالة معينة:
--    transfers where status = $1 and received_at between ... order by received_at desc
create index if not exists idx_transfers_status_received_at
  on public.transfers (status, received_at desc);

-- ٤) بحث الكود بالفهرس: البادئة (like '70-26%') بتستخدم btree بنمط text_pattern_ops
--    (fetchTransferByCode وremoteSearch في سجل الاستلام)
create index if not exists idx_transfers_barcode_pattern
  on public.transfers (barcode_full text_pattern_ops);

-- ٥) شيت الأخطاء المفتوح + تقرير الأخطاء:
--    transfer_errors where is_resolved = false order by created_at desc
create index if not exists idx_errors_resolved_created_at
  on public.transfer_errors (is_resolved, created_at desc);

-- ٦) أخطاء «سجلي» وتقرير الأخطاء بالمالك:
create index if not exists idx_errors_created_by_created_at
  on public.transfer_errors (created_by, created_at desc);

-- ٧) الأخطاء غير المؤرشفة (السجل والعدّادات):
create index if not exists idx_errors_archived_created_at
  on public.transfer_errors (is_archived, created_at desc);

-- ٨) معلقات العلاقات + تقرير العلاقات:
--    relations_cases where case_status = 'pending' order by opened_at desc
create index if not exists idx_rel_cases_status_opened_at
  on public.relations_cases (case_status, opened_at desc);

-- ٩) العلاقات «سجلي»:
create index if not exists idx_rel_cases_opened_by_opened_at
  on public.relations_cases (opened_by, opened_at desc);

-- ١٠) سجل الاستثناءات (الشهر الحالي) + تقرير الاستثناءات:
--     transfer_exceptions where approved_at >= بداية الشهر order by approved_at desc
create index if not exists idx_exceptions_approved_at
  on public.transfer_exceptions (approved_at desc);

-- ١١) استثناءات «سجلي»:
create index if not exists idx_exceptions_approved_by_approved_at
  on public.transfer_exceptions (approved_by, approved_at desc);

-- ١٢) سجل الإنزال (الشهر الحالي) + تقرير الإنزال:
--     branch_dispatches where dispatched_at >= بداية الشهر order by dispatched_at desc
create index if not exists idx_dispatches_dispatched_at_desc
  on public.branch_dispatches (dispatched_at desc);

-- ١٣) إنزال غير مؤرشف لفرع معيّن (شاشة الأخطاء/الإنزال):
--     branch_dispatches where barcode_full = $1 and target_branch_code = $2 and is_archived = false
create index if not exists idx_dispatches_barcode_branch_active
  on public.branch_dispatches (barcode_full, target_branch_code, is_archived);

-- ١٤) تاريخ حياة الكود من الجدول (احتياطيًا لما الدالة ماتكونش متاحة):
--     transfer_lifecycle_events where barcode_full = $1 order by occurred_at desc
--     (فيه idx_lifecycle_barcode اللي بيغطي barcode_full + occurred_at، ده بيكمّله بالترتيب العكسي)
create index if not exists idx_lifecycle_barcode_desc
  on public.transfer_lifecycle_events (barcode_full, occurred_at desc);

-- ١٥) شاشة حجم العمل (v234): قراءة الشهور بالترتيب
--     branch_work_counts where report_month between ... order by report_month desc, branch_code
create index if not exists idx_work_counts_month_branch
  on public.branch_work_counts (report_month desc, branch_code);

-- ١٦) مراجعة النقدي: الشهر والفرع
create index if not exists idx_work_counts_upload_day
  on public.branch_work_counts (upload_day desc);

-- ============================================================================
-- للتحقق بعد التشغيل (اختياري، للقراءة بس):
--   select indexname from pg_indexes
--   where schemaname = 'public' and indexname like 'idx_%'
--   order by indexname;
-- ============================================================================
