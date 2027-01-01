-- =====================================================================
-- rp-01-add-missing-keys.sql
-- المسار: Supabase → SQL Editor (مش ملف في الموقع)
-- الهدف: 3 مفاتيح صلاحية أحمد اختارها وهي مش موجودة كصف في جدول permissions:
--        screen.cashreview · report.barcode_status · records.edit_anytime_override
--        المفاتيح التلاتة الكود بيستخدمها فعلًا، وناقصها الصف بس.
-- آمن لو اتشغّل أكتر من مرة (on conflict do nothing).
-- شغّله قبل rp-02.
-- =====================================================================

begin;

insert into public.permissions (perm_key, category, perm_name_ar, description)
values
  ('screen.cashreview', 'الشاشات', 'فتح شاشة مراجعة النقدي',
   'فتح شاشة «مراجعة النقدي (Work amount)» من القايمة'),
  ('report.barcode_status', 'التقارير', 'تقرير حالة الكود',
   'تبويب «حالة كل باركود» في شاشة التقارير (وتصديره)'),
  ('records.edit_anytime_override', 'الاستلام والتحويلات', 'تعديل السجل بعد يومه',
   'تجاوز قفل التعديل في نفس اليوم على التحويلات والأخطاء — نفس المفتاح اللي التريجر بيقراه')
on conflict (perm_key) do nothing;

commit;

-- تحقق سريع (المتوقع 3 صفوف)
-- select id, perm_key, category, perm_name_ar
-- from public.permissions
-- where perm_key in ('screen.cashreview','report.barcode_status','records.edit_anytime_override')
-- order by perm_key;
