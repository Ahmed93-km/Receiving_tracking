# نسخة السكيما — ٢٤ ديسمبر ٢٠٢٦

`schema-2026-12-24.sql` نسخة من سكيما القاعدة (schema `public`) اللي اتصدّرت من مشروع Supabase بتاريخ **٢٤ ديسمبر ٢٠٢٦**. الملف ده مرجع للرجوع ومقارنة الأعمدة، وأساس لقاعدة جديدة.

## اللي جواه

- ٢٧ جدول (`create table if not exists`) بتعريفات الأعمدة والقيود.
- الفهارس، ومنها الفهارس الفريدة (`transfers` بالكود، `review_counts` بالمفتاح).
- ٨٩ سياسة RLS، و`enable row level security` على الـ٢٧ جدول.
- ٤١ دالة (منها `has_permission`، `is_active_admin`، `can_read_all`، ودوال التريجرات، والدوال `alfa_*` القديمة).
- ١٢ تريجر.
- الصلاحيات (`grant`) على الجداول والدوال والـviews.

## اللي مش جواه

- **تعريفات الـviews الستة**: `v_barcode_status_report`، `v_branch_errors_report`، `v_branch_errors_export`، `v_relations_transfers_report`، `v_exceptions_report`، `v_admin_user_activity_summary`. فيه صلاحياتهم بس، مش تعريفاتهم. صدّرهم من المشروع الشغال بـ`pg_dump --schema-only -t 'public.v_*'`.
- **بيانات البداية**: صفوف `permissions` و`roles` و`role_permissions` و`ui_settings` و`ui_navigation_items` والقوائم المرجعية (فروع، عقود، أنواع أخطاء، مسؤولو علاقات، جهات استثناء). من غيرهم البرنامج بيدخل بشاشة «القوائم فاضية» أو بيكمل بقوايم مدمجة مؤقتة.
- **سكربتات 01–13**: الملف اتصدّر قبلهم، فمفيش فيه `applied_operations` ولا `branch_work_counts` ولا الدوال `alfa_receive_atomic` و`alfa_error_dispatch` و`alfa_error_branch_summary` و`alfa_receive_delivered` و`alfa_errors_bulk_add` و`alfa_restore_backup` و`alfa_lookup_import`. شغّلهم بعده بالترتيب (شوف `docs/sql/00-ترتيب-التشغيل.md`).
- **دالة الحافة** `admin` (إنشاء حسابات الموظفين)، وملفات التخزين (Storage)، وحسابات الدخول (Authentication).

## الاستخدام

1. قاعدة جديدة: شغّل الملف ده الأول.
2. كمّل تعريفات الـviews وبيانات البداية من المشروع الشغال.
3. شغّل السكربتات 01 → 13 بالترتيب.
4. اتبع خطوات التحقق في `docs/sql/00-ترتيب-التشغيل.md` و`docs/التركيب-من-الصفر.md`.

الملف مش سر: مفيش فيه أي مفتاح ولا كلمة سر ولا بيانات مستخدمين.
