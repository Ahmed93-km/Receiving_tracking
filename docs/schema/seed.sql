-- ============================================================
-- seed.sql — بيانات البداية للجداول المرجعية الخمسة
--
-- المصدر: مفيش أي سكربت SQL في الريبو فيه صفوف الجداول دي. الملف ده
-- مبني من كتالوج البرنامج المدمج نفسه:
--   • permissions        ← js/core/state-defaults.js → DB_PERM_CATALOG (المجموعة + الاسم العربي)
--   • roles              ← ROLE_LABELS + مفاتيح DEFAULT_ROLE_PERMS
--   • role_permissions   ← DEFAULT_ROLE_PERMS (صلاحيات كل دور)
--   • ui_settings        ← صف واحد بقيم الأعمدة الافتراضية في الجدول نفسه
--   • ui_navigation_items← defaultNavItems() في state-defaults.js، ونفس قيم
--                          admin-panel.js لما البرنامج بيعمل صف جديد (icon_name/route_path = '')
--
-- يعني: ده تشغيل مبدئي مقروء من الكود، مش نسخة من صفوف القاعدة الحقيقية.
-- أي تعديل عمله أحمد من «إدارة المستخدمين والواجهة» (اسم بند، ترتيب، إظهار/إخفاء،
-- نص إعلان، ألوان) أو أي مفتاح صلاحية اتضاف في القاعدة مش موجود هنا.
-- القيم الحقيقية تطلع من القاعدة: شوف docs/sql/schema/README.md.
--
-- آمن لو اتشغّل أكتر من مرة: كل سطر (on conflict do nothing).
-- شغّله بعد schema-full.sql.
-- ============================================================

begin;

-- ---------- 1) permissions ----------
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.receiving', 'الشاشات', 'فتح شاشة الاستلام') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.errors', 'الشاشات', 'فتح شاشة أخطاء الفروع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.relations', 'الشاشات', 'فتح شاشة العلاقات') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.dispatch', 'الشاشات', 'فتح شاشة الإنزال') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.dispatch_delivery', 'الشاشات', 'فتح سجل تسليم الإنزال للفرع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.reports', 'الشاشات', 'فتح التقارير') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.reviewers', 'الشاشات', 'فتح شاشة متابعة المراجعين') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.admin_panel', 'الشاشات', 'فتح لوحة الأدمن') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('screen.branch_receipts', 'استلام الفروع', 'فتح شاشة استلام الفروع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('branch_receipts.add', 'استلام الفروع', 'تسجيل استلام فرع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('branch_receipts.cancel', 'استلام الفروع', 'إلغاء استلام فرع خلال 24 ساعة') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('transfer.receive', 'الاستلام والتحويلات', 'تسجيل استلام تحويل جديد') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('transfer.edit_same_day', 'الاستلام والتحويلات', 'تعديل التحويل في نفس اليوم') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('transfer.cancel', 'الاستلام والتحويلات', 'إلغاء تحويل') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('transfer.resolve_pending', 'الاستلام والتحويلات', 'حل التحويلات المعلقة (خطأ / علاقات) إلى مستلم صحيح') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.add', 'الأخطاء', 'تسجيل خطأ') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.edit', 'الأخطاء', 'تعديل بيانات خطأ') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.copy', 'الأخطاء', 'نسخ جدول الأخطاء') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.export_sheet', 'الأخطاء', 'تصدير / طباعة شيت الأخطاء') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.export_branch', 'الأخطاء', 'تصدير أخطاء الفرع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('errors.manage_types', 'الأخطاء', 'إدارة أنواع الأخطاء') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('relations.receive_to_sorting', 'العلاقات', 'استلام معلق العلاقات وتسليمه للفرز') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('reports.export', 'التقارير', 'تصدير وطباعة التقارير (Excel / PDF / CSV)') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('report.exceptions', 'التقارير', 'سجل / تقرير الاستثناءات') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('archive.add', 'الأرشيف والسجلات', 'أرشفة سجل') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('archive.restore', 'الأرشيف والسجلات', 'استرداد سجل من الأرشيف') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('archive.delete', 'الأرشيف والسجلات', 'حذف نهائي من الأرشيف') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('records.archive', 'الأرشيف والسجلات', 'أرشفة السجلات') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('records.delete_hard', 'الأرشيف والسجلات', 'حذف نهائي لسجل') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('dispatch.create', 'الإنزال', 'إنزال تحويل للفرع') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('dispatch.change_branch', 'الإنزال', 'تغيير الفرع المستهدف') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('dispatch.deliver', 'الإنزال', 'تسليم التحويلات للفرع وطباعة الكشف') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.users', 'الإدارة', 'إدارة المستخدمين') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.manage_roles', 'الإدارة', 'إدارة الأدوار والصلاحيات') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.manage_ui', 'الإدارة', 'إعدادات الواجهة والقوائم') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.audit', 'الإدارة', 'عرض سجل المراجعة ومراقبة النشاط') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.storage_view', 'الإدارة', 'عرض استخدام المساحة') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.backup_download', 'الإدارة', 'تحميل نسخة احتياطية') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.backup_restore', 'الإدارة', 'استرداد نسخة احتياطية') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.cleanup_preview', 'الإدارة', 'تنظيف البيانات بفترة (معاينة وتصدير)') on conflict (perm_key) do nothing;
insert into public.permissions (perm_key, category, perm_name_ar) values ('admin.cleanup', 'الإدارة', 'تنفيذ تنظيف البيانات') on conflict (perm_key) do nothing;

