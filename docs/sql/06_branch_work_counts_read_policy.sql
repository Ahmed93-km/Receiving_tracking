-- ============================================================
-- 06 — صلاحيات القراءة على branch_work_counts (v212، سكربت 2 من 3)
-- الأمان: أيوه — بيفعّل RLS ويحدد مين يقرا ومين لأ.
--
-- القراءة: مدير النظام أو مشرف المراجعة بس — نفس قاعدة «متابعة المراجعين».
-- الكتابة: مفيش سياسة إدخال/تعديل/حذف خالص. الأعداد بتتكتب من الدالة في
-- السكربت اللي بعده بس، فالجدول مقفول على أي كتابة مباشرة من الواجهة.
-- ============================================================

alter table public.branch_work_counts enable row level security;

drop policy if exists branch_work_counts_read on public.branch_work_counts;
create policy branch_work_counts_read on public.branch_work_counts
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and coalesce(p.is_active, true)
        and (
          p.role in ('admin', 'supervisor')
          or exists (
            select 1
            from public.roles r
            where r.id = p.role_id
              and r.role_key in ('admin', 'supervisor')
          )
        )
    )
  );

revoke all on public.branch_work_counts from anon;
grant select on public.branch_work_counts to authenticated;
grant all on public.branch_work_counts to service_role;
