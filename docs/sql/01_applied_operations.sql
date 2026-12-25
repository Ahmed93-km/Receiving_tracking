-- ============================================================
-- 01 — جدول مفاتيح التكرار للعمليات المركبة
-- الأمان: لا — جدول داخلي بس. مفيش أي سياسة ولا صلاحية لأي مستخدم،
-- والكتابة فيه بتحصل من الدوال (SECURITY DEFINER) بس.
--
-- كل عملية مركبة بتاخد مفتاح UUID من الواجهة. لو نفس المفتاح وصل تاني
-- (ضغط مرتين، إعادة محاولة بعد انقطاع الشبكة)، الدالة بترجّع نفس النتيجة
-- اللي محفوظة هنا وما بتنفّذش العملية تاني.
-- ============================================================

create table if not exists public.applied_operations (
  idem_key   uuid        primary key,
  op         text        not null,
  result     jsonb,
  created_at timestamptz not null default now()
);

alter table public.applied_operations enable row level security;

-- مفيش سياسات = مفيش وصول مباشر من الواجهة خالص.
revoke all on public.applied_operations from anon;
revoke all on public.applied_operations from authenticated;

comment on table public.applied_operations is
  'v217 — مفاتيح تكرار العمليات المركبة. الواجهة مابتوصلش له مباشرة؛ الدوال بس.';

-- تنظيف قديم (أقدم من 30 يوم) — اختياري، شغّله لو الجدول كبر.
-- delete from public.applied_operations where created_at < now() - interval '30 days';