-- ---------- 2) roles ----------
insert into public.roles (role_key, role_name_ar, is_system) values ('admin', 'مدير النظام (Admin)', true) on conflict (role_key) do nothing;
insert into public.roles (role_key, role_name_ar, is_system) values ('supervisor', 'مشرف مراجعة', false) on conflict (role_key) do nothing;
insert into public.roles (role_key, role_name_ar, is_system) values ('reviewer', 'مراجع استقبال', false) on conflict (role_key) do nothing;
insert into public.roles (role_key, role_name_ar, is_system) values ('relations', 'مسؤول علاقات عامة', false) on conflict (role_key) do nothing;

-- ---------- 3) role_permissions ----------
-- admin = كل المفاتيح (البرنامج بيعامل '*' كـ«كل الصلاحيات»).
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.role_key = 'admin' on conflict do nothing;

-- supervisor: 25 مفتاح
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.perm_key = any (array[
  'screen.receiving',
  'screen.branch_receipts',
  'branch_receipts.add',
  'branch_receipts.cancel',
  'screen.errors',
  'screen.relations',
  'report.exceptions',
  'screen.dispatch',
  'screen.reports',
  'transfer.receive',
  'transfer.edit_same_day',
  'transfer.cancel',
  'errors.add',
  'errors.copy',
  'errors.export_sheet',
  'errors.export_branch',
  'relations.receive_to_sorting',
  'dispatch.create',
  'dispatch.change_branch',
  'screen.dispatch_delivery',
  'dispatch.deliver',
  'reports.export',
  'records.archive',
  'archive.restore',
  'admin.audit'
]) where r.role_key = 'supervisor' on conflict do nothing;

-- reviewer: 17 مفتاح
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.perm_key = any (array[
  'screen.receiving',
  'screen.branch_receipts',
  'branch_receipts.add',
  'branch_receipts.cancel',
  'screen.errors',
  'screen.relations',
  'report.exceptions',
  'screen.dispatch',
  'screen.reports',
  'transfer.receive',
  'transfer.edit_same_day',
  'errors.add',
  'errors.export_sheet',
  'errors.copy',
  'dispatch.create',
  'reports.export',
  'records.archive'
]) where r.role_key = 'reviewer' on conflict do nothing;

-- relations: 5 مفتاح
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.perm_key = any (array[
  'screen.relations',
  'report.exceptions',
  'screen.reports',
  'relations.receive_to_sorting',
  'reports.export'
]) where r.role_key = 'relations' on conflict do nothing;

-- ---------- 4) ui_settings ----------
-- صف واحد (id = 1) بقيم الأعمدة الافتراضية في الجدول؛ مش قيم أحمد المعدّلة.
insert into public.ui_settings (id) values (1) on conflict (id) do nothing;

-- ---------- 5) ui_navigation_items ----------
-- icon_name و route_path = '' زي ما admin-panel.js بيكتبهم (عمودين NOT NULL،
-- والبرنامج مفيهوش بيانات أيقونة أو مسار — القايمة نصوص والشاشة بتتفتح من مفتاح البند).
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('receiving', 'استلام التحويلات', '', '', 'screen.receiving', 1, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('branchreceipt', 'استلام الفروع', '', '', 'screen.branch_receipts', 2, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('cashreview', 'مراجعة النقدي (Work amount)', '', '', 'transfer.receive', 3, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('reviewers', 'متابعة المراجعين', '', '', 'screen.reviewers', 4, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('errors', 'أخطاء الفروع', '', '', 'screen.errors', 5, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('relations', 'معلقات العلاقات', '', '', 'screen.relations', 6, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('exceptions', 'سجل الاستثناءات', '', '', 'report.exceptions', 7, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('dispatch', 'إنزال التحويلات للفروع', '', '', 'screen.dispatch', 8, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('reports', 'التقارير وتاريخ الكود', '', '', 'screen.reports', 9, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('volume', 'تغيّر حجم العمل', '', '', 'screen.reports', 10, true) on conflict (nav_key) do nothing;
insert into public.ui_navigation_items (nav_key, label_ar, icon_name, route_path, required_perm_key, sort_order, is_visible) values ('admin', 'لوحة الأدمن والواجهة', '', '', 'screen.admin_panel', 11, true) on conflict (nav_key) do nothing;

commit;

-- ---------- تحقق بعد التشغيل ----------
-- select count(*) from public.permissions;            -- 41
-- select role_key, count(*) from public.roles r join public.role_permissions rp on rp.role_id = r.id group by 1 order by 1;
-- select count(*) from public.ui_navigation_items;    -- 11
-- select id, app_title from public.ui_settings;
