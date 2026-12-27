-- ============================================================
-- schema-full.sql — سكيما كاملة (schema public) لبرنامج استلام ومتابعة التحويلات
--
-- اتبنى آليًا من ملفات الريبو نفسها — مش تصدير من القاعدة. الترتيب هو ترتيب
-- التشغيل: القسم 0 لقطة ٢٤ ديسمبر، وبعده السكربتات 01 → 20 بترتيبهم.
--
-- الأقسام 01 → 20 آمنة لو اتشغّلت أكتر من مرة (if not exists / create or
-- replace / drop policy if exists). القسم 0 فيه (alter table … add
-- constraint) و(create policy) من غير حماية، فهو مرة واحدة على مشروع فاضي.
--
-- اللي مش جواه (آخر الملف): تعريفات الـ6 views، وبيانات البداية (في
-- seed.sql جنبه)، ودالة الحافة admin، وملفات التخزين، وحسابات الدخول.
--
-- الاستخدام: مشروع Supabase فاضي → SQL Editor → الصق الملف كله → شغّله،
-- وبعده seed.sql، وبعدهم خطوات التحقق في docs/sql/00-ترتيب-التشغيل.md.
-- ============================================================

-- ============================================================
-- فهرس الأقسام
-- ============================================================
-- schema/schema-2026-12-24.sql       جداول 27  دوال 41  فهارس 49  سياسات 89  grants 400
-- 01_applied_operations.sql          جداول 1   دوال 0   فهارس 0   سياسات 0   grants 0  
-- 02_rpc_receive_atomic.sql          جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 03_rpc_error_dispatch.sql          جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 04_cash_excluded_codes_lockdown.sql جداول 0   دوال 0   فهارس 0   سياسات 3   grants 2  
-- 05_branch_work_counts_table.sql    جداول 1   دوال 0   فهارس 2   سياسات 0   grants 0  
-- 06_branch_work_counts_read_policy.sql جداول 0   دوال 0   فهارس 0   سياسات 1   grants 2  
-- 07_alfa_work_volume_add.sql        جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 08_alfa_error_branch_summary.sql   جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 09_alfa_receive_delivered.sql      جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 10_alfa_errors_bulk_add.sql        جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 11_alfa_restore_backup.sql         جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 12_alfa_receive_atomic_default_fix.sql جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 13_alfa_lookup_import.sql          جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 14_alfa_code_settle.sql            جداول 0   دوال 1   فهارس 0   سياسات 0   grants 1  
-- 16_alfa_dispatched_status.sql      جداول 0   دوال 1   فهارس 0   سياسات 0   grants 0  
-- 18_branch_work_counts_report_dates.sql جداول 0   دوال 1   فهارس 1   سياسات 0   grants 1  
-- 19-فهارس-التحميل.sql               جداول 0   دوال 0   فهارس 16  سياسات 0   grants 0  
-- 20_alfa_error_work_type.sql        جداول 0   دوال 1   فهارس 1   سياسات 0   grants 1  
--
-- إجمالي الأسطر: 4889


-- ============================================================
-- القسم ٠ — schema/schema-2026-12-24.sql
-- لقطة سكيما القاعدة المصدّرة في ٢٤ ديسمبر ٢٠٢٦ (جداول + قيود + فهارس + RLS + دوال + تريجرات + grants)
-- جداول: 27 · دوال: 41 · فهارس: 49 · سياسات RLS: 89 · تريجرات: 12 · grants: 400
-- ============================================================

create sequence if not exists public.audit_logs_id_seq;
create sequence if not exists public.branch_dispatches_id_seq;
create sequence if not exists public.branch_receipt_scans_id_seq;
create sequence if not exists public.branch_receipts_id_seq;
create sequence if not exists public.branches_id_seq;
create sequence if not exists public.contracts_id_seq;
create sequence if not exists public.error_catalog_id_seq;
create sequence if not exists public.exception_authorities_id_seq;
create sequence if not exists public.permissions_id_seq;
create sequence if not exists public.relations_cases_id_seq;
create sequence if not exists public.relations_reps_id_seq;
create sequence if not exists public.review_counts_id_seq;
create sequence if not exists public.reviewer_activity_id_seq;
create sequence if not exists public.roles_id_seq;
create sequence if not exists public.transfer_archive_events_id_seq;
create sequence if not exists public.transfer_errors_id_seq;
create sequence if not exists public.transfer_exceptions_id_seq;
create sequence if not exists public.transfer_lifecycle_events_id_seq;
create sequence if not exists public.transfers_id_seq;
create sequence if not exists public.ui_lookup_lists_id_seq;
create sequence if not exists public.ui_navigation_items_id_seq;
create sequence if not exists public.user_activity_sessions_id_seq;
create table if not exists public.audit_logs (id bigint default nextval('audit_logs_id_seq'::regclass) not null, entity_type text not null, entity_id text not null, action text not null, old_data jsonb, new_data jsonb, actor_id uuid, created_at timestamp with time zone default now() not null, actor_name text, actor_role text, barcode_full text, branch_code integer, branch_name text, action_title_ar text, changed_fields text[], screen_name text, ip_address text, user_agent text);
create table if not exists public.branch_dispatches (id bigint default nextval('branch_dispatches_id_seq'::regclass) not null, transfer_id bigint not null, barcode_full text not null, original_branch_code integer, original_branch_name text, target_branch_code integer not null, target_branch_name text not null, branch_was_modified boolean default false not null, dispatched_by uuid not null, dispatched_at timestamp with time zone default now() not null, notes text, is_archived boolean default false not null, archived_at timestamp with time zone, archived_by uuid, archive_reason text, updated_by uuid, updated_at timestamp with time zone default now() not null, unarchive_reason text, unarchived_at timestamp with time zone, unarchived_by uuid);
create table if not exists public.branch_receipt_scans (id bigint generated by default as identity not null, department text not null, receipt_day date not null, branch_code text default ''::text not null, kind text not null, employee_id uuid, employee_name text default ''::text not null, at timestamp with time zone default now() not null);
create table if not exists public.branch_receipts (id bigint generated by default as identity not null, department text not null, receipt_day date not null, branch_code text not null, branch_name text default ''::text not null, kind text default 'استلام'::text not null, employee_id uuid, employee_name text default ''::text not null, received_at timestamp with time zone default now() not null, ref_id bigint, note text default ''::text, cancelled_at timestamp with time zone, cancelled_by uuid, created_at timestamp with time zone default now() not null);
create table if not exists public.branches (id integer default nextval('branches_id_seq'::regclass) not null, branch_code integer not null, branch_name text not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null);
create table if not exists public.cash_excluded_codes (scope text default 'all'::text not null, codes text[] default '{}'::text[] not null, updated_by uuid, updated_at timestamp with time zone default now() not null);
create table if not exists public.contracts (id integer default nextval('contracts_id_seq'::regclass) not null, contract_code text, contract_name text not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null);
create table if not exists public.error_catalog (id integer default nextval('error_catalog_id_seq'::regclass) not null, error_code text, mistake_title text not null, category text default 'مستندات وبيانات'::text, default_required_action text, severity text default 'medium'::text not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null, created_by uuid);
create table if not exists public.exception_authorities (id integer default nextval('exception_authorities_id_seq'::regclass) not null, person_name text not null, job_title text, authority_type text default 'both'::text not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null);
create table if not exists public.permissions (id integer default nextval('permissions_id_seq'::regclass) not null, perm_key text not null, category text not null, perm_name_ar text not null, description text);
create table if not exists public.profiles (id uuid not null, username text not null, full_name text not null, role text not null, branch_id integer, is_active boolean default true not null, created_at timestamp with time zone default now() not null, role_id integer, phone text, department text, last_login_at timestamp with time zone);
create table if not exists public.relations_cases (id bigint default nextval('relations_cases_id_seq'::regclass) not null, transfer_id bigint, barcode_full text not null, branch_code integer, branch_name text, code_year integer, code_month integer, rep_id integer, rep_name text not null, follow_up_notes text, case_status text default 'pending'::text not null, opened_by uuid not null, opened_at timestamp with time zone default now() not null, received_by uuid, received_at timestamp with time zone, resolution_notes text, is_archived boolean default false not null, archived_at timestamp with time zone, archived_by uuid, archive_reason text, updated_by uuid, updated_at timestamp with time zone default now() not null, unarchive_reason text, unarchived_at timestamp with time zone, unarchived_by uuid);
create table if not exists public.relations_reps (id integer default nextval('relations_reps_id_seq'::regclass) not null, rep_code text, rep_name text not null, phone text, department text default 'العلاقات العامة'::text, is_active boolean default true not null, created_at timestamp with time zone default now() not null, created_by uuid);
create table if not exists public.review_counts (id bigint generated by default as identity not null, reviewer_id uuid not null, work_date date not null, branch_code text not null, cash_codes integer default 0 not null, ajel_codes integer default 0 not null, total_cash integer, total_ajel integer, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null);
create table if not exists public.reviewer_activity (id bigint generated by default as identity not null, reviewer_id text not null, reviewer_name text not null, day text not null, at timestamp with time zone default now() not null, action text not null, action_label text not null, code text default ''::text not null, branch_code text default '-'::text not null, reason text default ''::text not null, note text default ''::text not null, payment_type text);
create table if not exists public.role_permissions (role_id integer not null, permission_id integer not null);
create table if not exists public.roles (id integer default nextval('roles_id_seq'::regclass) not null, role_key text not null, role_name_ar text not null, description text, is_system boolean default false not null, created_at timestamp with time zone default now() not null);
create table if not exists public.transfer_archive_events (id bigint default nextval('transfer_archive_events_id_seq'::regclass) not null, transfer_id bigint, barcode_full text not null, event_type text not null, reason text not null, actor_id uuid, actor_name text, occurred_at timestamp with time zone default now() not null);
create table if not exists public.transfer_errors (id bigint default nextval('transfer_errors_id_seq'::regclass) not null, transfer_id bigint, is_manual_entry boolean default false not null, branch_code integer, branch text not null, acc_n text not null, patient_name text, contract text not null, mistake text not null, notes text, code_year integer, code_month integer, is_resolved boolean default false not null, resolved_at timestamp with time zone, created_by uuid not null, created_at timestamp with time zone default now() not null, updated_by uuid, updated_at timestamp with time zone default now() not null, is_archived boolean default false not null, archived_at timestamp with time zone, archived_by uuid, archive_reason text, error_catalog_id integer, contract_id integer, unarchive_reason text, unarchived_at timestamp with time zone, unarchived_by uuid);
create table if not exists public.transfer_exceptions (id bigint default nextval('transfer_exceptions_id_seq'::regclass) not null, transfer_id bigint, barcode_full text not null, branch_code integer, branch_name text, code_year integer, code_month integer, granted_by_id integer, granted_by_name text not null, internal_responsible_name text, exception_notes text, approved_by uuid not null, approved_at timestamp with time zone default now() not null, is_archived boolean default false not null, archived_at timestamp with time zone, archived_by uuid, archive_reason text, updated_by uuid, updated_at timestamp with time zone default now() not null, unarchive_reason text, unarchived_at timestamp with time zone, unarchived_by uuid);
create table if not exists public.transfer_lifecycle_events (id bigint default nextval('transfer_lifecycle_events_id_seq'::regclass) not null, barcode_full text not null, transfer_id bigint, event_type text not null, event_title_ar text not null, event_details text, from_status text, to_status text, branch_code integer, branch_name text, actor_id uuid, actor_name text, metadata jsonb default '{}'::jsonb, occurred_at timestamp with time zone default now() not null);
create table if not exists public.transfers (id bigint default nextval('transfers_id_seq'::regclass) not null, barcode_full text not null, entry_method text not null, branch_code integer, branch_name text, code_year integer, code_month integer, sequence_no text, status text default 'pending_relations'::text not null, relations_rep_name text, relations_notes text, relations_received_at timestamp with time zone, relations_received_by uuid, exception_granted_by text, exception_notes text, received_by uuid not null, received_at timestamp with time zone default now() not null, delivered_to_sorting_by uuid, delivered_to_sorting_at timestamp with time zone, updated_by uuid, updated_at timestamp with time zone default now() not null, is_archived boolean default false not null, archived_at timestamp with time zone, archived_by uuid, archive_reason text, cancel_reason text, cancelled_at timestamp with time zone, cancelled_by uuid, unarchive_reason text, unarchived_at timestamp with time zone, unarchived_by uuid, receipt_notes text, patient_name text, contract text);
create table if not exists public.ui_lookup_lists (id integer default nextval('ui_lookup_lists_id_seq'::regclass) not null, list_type text not null, item_value text not null, sort_order integer default 10 not null, is_active boolean default true not null, created_at timestamp with time zone default now() not null);
create table if not exists public.ui_navigation_items (id integer default nextval('ui_navigation_items_id_seq'::regclass) not null, nav_key text not null, label_ar text not null, icon_name text not null, route_path text not null, required_perm_key text, sort_order integer default 10 not null, is_visible boolean default true not null, badge_color text);
create table if not exists public.ui_settings (id integer default 1 not null, app_title text default 'نظام استلام ومتابعة التحويلات'::text not null, company_name text default 'إدارة المراجعة والفرز'::text not null, logo_url text, primary_color text default '#0F4C81'::text not null, accent_color text default '#16A34A'::text not null, danger_color text default '#DC2626'::text not null, warning_color text default '#D97706'::text not null, theme_mode text default 'light'::text not null, enable_scanner_sound boolean default true not null, auto_focus_barcode boolean default true not null, allow_manual_code_entry boolean default true not null, require_exception_notes boolean default true not null, require_relations_notes boolean default false not null, default_landing_screen text default 'screen.receiving'::text not null, announcement_banner text, is_banner_active boolean default false not null, updated_by uuid, updated_at timestamp with time zone default now() not null);
create table if not exists public.user_activity_sessions (id bigint default nextval('user_activity_sessions_id_seq'::regclass) not null, user_id uuid not null, username text, full_name text, event_type text not null, details text, screen_name text, ip_address text, user_agent text, created_at timestamp with time zone default now() not null);
create table if not exists public.user_permission_overrides (user_id uuid not null, permission_id integer not null, is_granted boolean not null, updated_by uuid, updated_at timestamp with time zone default now() not null);
alter table public.audit_logs add constraint audit_logs_pkey PRIMARY KEY (id);
alter table public.branch_dispatches add constraint branch_dispatches_pkey PRIMARY KEY (id);
alter table public.branch_receipt_scans add constraint branch_receipt_scans_department_check CHECK ((department = ANY (ARRAY['تواصل'::text, 'حسابات'::text])));
alter table public.branch_receipt_scans add constraint branch_receipt_scans_kind_check CHECK ((kind = ANY (ARRAY['مكرر'::text, 'كود غير موجود'::text])));
alter table public.branch_receipt_scans add constraint branch_receipt_scans_pkey PRIMARY KEY (id);
alter table public.branch_receipts add constraint branch_receipts_department_check CHECK ((department = ANY (ARRAY['تواصل'::text, 'حسابات'::text])));
alter table public.branch_receipts add constraint branch_receipts_kind_check CHECK ((kind = ANY (ARRAY['استلام'::text, 'إلغاء'::text])));
alter table public.branch_receipts add constraint branch_receipts_pkey PRIMARY KEY (id);
alter table public.branches add constraint branches_branch_code_key UNIQUE (branch_code);
alter table public.branches add constraint branches_pkey PRIMARY KEY (id);
alter table public.cash_excluded_codes add constraint cash_excluded_codes_pkey PRIMARY KEY (scope);
alter table public.contracts add constraint contracts_contract_code_key UNIQUE (contract_code);
alter table public.contracts add constraint contracts_contract_name_key UNIQUE (contract_name);
alter table public.contracts add constraint contracts_pkey PRIMARY KEY (id);
alter table public.error_catalog add constraint error_catalog_error_code_key UNIQUE (error_code);
alter table public.error_catalog add constraint error_catalog_mistake_title_key UNIQUE (mistake_title);
alter table public.error_catalog add constraint error_catalog_pkey PRIMARY KEY (id);
alter table public.error_catalog add constraint error_catalog_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])));
alter table public.exception_authorities add constraint exception_authorities_authority_type_check CHECK ((authority_type = ANY (ARRAY['grantor'::text, 'internal_responsible'::text, 'both'::text])));
alter table public.exception_authorities add constraint exception_authorities_person_name_key UNIQUE (person_name);
alter table public.exception_authorities add constraint exception_authorities_pkey PRIMARY KEY (id);
alter table public.permissions add constraint permissions_perm_key_key UNIQUE (perm_key);
alter table public.permissions add constraint permissions_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['reviewer'::text, 'supervisor'::text, 'relations'::text, 'admin'::text])));
alter table public.profiles add constraint profiles_username_key UNIQUE (username);
alter table public.relations_cases add constraint relations_cases_case_status_check CHECK ((case_status = ANY (ARRAY['pending'::text, 'in_progress'::text, 'received_for_sorting'::text, 'cancelled'::text])));
alter table public.relations_cases add constraint relations_cases_pkey PRIMARY KEY (id);
alter table public.relations_reps add constraint relations_reps_pkey PRIMARY KEY (id);
alter table public.relations_reps add constraint relations_reps_rep_code_key UNIQUE (rep_code);
alter table public.relations_reps add constraint relations_reps_rep_name_key UNIQUE (rep_name);
alter table public.review_counts add constraint review_counts_ajel_codes_check CHECK ((ajel_codes >= 0));
alter table public.review_counts add constraint review_counts_cash_codes_check CHECK ((cash_codes >= 0));
alter table public.review_counts add constraint review_counts_pkey PRIMARY KEY (id);
alter table public.review_counts add constraint review_counts_total_ajel_check CHECK (((total_ajel IS NULL) OR (total_ajel >= 0)));
alter table public.review_counts add constraint review_counts_total_cash_check CHECK (((total_cash IS NULL) OR (total_cash >= 0)));
alter table public.reviewer_activity add constraint reviewer_activity_pkey PRIMARY KEY (id);
alter table public.role_permissions add constraint role_permissions_pkey PRIMARY KEY (role_id, permission_id);
alter table public.roles add constraint roles_pkey PRIMARY KEY (id);
alter table public.roles add constraint roles_role_key_key UNIQUE (role_key);
alter table public.transfer_archive_events add constraint transfer_archive_events_event_type_check CHECK ((event_type = ANY (ARRAY['ARCHIVED'::text, 'UNARCHIVED'::text, 'DELETED_FROM_ARCHIVE'::text])));
alter table public.transfer_archive_events add constraint transfer_archive_events_pkey PRIMARY KEY (id);
alter table public.transfer_archive_events add constraint transfer_archive_events_reason_check CHECK ((length(TRIM(BOTH FROM reason)) > 0));
alter table public.transfer_errors add constraint transfer_errors_pkey PRIMARY KEY (id);
alter table public.transfer_exceptions add constraint transfer_exceptions_pkey PRIMARY KEY (id);
alter table public.transfer_lifecycle_events add constraint transfer_lifecycle_events_event_type_check CHECK ((event_type = ANY (ARRAY['RECEIVED_VALID'::text, 'RECEIVED_PENDING_ERROR'::text, 'RECEIVED_PENDING_RELATIONS'::text, 'RECEIVED_EXCEPTION'::text, 'STATUS_CHANGED'::text, 'DELIVERED_TO_SORTING'::text, 'ERROR_LOGGED'::text, 'ERROR_UPDATED'::text, 'ERROR_RESOLVED'::text, 'DISPATCHED_TO_BRANCH'::text, 'DISPATCH_UPDATED'::text, 'ARCHIVED'::text, 'UNARCHIVED'::text, 'CANCELLED'::text, 'DELETED_FROM_ARCHIVE'::text, 'CODE_CHANGED'::text])));
alter table public.transfer_lifecycle_events add constraint transfer_lifecycle_events_pkey PRIMARY KEY (id);
alter table public.transfers add constraint transfers_barcode_full_key UNIQUE (barcode_full);
alter table public.transfers add constraint transfers_code_month_check CHECK (((code_month >= 1) AND (code_month <= 12)));
alter table public.transfers add constraint transfers_code_year_check CHECK (((code_year >= 2020) AND (code_year <= 2100)));
alter table public.transfers add constraint transfers_entry_method_check CHECK ((entry_method = ANY (ARRAY['barcode'::text, 'manual'::text])));
alter table public.transfers add constraint transfers_pkey PRIMARY KEY (id);
alter table public.transfers add constraint transfers_status_check CHECK ((status = ANY (ARRAY['delivered_to_sorting'::text, 'accepted_exception'::text, 'pending_error'::text, 'pending_relations'::text, 'cancelled'::text])));
alter table public.ui_lookup_lists add constraint ui_lookup_lists_list_type_check CHECK ((list_type = ANY (ARRAY['mistake_type'::text, 'relations_rep'::text, 'exception_grantor'::text])));
alter table public.ui_lookup_lists add constraint ui_lookup_lists_list_type_item_value_key UNIQUE (list_type, item_value);
alter table public.ui_lookup_lists add constraint ui_lookup_lists_pkey PRIMARY KEY (id);
alter table public.ui_navigation_items add constraint ui_navigation_items_nav_key_key UNIQUE (nav_key);
alter table public.ui_navigation_items add constraint ui_navigation_items_pkey PRIMARY KEY (id);
alter table public.ui_settings add constraint ui_settings_id_check CHECK ((id = 1));
alter table public.ui_settings add constraint ui_settings_pkey PRIMARY KEY (id);
alter table public.ui_settings add constraint ui_settings_theme_mode_check CHECK ((theme_mode = ANY (ARRAY['light'::text, 'dark'::text, 'auto'::text])));
alter table public.user_activity_sessions add constraint user_activity_sessions_event_type_check CHECK ((event_type = ANY (ARRAY['LOGIN'::text, 'LOGOUT'::text, 'EXPORT_REPORT'::text, 'VIEW_SENSITIVE'::text, 'FAILED_ACTION'::text])));
alter table public.user_activity_sessions add constraint user_activity_sessions_pkey PRIMARY KEY (id);
alter table public.user_permission_overrides add constraint user_permission_overrides_pkey PRIMARY KEY (user_id, permission_id);
alter table public.audit_logs add constraint audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id);
alter table public.branch_dispatches add constraint branch_dispatches_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id);
alter table public.branch_dispatches add constraint branch_dispatches_dispatched_by_fkey FOREIGN KEY (dispatched_by) REFERENCES profiles(id);
alter table public.branch_dispatches add constraint branch_dispatches_original_branch_code_fkey FOREIGN KEY (original_branch_code) REFERENCES branches(branch_code);
alter table public.branch_dispatches add constraint branch_dispatches_target_branch_code_fkey FOREIGN KEY (target_branch_code) REFERENCES branches(branch_code);
alter table public.branch_dispatches add constraint branch_dispatches_transfer_id_fkey FOREIGN KEY (transfer_id) REFERENCES transfers(id);
alter table public.branch_dispatches add constraint branch_dispatches_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.branch_receipt_scans add constraint branch_receipt_scans_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES profiles(id);
alter table public.branch_receipts add constraint branch_receipts_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES profiles(id);
alter table public.branch_receipts add constraint branch_receipts_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES profiles(id);
alter table public.branch_receipts add constraint branch_receipts_ref_id_fkey FOREIGN KEY (ref_id) REFERENCES branch_receipts(id);
alter table public.cash_excluded_codes add constraint cash_excluded_codes_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.error_catalog add constraint error_catalog_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.profiles add constraint profiles_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id);
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(id);
alter table public.relations_cases add constraint relations_cases_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id);
alter table public.relations_cases add constraint relations_cases_branch_code_fkey FOREIGN KEY (branch_code) REFERENCES branches(branch_code);
alter table public.relations_cases add constraint relations_cases_opened_by_fkey FOREIGN KEY (opened_by) REFERENCES profiles(id);
alter table public.relations_cases add constraint relations_cases_received_by_fkey FOREIGN KEY (received_by) REFERENCES profiles(id);
alter table public.relations_cases add constraint relations_cases_rep_id_fkey FOREIGN KEY (rep_id) REFERENCES relations_reps(id);
alter table public.relations_cases add constraint relations_cases_transfer_id_fkey FOREIGN KEY (transfer_id) REFERENCES transfers(id) ON DELETE SET NULL;
alter table public.relations_cases add constraint relations_cases_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.relations_reps add constraint relations_reps_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.role_permissions add constraint role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;
alter table public.role_permissions add constraint role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE;
alter table public.transfer_archive_events add constraint transfer_archive_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id);
alter table public.transfer_errors add constraint transfer_errors_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id);
alter table public.transfer_errors add constraint transfer_errors_branch_code_fkey FOREIGN KEY (branch_code) REFERENCES branches(branch_code);
alter table public.transfer_errors add constraint transfer_errors_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES contracts(id);
alter table public.transfer_errors add constraint transfer_errors_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.transfer_errors add constraint transfer_errors_error_catalog_id_fkey FOREIGN KEY (error_catalog_id) REFERENCES error_catalog(id);
alter table public.transfer_errors add constraint transfer_errors_transfer_id_fkey FOREIGN KEY (transfer_id) REFERENCES transfers(id) ON DELETE SET NULL;
alter table public.transfer_errors add constraint transfer_errors_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.transfer_exceptions add constraint transfer_exceptions_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES profiles(id);
alter table public.transfer_exceptions add constraint transfer_exceptions_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id);
alter table public.transfer_exceptions add constraint transfer_exceptions_branch_code_fkey FOREIGN KEY (branch_code) REFERENCES branches(branch_code);
alter table public.transfer_exceptions add constraint transfer_exceptions_granted_by_id_fkey FOREIGN KEY (granted_by_id) REFERENCES exception_authorities(id);
alter table public.transfer_exceptions add constraint transfer_exceptions_transfer_id_fkey FOREIGN KEY (transfer_id) REFERENCES transfers(id) ON DELETE SET NULL;
alter table public.transfer_exceptions add constraint transfer_exceptions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.transfer_lifecycle_events add constraint transfer_lifecycle_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id);
alter table public.transfer_lifecycle_events add constraint transfer_lifecycle_events_branch_code_fkey FOREIGN KEY (branch_code) REFERENCES branches(branch_code);
alter table public.transfer_lifecycle_events add constraint transfer_lifecycle_events_transfer_id_fkey FOREIGN KEY (transfer_id) REFERENCES transfers(id) ON DELETE SET NULL;
alter table public.transfers add constraint transfers_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_branch_code_fkey FOREIGN KEY (branch_code) REFERENCES branches(branch_code);
alter table public.transfers add constraint transfers_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_delivered_to_sorting_by_fkey FOREIGN KEY (delivered_to_sorting_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_received_by_fkey FOREIGN KEY (received_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_relations_received_by_fkey FOREIGN KEY (relations_received_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_unarchived_by_fkey FOREIGN KEY (unarchived_by) REFERENCES profiles(id);
alter table public.transfers add constraint transfers_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.ui_navigation_items add constraint ui_navigation_items_required_perm_key_fkey FOREIGN KEY (required_perm_key) REFERENCES permissions(perm_key);
alter table public.ui_settings add constraint ui_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.user_activity_sessions add constraint user_activity_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_permission_overrides add constraint user_permission_overrides_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;
alter table public.user_permission_overrides add constraint user_permission_overrides_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id);
alter table public.user_permission_overrides add constraint user_permission_overrides_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
CREATE INDEX branch_receipt_scans_day_idx ON public.branch_receipt_scans USING btree (receipt_day, department);
CREATE INDEX branch_receipts_day_idx ON public.branch_receipts USING btree (receipt_day, department);
CREATE INDEX branch_receipts_ref_idx ON public.branch_receipts USING btree (ref_id);
CREATE INDEX idx_archive_events_barcode ON public.transfer_archive_events USING btree (barcode_full, occurred_at DESC);
CREATE INDEX idx_audit_action ON public.audit_logs USING btree (action);
CREATE INDEX idx_audit_actor ON public.audit_logs USING btree (actor_id);
CREATE INDEX idx_audit_barcode ON public.audit_logs USING btree (barcode_full);
CREATE INDEX idx_audit_branch ON public.audit_logs USING btree (branch_code);
CREATE INDEX idx_audit_created_at ON public.audit_logs USING btree (created_at DESC);
CREATE INDEX idx_audit_entity ON public.audit_logs USING btree (entity_type, entity_id);
CREATE INDEX idx_branches_code ON public.branches USING btree (branch_code);
CREATE INDEX idx_contracts_name ON public.contracts USING btree (contract_name);
CREATE INDEX idx_dispatches_archived ON public.branch_dispatches USING btree (is_archived);
CREATE INDEX idx_dispatches_dispatched_at ON public.branch_dispatches USING btree (dispatched_at);
CREATE INDEX idx_dispatches_dispatched_by ON public.branch_dispatches USING btree (dispatched_by);
CREATE INDEX idx_dispatches_target_branch ON public.branch_dispatches USING btree (target_branch_code);
CREATE INDEX idx_dispatches_transfer_id ON public.branch_dispatches USING btree (transfer_id);
CREATE INDEX idx_errors_acc_n ON public.transfer_errors USING btree (acc_n);
CREATE INDEX idx_errors_archived ON public.transfer_errors USING btree (is_archived);
CREATE INDEX idx_errors_branch ON public.transfer_errors USING btree (branch);
CREATE INDEX idx_errors_mistake ON public.transfer_errors USING btree (mistake);
CREATE INDEX idx_errors_year_month ON public.transfer_errors USING btree (code_year, code_month);
CREATE INDEX idx_exceptions_barcode ON public.transfer_exceptions USING btree (barcode_full);
CREATE INDEX idx_exceptions_branch ON public.transfer_exceptions USING btree (branch_code);
CREATE INDEX idx_exceptions_grantor ON public.transfer_exceptions USING btree (granted_by_name);
CREATE INDEX idx_exceptions_internal ON public.transfer_exceptions USING btree (internal_responsible_name);
CREATE INDEX idx_lifecycle_actor ON public.transfer_lifecycle_events USING btree (actor_id);
CREATE INDEX idx_lifecycle_barcode ON public.transfer_lifecycle_events USING btree (barcode_full, occurred_at);
CREATE INDEX idx_lifecycle_occurred_at ON public.transfer_lifecycle_events USING btree (occurred_at DESC);
CREATE INDEX idx_lifecycle_transfer_id ON public.transfer_lifecycle_events USING btree (transfer_id, occurred_at);
CREATE INDEX idx_rel_cases_barcode ON public.relations_cases USING btree (barcode_full);
CREATE INDEX idx_rel_cases_branch ON public.relations_cases USING btree (branch_code);
CREATE INDEX idx_rel_cases_rep ON public.relations_cases USING btree (rep_name);
CREATE INDEX idx_rel_cases_status ON public.relations_cases USING btree (case_status);
CREATE INDEX idx_relations_reps_active ON public.relations_reps USING btree (is_active);
CREATE INDEX idx_transfers_archived ON public.transfers USING btree (is_archived);
CREATE INDEX idx_transfers_barcode ON public.transfers USING btree (barcode_full);
CREATE INDEX idx_transfers_branch_code ON public.transfers USING btree (branch_code);
CREATE INDEX idx_transfers_received_at ON public.transfers USING btree (received_at);
CREATE INDEX idx_transfers_received_by ON public.transfers USING btree (received_by);
CREATE INDEX idx_transfers_status ON public.transfers USING btree (status);
CREATE INDEX idx_transfers_year_month ON public.transfers USING btree (code_year, code_month);
CREATE INDEX idx_user_sessions_type ON public.user_activity_sessions USING btree (event_type);
CREATE INDEX idx_user_sessions_user ON public.user_activity_sessions USING btree (user_id, created_at DESC);
CREATE INDEX review_counts_day ON public.review_counts USING btree (work_date);
CREATE INDEX reviewer_activity_day_idx ON public.reviewer_activity USING btree (day);
CREATE INDEX reviewer_activity_reviewer_idx ON public.reviewer_activity USING btree (reviewer_id, day);
CREATE UNIQUE INDEX branch_receipts_one_per_day ON public.branch_receipts USING btree (department, receipt_day, branch_code) WHERE ((kind = 'استلام'::text) AND (cancelled_at IS NULL));
CREATE UNIQUE INDEX review_counts_key ON public.review_counts USING btree (reviewer_id, work_date, branch_code);
CREATE OR REPLACE FUNCTION public.alfa_is_review_supervisor()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.is_active, true) = true
      and p.role in ('admin', 'supervisor')
  );
$function$

CREATE OR REPLACE FUNCTION public.alfa_receive_pending_error(p_barcode text, p_method text, p_branch integer, p_branch_name text, p_year integer, p_month integer, p_seq text, p_patient text, p_contract text, p_mistake text, p_required text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_id bigint; v_actor uuid:=auth.uid(); v_branch text; v_year integer;
BEGIN
 IF v_actor IS NULL OR NOT public.is_active_user()
    OR NOT public.has_permission('transfer.receive') OR NOT public.has_permission('errors.add') THEN
    RAISE EXCEPTION 'ليس لديك صلاحية الاستلام وتسجيل الخطأ'; END IF;
 -- v77: البرنامج بيبعت السنة كاملة (2026). بنقبل رقمين كمان ونحوّلهم لسنة كاملة،
 -- والفحص بقى على السنة الكاملة عشان يطابق transfers_code_year_check (2020..2100).
 v_year := CASE WHEN p_year BETWEEN 0 AND 99 THEN 2000 + p_year ELSE p_year END;
 IF p_method NOT IN ('barcode','manual') OR p_barcode !~ '^[1-9][0-9]+$'
    OR p_seq !~ '^[0-9]+$' OR p_branch NOT BETWEEN 1 AND 999
    OR p_month NOT BETWEEN 1 AND 12 OR v_year NOT BETWEEN 2020 AND 2100 THEN
    RAISE EXCEPTION 'الباركود أو الفترة غير صحيح'; END IF;
 v_branch:=p_branch::text;
 -- v77: الباركود فيه YYMM (آخر رقمين من السنة + الشهر)، مش السنة كاملة.
 IF p_barcode IS DISTINCT FROM v_branch || lpad((v_year % 100)::text,2,'0') || lpad(p_month::text,2,'0') || p_seq THEN
    RAISE EXCEPTION 'الباركود لا يطابق الفرع والسنة والشهر والتسلسل'; END IF;
 -- v95: الملاحظات (p_required) واسم المريض (p_patient) اختياريين. التعاقد ونوع الخطأ إجباريين.
 IF nullif(btrim(p_contract),'') IS NULL
    OR nullif(btrim(p_mistake),'') IS NULL THEN
    RAISE EXCEPTION 'يجب استكمال بيانات الخطأ'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.branches b WHERE b.branch_code=p_branch AND b.is_active) THEN
    RAISE EXCEPTION 'كود الفرع غير موجود أو موقوف'; END IF;
 -- Existing BEFORE/AFTER triggers enforce the rest of the business rules and log lifecycle.
 INSERT INTO public.transfers
 (barcode_full,entry_method,branch_code,branch_name,code_year,code_month,sequence_no,status,received_by,updated_by)
 VALUES(p_barcode,p_method,p_branch,p_branch_name,v_year,p_month,p_seq,'pending_error',v_actor,v_actor)
 RETURNING id INTO v_id;
 INSERT INTO public.transfer_errors
 (transfer_id,is_manual_entry,branch_code,branch,acc_n,patient_name,contract,mistake,notes,
  code_year,code_month,created_by,updated_by)
 VALUES(v_id,false,p_branch,p_branch_name,p_barcode,p_patient,p_contract,p_mistake,p_required,
  v_year,p_month,v_actor,v_actor);
 RETURN v_id;
END;
$function$

CREATE OR REPLACE FUNCTION public.alfa_resolve_pending_error(p_transfer_id bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE t public.transfers%ROWTYPE; v_actor uuid:=auth.uid(); v_count integer;
BEGIN
 IF v_actor IS NULL OR NOT public.is_active_user()
    OR NOT public.has_permission('transfer.resolve_pending') THEN
    RAISE EXCEPTION 'ليست لديك صلاحية تحويل المعلق إلى صحيح'; END IF;
 SELECT * INTO t FROM public.transfers WHERE id=p_transfer_id FOR UPDATE;
 IF NOT FOUND OR t.status<>'pending_error' OR coalesce(t.is_archived,false) THEN
    RAISE EXCEPTION 'التحويل غير موجود أو ليس معلق خطأ أو مؤرشف'; END IF;
 UPDATE public.transfers
 SET status='delivered_to_sorting', updated_by=v_actor, updated_at=now(),
     delivered_to_sorting_by=v_actor,delivered_to_sorting_at=now()
 WHERE id=p_transfer_id;
 UPDATE public.transfer_errors
 SET is_resolved=true,resolved_at=now(),updated_by=v_actor,updated_at=now()
 WHERE transfer_id=p_transfer_id AND NOT coalesce(is_resolved,false)
   AND NOT coalesce(is_archived,false);
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN v_count;
END $function$

CREATE OR REPLACE FUNCTION public.alfa_review_count_add(p_day date, p_branch text, p_cash integer DEFAULT 0, p_ajel integer DEFAULT 0)
 RETURNS review_counts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_row public.review_counts;
begin
  if v_uid is null then
    raise exception 'لازم تسجيل دخول الأول';
  end if;
  if p_day is null then
    raise exception 'التاريخ مطلوب';
  end if;
  if p_branch is null or length(btrim(p_branch)) = 0 then
    raise exception 'الفرع مطلوب';
  end if;

  insert into public.review_counts (reviewer_id, work_date, branch_code, cash_codes, ajel_codes, updated_at)
  values (v_uid, p_day, btrim(p_branch), greatest(coalesce(p_cash, 0), 0), greatest(coalesce(p_ajel, 0), 0), now())
  on conflict (reviewer_id, work_date, branch_code) do update
    set cash_codes = public.review_counts.cash_codes + excluded.cash_codes,
        ajel_codes = public.review_counts.ajel_codes + excluded.ajel_codes,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$function$

CREATE OR REPLACE FUNCTION public.alfa_review_total_set(p_day date, p_branch text, p_cash integer DEFAULT 0, p_ajel integer DEFAULT 0)
 RETURNS review_counts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_row public.review_counts;
begin
  if v_uid is null then
    raise exception 'لازم تسجيل دخول الأول';
  end if;
  if p_day is null then
    raise exception 'التاريخ مطلوب';
  end if;
  if p_branch is null or length(btrim(p_branch)) = 0 then
    raise exception 'الفرع مطلوب';
  end if;

  insert into public.review_counts (reviewer_id, work_date, branch_code, cash_codes, ajel_codes, total_cash, total_ajel, updated_at)
  values (v_uid, p_day, btrim(p_branch), 0, 0, greatest(coalesce(p_cash, 0), 0), greatest(coalesce(p_ajel, 0), 0), now())
  on conflict (reviewer_id, work_date, branch_code) do update
    set total_cash = excluded.total_cash,
        total_ajel = excluded.total_ajel,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$function$

CREATE OR REPLACE FUNCTION public.app_storage_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tables jsonb;
  v_db bigint;
  v_storage bigint;
  v_mau bigint;
  v_count bigint;
  v_app_bytes bigint;
  v_avg bigint;
begin
  if not is_active_admin() then
    raise exception 'not allowed';
  end if;

  select pg_database_size(current_database()) into v_db;

  select coalesce(jsonb_agg(t order by t->>'name'), '[]'::jsonb) into v_tables
  from (
    select jsonb_build_object(
             'name', c.relname,
             'total_bytes', pg_total_relation_size(c.oid),
             'table_bytes', pg_relation_size(c.oid),
             'est_rows', greatest(c.reltuples, 0)::bigint
           ) as t
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','v','m')
  ) s;

  begin
    select coalesce(sum((metadata->>'size')::bigint), 0) into v_storage from storage.objects;
  exception when others then v_storage := 0;
  end;

  begin
    select count(*) into v_mau from auth.users where last_sign_in_at >= date_trunc('month', now());
  exception when others then v_mau := 0;
  end;

  select count(*) into v_count from public.transfers;

  select coalesce(sum(pg_total_relation_size(c.oid)), 0) into v_app_bytes
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname in ('transfers','transfer_lifecycle_events','transfer_errors',
                      'branch_dispatches','relations_cases','transfer_exceptions','audit_logs');

  if v_count >= 20 then
    v_avg := v_app_bytes / v_count;
  else
    v_avg := null;
  end if;

  return jsonb_build_object(
    'database_bytes', v_db,
    'storage_bytes', v_storage,
    'monthly_active_users', v_mau,
    'transfers_count', v_count,
    'avg_bytes_per_transfer', v_avg,
    'tables', v_tables
  );
end $function$

CREATE OR REPLACE FUNCTION public.archive_code_v63(p_barcode text, p_archive boolean, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_reason text := public.v45_clean_archive_reason(p_reason);
  v_transfer public.transfers%rowtype;
  v_errors int := 0;
  v_relations int := 0;
  v_exceptions int := 0;
  v_dispatches int := 0;
begin
  if v_actor is null or not public.is_active_user() then
    raise exception 'لازم تسجيل دخول بحساب نشط';
  end if;
  if v_reason is null then
    raise exception 'سبب العملية مطلوب';
  end if;
  if p_archive then
    if not (public.is_active_admin() or public.has_permission('archive.add')) then
      raise exception 'ليست لديك صلاحية الأرشفة';
    end if;
  else
    if not (public.is_active_admin() or public.has_permission('archive.restore')) then
      raise exception 'ليست لديك صلاحية الإخراج من الأرشيف';
    end if;
  end if;

  select * into v_transfer from public.transfers where barcode_full = p_barcode for update;
  if not found then
    raise exception 'الكود غير موجود';
  end if;
  if p_archive and v_transfer.is_archived then
    raise exception 'الكود مؤرشف بالفعل';
  end if;
  if not p_archive and not v_transfer.is_archived then
    raise exception 'الكود مش في الأرشيف';
  end if;

  update public.transfers
     set is_archived = p_archive,
         archive_reason = case when p_archive then v_reason else archive_reason end,
         archived_at = case when p_archive then now() else null end,
         archived_by = case when p_archive then v_actor else null end,
         unarchive_reason = case when p_archive then null else v_reason end,
         unarchived_at = case when p_archive then null else now() end,
         unarchived_by = case when p_archive then null else v_actor end,
         updated_by = v_actor,
         updated_at = now()
   where id = v_transfer.id;

  update public.transfer_errors
     set is_archived = p_archive,
         archive_reason = case when p_archive then v_reason else archive_reason end,
         archived_at = case when p_archive then now() else null end,
         archived_by = case when p_archive then v_actor else null end,
         unarchive_reason = case when p_archive then null else v_reason end,
         unarchived_at = case when p_archive then null else now() end,
         unarchived_by = case when p_archive then null else v_actor end,
         updated_by = v_actor,
         updated_at = now()
   where acc_n = p_barcode and is_archived = (not p_archive);
  get diagnostics v_errors = row_count;

  update public.relations_cases
     set is_archived = p_archive,
         archive_reason = case when p_archive then v_reason else archive_reason end,
         archived_at = case when p_archive then now() else null end,
         archived_by = case when p_archive then v_actor else null end,
         unarchive_reason = case when p_archive then null else v_reason end,
         unarchived_at = case when p_archive then null else now() end,
         unarchived_by = case when p_archive then null else v_actor end,
         updated_by = v_actor,
         updated_at = now()
   where barcode_full = p_barcode and is_archived = (not p_archive);
  get diagnostics v_relations = row_count;

  update public.transfer_exceptions
     set is_archived = p_archive,
         archive_reason = case when p_archive then v_reason else archive_reason end,
         archived_at = case when p_archive then now() else null end,
         archived_by = case when p_archive then v_actor else null end,
         unarchive_reason = case when p_archive then null else v_reason end,
         unarchived_at = case when p_archive then null else now() end,
         unarchived_by = case when p_archive then null else v_actor end,
         updated_by = v_actor,
         updated_at = now()
   where barcode_full = p_barcode and is_archived = (not p_archive);
  get diagnostics v_exceptions = row_count;

  update public.branch_dispatches
     set is_archived = p_archive,
         archive_reason = case when p_archive then v_reason else archive_reason end,
         archived_at = case when p_archive then now() else null end,
         archived_by = case when p_archive then v_actor else null end,
         unarchive_reason = case when p_archive then null else v_reason end,
         unarchived_at = case when p_archive then null else now() end,
         unarchived_by = case when p_archive then null else v_actor end,
         updated_by = v_actor,
         updated_at = now()
   where barcode_full = p_barcode and is_archived = (not p_archive);
  get diagnostics v_dispatches = row_count;

  return jsonb_build_object(
    'barcode', p_barcode,
    'archived', p_archive,
    'errors', v_errors,
    'relations', v_relations,
    'exceptions', v_exceptions,
    'dispatches', v_dispatches
  );
end
$function$

CREATE OR REPLACE FUNCTION public.br_has_permission(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.is_active, true)
      and (
        exists (
          select 1 from public.roles r
          where r.id = p.role_id and r.role_key = 'admin'
        )
        or (
          (
            exists (
              select 1
              from public.role_permissions rp
              join public.permissions pm on pm.id = rp.permission_id
              where rp.role_id = p.role_id and pm.perm_key = p_key
            )
            or exists (
              select 1
              from public.user_permission_overrides o
              join public.permissions pm on pm.id = o.permission_id
              where o.user_id = p.id and pm.perm_key = p_key and o.is_granted
            )
          )
          and not exists (
            select 1
            from public.user_permission_overrides o2
            join public.permissions pm2 on pm2.id = o2.permission_id
            where o2.user_id = p.id and pm2.perm_key = p_key and o2.is_granted = false
          )
        )
      )
  );
$function$

CREATE OR REPLACE FUNCTION public.br_is_active_user()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and coalesce(p.is_active, true)
  );
$function$

CREATE OR REPLACE FUNCTION public.br_receipt_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_branch_name text;
  ref_row public.branch_receipts%rowtype;
  v_found boolean;
  v_uid uuid;
begin
  v_uid := auth.uid();

  if v_uid is not null and new.employee_id is null then
    raise exception 'الحركة لازم تكون مسجلة باسم مستخدم';
  end if;

  select b.branch_name into v_branch_name
  from public.branches b
  where b.branch_code::text = new.branch_code
  limit 1;

  if new.kind = 'إلغاء' then
    if new.ref_id is null then
      raise exception 'الإلغاء لازم يشاور على حركة الاستلام الأصلية';
    end if;

    select * into ref_row from public.branch_receipts where id = new.ref_id;
    v_found := found;
    if not v_found then
      raise exception 'حركة الاستلام الأصلية مش موجودة';
    end if;
    if ref_row.kind <> 'استلام' then
      raise exception 'الإلغاء بيتم على حركة استلام بس';
    end if;
    if ref_row.cancelled_at is not null then
      raise exception 'الاستلام ده ملغي بالفعل';
    end if;
    if ref_row.received_at < now() - interval '24 hours' then
      raise exception 'مرّ أكثر من 24 ساعة على الاستلام — الإلغاء مقفول';
    end if;
    if v_uid is not null and not public.br_has_permission('branch_receipts.cancel') then
      raise exception 'مش معاك صلاحية إلغاء الاستلام';
    end if;

    -- الإلغاء بياخد يومية الفرع الأصلي زي ما هي
    new.department  := ref_row.department;
    new.receipt_day := ref_row.receipt_day;
    new.branch_code := ref_row.branch_code;
    new.branch_name := ref_row.branch_name;

    update public.branch_receipts
       set cancelled_at = now(), cancelled_by = v_uid
     where id = ref_row.id;

    return new;
  end if;

  if v_uid is not null and not public.br_has_permission('branch_receipts.add') then
    raise exception 'مش معاك صلاحية تسجيل الاستلام';
  end if;

  if v_branch_name is null then
    raise exception 'كود الفرع % غير موجود في قائمة الفروع', new.branch_code;
  end if;
  new.branch_name := v_branch_name;
  return new;
end;
$function$

CREATE OR REPLACE FUNCTION public.can_read_all()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select is_active_admin()
      or exists (
        select 1
        from public.profiles p
        join public.roles r on r.id = p.role_id
        where p.id = auth.uid() and r.role_key = 'supervisor'
      );
$function$

CREATE OR REPLACE FUNCTION public.enforce_dispatch_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_status TEXT; v_archived BOOLEAN;
BEGIN
 IF NOT public.has_permission('dispatch.create') THEN
   RAISE EXCEPTION 'ليست لديك صلاحية تنزيل التحويلات للفروع';
 END IF;
 SELECT status,is_archived INTO v_status,v_archived FROM public.transfers WHERE id=NEW.transfer_id;
 IF v_status IS NULL THEN RAISE EXCEPTION 'التحويل غير موجود'; END IF;
 IF v_archived THEN RAISE EXCEPTION 'لا يمكن تنزيل تحويل موجود في الأرشيف'; END IF;
 IF v_status NOT IN ('cancelled','pending_error','pending_relations') THEN
   RAISE EXCEPTION 'يمكن تنزيل التحويل فقط إذا كان ملغي أو معلق لوجود خطأ أو معلق علاقات عامة';
 END IF;
 IF NEW.target_branch_code IS DISTINCT FROM NEW.original_branch_code AND
    NOT public.has_permission('dispatch.change_branch') THEN
   RAISE EXCEPTION 'ليست لديك صلاحية تغيير فرع التنزيل';
 END IF;
 RETURN NEW;
END $function$

CREATE OR REPLACE FUNCTION public.enforce_dispatch_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_actor uuid := auth.uid();
BEGIN
 IF v_actor IS NULL OR NOT public.is_active_user() THEN
   RAISE EXCEPTION 'يجب تسجيل الدخول بحساب نشط';
 END IF;
 NEW.updated_by:=v_actor; NEW.updated_at:=now();
 IF TG_OP='INSERT' THEN
   IF NEW.dispatched_by IS DISTINCT FROM v_actor THEN
     RAISE EXCEPTION 'لا يمكن تسجيل التنزيل باسم مستخدم آخر';
   END IF;
 ELSE
   IF NEW.original_branch_code IS DISTINCT FROM OLD.original_branch_code OR
      NEW.original_branch_name IS DISTINCT FROM OLD.original_branch_name OR
      NEW.transfer_id IS DISTINCT FROM OLD.transfer_id OR
      NEW.barcode_full IS DISTINCT FROM OLD.barcode_full THEN
     RAISE EXCEPTION 'لا يمكن تعديل الفرع الأصلي أو كود التحويل في حركة التنزيل';
   END IF;
   IF OLD.is_archived THEN
     IF NEW.is_archived THEN RAISE EXCEPTION 'السجل مؤرشف ولا يمكن تعديله'; END IF;
     IF NOT public.has_permission('archive.restore') THEN RAISE EXCEPTION 'ليست لديك صلاحية الإخراج من الأرشيف'; END IF;
     IF nullif(btrim(NEW.archive_reason),'') IS NULL THEN RAISE EXCEPTION 'اكتب سبب إخراج السجل من الأرشيف'; END IF;
     NEW.archived_at:=NULL; NEW.archived_by:=NULL;
   ELSIF NEW.is_archived AND NOT OLD.is_archived THEN
     IF NOT public.has_permission('archive.add') THEN RAISE EXCEPTION 'ليست لديك صلاحية الأرشفة'; END IF;
     IF nullif(btrim(NEW.archive_reason),'') IS NULL THEN RAISE EXCEPTION 'اكتب سبب الأرشفة'; END IF;
     NEW.archived_at:=now(); NEW.archived_by:=v_actor;
   ELSE
     PERFORM public.validate_same_day_edit(OLD.dispatched_at,OLD.dispatched_by,v_actor);
     IF NEW.target_branch_code IS DISTINCT FROM OLD.target_branch_code AND
        NOT public.has_permission('dispatch.change_branch') THEN
       RAISE EXCEPTION 'ليست لديك صلاحية تغيير فرع التنزيل';
     END IF;
   END IF;
 END IF;
 -- كتابة صورة الصف في audit_logs اتشالت من هنا. باقي القواعد زي ما هي.
 RETURN NEW;
END $function$

CREATE OR REPLACE FUNCTION public.enforce_error_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID;
BEGIN
    v_actor := COALESCE(auth.uid(), NEW.updated_by, NEW.created_by);
    NEW.updated_at := NOW();
    NEW.updated_by := v_actor;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_archived = TRUE AND OLD.is_archived = FALSE THEN
            IF NOT public.has_permission('records.archive') THEN
                RAISE EXCEPTION 'ليس لديك صلاحية أرشفة الأخطاء';
            END IF;
            NEW.archived_at := NOW();
            NEW.archived_by := v_actor;
        ELSIF NEW.is_archived = FALSE AND OLD.is_archived = TRUE THEN
            IF NOT public.has_permission('records.unarchive') THEN
                RAISE EXCEPTION 'ليس لديك صلاحية استعادة الأخطاء من الأرشيف';
            END IF;
            NEW.archived_at := NULL;
            NEW.archived_by := NULL;
            NEW.archive_reason := NULL;
        END IF;

        -- v57 (مرجّع تاني): الخطأ المفتوح مش مربوط بيوم ولا بكاتب السجل،
        -- بشرط صلاحية إغلاق التعليق أو تعديل الأخطاء. الخطأ المقفول زي ما هو.
        IF OLD.is_resolved IS TRUE THEN
            PERFORM public.validate_same_day_edit(OLD.created_at, OLD.created_by, v_actor);
        ELSIF NOT (public.is_active_admin()
                   OR public.has_permission('transfer.resolve_pending')
                   OR public.has_permission('errors.edit')) THEN
            -- خطأ مفتوح واللي بيعدّل مراجع عادي: نفس قاعدة اليوم زي الأول
            PERFORM public.validate_same_day_edit(OLD.created_at, OLD.created_by, v_actor);
        END IF;
    END IF;

    -- كتابة صورة الصف في audit_logs اتشالت من هنا. باقي القواعد زي ما هي.
    RETURN NEW;
END;
$function$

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
         public.has_permission('transfer.resolve_pending') OR public.has_permission('transfer.cancel')) THEN
   RAISE EXCEPTION 'صلاحية الأرشفة أو الإخراج لا تسمح بتعديل بيانات التحويل';
 END IF;

 IF NEW.status IS DISTINCT FROM OLD.status THEN
   v_is_pending_to_valid := OLD.status IN ('pending_error','pending_relations') AND NEW.status='delivered_to_sorting';
   IF v_is_pending_to_valid THEN
     IF NOT public.has_permission('transfer.resolve_pending') THEN
       RAISE EXCEPTION 'ليست لديك صلاحية تحويل المعلق إلى مستلم صحيح';
     END IF;
     NEW.delivered_to_sorting_at:=now(); NEW.delivered_to_sorting_by:=v_actor;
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
END $function$

CREATE OR REPLACE FUNCTION public.get_admin_user_audit_feed(p_target_user_id uuid DEFAULT NULL::uuid, p_barcode text DEFAULT NULL::text, p_date_from date DEFAULT NULL::date, p_date_to date DEFAULT NULL::date, p_limit integer DEFAULT 200)
 RETURNS TABLE(log_id bigint, occurred_at timestamp with time zone, actor_id uuid, actor_name text, actor_role text, screen_name text, action text, action_title_ar text, barcode_full text, branch_name text, changed_fields text[], old_data jsonb, new_data jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
BEGIN
    IF NOT public.has_permission('screen.admin_panel') THEN
        RAISE EXCEPTION 'غير مصرح بالاطلاع على سجل مراقبة المستخدمين إلا لمدير النظام';
    END IF;

    RETURN QUERY
    SELECT
        a.id AS log_id,
        a.created_at AS occurred_at,
        a.actor_id,
        COALESCE(a.actor_name, p.full_name, 'غير معروف') AS actor_name,
        a.actor_role,
        a.screen_name,
        a.action,
        COALESCE(a.action_title_ar, a.action || ' - ' || a.entity_type) AS action_title_ar,
        a.barcode_full,
        a.branch_name,
        a.changed_fields,
        a.old_data,
        a.new_data
    FROM public.audit_logs a
    LEFT JOIN public.profiles p ON p.id = a.actor_id
    WHERE (p_target_user_id IS NULL OR a.actor_id = p_target_user_id)
      AND (p_barcode IS NULL OR TRIM(p_barcode) = '' OR a.barcode_full ILIKE '%' || TRIM(p_barcode) || '%')
      AND (p_date_from IS NULL OR (a.created_at AT TIME ZONE 'Africa/Cairo')::DATE >= p_date_from)
      AND (p_date_to IS NULL OR (a.created_at AT TIME ZONE 'Africa/Cairo')::DATE <= p_date_to)
    ORDER BY a.created_at DESC
    LIMIT COALESCE(p_limit, 200);
END;
$function$

CREATE OR REPLACE FUNCTION public.get_code_full_history(p_barcode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_clean_code TEXT := TRIM(p_barcode);
    v_transfer JSONB;
    v_timeline JSONB;
    v_errors JSONB;
    v_dispatches JSONB;
BEGIN
    IF NOT public.is_active_user() THEN
        RAISE EXCEPTION 'لازم تسجيل دخول بحساب نشط';
    END IF;
    SELECT to_jsonb(r.*)
    INTO v_transfer
    FROM public.v_barcode_status_report r
    WHERE r.barcode_full = v_clean_code
    LIMIT 1;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', e.id,
            'event_type', e.event_type,
            'title', e.event_title_ar,
            'details', e.event_details,
            'from_status', e.from_status,
            'to_status', e.to_status,
            'branch_code', e.branch_code,
            'branch_name', e.branch_name,
            'actor_name', e.actor_name,
            'occurred_at', e.occurred_at,
            'metadata', e.metadata
        ) ORDER BY e.occurred_at ASC, e.id ASC
    ), '[]'::JSONB)
    INTO v_timeline
    FROM public.transfer_lifecycle_events e
    WHERE e.barcode_full = v_clean_code;

    SELECT COALESCE(jsonb_agg(to_jsonb(err.*) ORDER BY err.created_at ASC), '[]'::JSONB)
    INTO v_errors
    FROM public.transfer_errors err
    WHERE err.acc_n = v_clean_code AND err.is_archived = FALSE;

    SELECT COALESCE(jsonb_agg(to_jsonb(disp.*) ORDER BY disp.dispatched_at ASC), '[]'::JSONB)
    INTO v_dispatches
    FROM public.branch_dispatches disp
    WHERE disp.barcode_full = v_clean_code AND disp.is_archived = FALSE;

    RETURN jsonb_build_object(
        'barcode_full', v_clean_code,
        'summary', v_transfer,
        'timeline', v_timeline,
        'errors', v_errors,
        'dispatches', v_dispatches
    );
END;
$function$

CREATE OR REPLACE FUNCTION public.get_user_workspace_config()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_user_id UUID := auth.uid();
    v_profile JSONB;
    v_permissions TEXT[];
    v_ui_settings JSONB;
    v_nav_items JSONB;
    v_lookups JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id', p.id,
        'username', p.username,
        'full_name', p.full_name,
        'is_active', p.is_active,
        'role_key', r.role_key,
        'role_name_ar', r.role_name_ar,
        'branch_id', p.branch_id
    )
    INTO v_profile
    FROM public.profiles p
    LEFT JOIN public.roles r ON r.id = p.role_id
    WHERE p.id = v_user_id;

    SELECT ARRAY_AGG(perm.perm_key)
    INTO v_permissions
    FROM public.permissions perm
    WHERE public.has_permission(perm.perm_key) = TRUE;

    SELECT to_jsonb(u.*) INTO v_ui_settings FROM public.ui_settings u WHERE u.id = 1;

    SELECT COALESCE(jsonb_agg(to_jsonb(n.*) ORDER BY n.sort_order), '[]'::JSONB)
    INTO v_nav_items
    FROM public.ui_navigation_items n
    WHERE n.is_visible = TRUE
      AND (n.required_perm_key IS NULL OR public.has_permission(n.required_perm_key) = TRUE);

    SELECT COALESCE(jsonb_agg(to_jsonb(l.*) ORDER BY l.list_type, l.sort_order), '[]'::JSONB)
    INTO v_lookups
    FROM public.ui_lookup_lists l
    WHERE l.is_active = TRUE;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'permissions', COALESCE(v_permissions, ARRAY[]::TEXT[]),
        'ui_settings', v_ui_settings,
        'navigation', v_nav_items,
        'lookups', v_lookups
    );
END;
$function$

CREATE OR REPLACE FUNCTION public.has_permission(p_perm_key text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_active boolean; v_role text;
        v_override boolean; v_has boolean;
BEGIN
  IF v_uid IS NULL OR nullif(btrim(p_perm_key),'') IS NULL THEN RETURN false; END IF;
  SELECT p.is_active,COALESCE(r.role_key,p.role)
  INTO v_active,v_role FROM public.profiles p
  LEFT JOIN public.roles r ON r.id=p.role_id WHERE p.id=v_uid;
  IF NOT COALESCE(v_active,false) THEN RETURN false; END IF;
  SELECT u.is_granted INTO v_override
  FROM public.user_permission_overrides u
  JOIN public.permissions k ON k.id=u.permission_id
  WHERE u.user_id=v_uid AND k.perm_key=p_perm_key LIMIT 1;
  IF v_override IS NOT NULL THEN RETURN v_override; END IF;
  IF v_role='admin' THEN RETURN true; END IF;
  SELECT EXISTS(
    SELECT 1 FROM public.profiles p
    JOIN public.role_permissions rp ON rp.role_id=p.role_id
    JOIN public.permissions k ON k.id=rp.permission_id
    WHERE p.id=v_uid AND k.perm_key=p_perm_key
  ) INTO v_has;
  RETURN COALESCE(v_has,false);
END $function$

CREATE OR REPLACE FUNCTION public.is_active_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.role = 'admin'
          AND COALESCE(p.is_active, FALSE) = TRUE
    );
$function$

CREATE OR REPLACE FUNCTION public.is_active_user()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND COALESCE(p.is_active, FALSE) = TRUE
    );
$function$

CREATE OR REPLACE FUNCTION public.log_code_lifecycle_event(p_barcode_full text, p_transfer_id bigint, p_event_type text, p_event_title_ar text, p_event_details text DEFAULT NULL::text, p_from_status text DEFAULT NULL::text, p_to_status text DEFAULT NULL::text, p_branch_code integer DEFAULT NULL::integer, p_branch_name text DEFAULT NULL::text, p_actor_id uuid DEFAULT NULL::uuid, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID;
    v_actor_name TEXT;
    v_branch_name TEXT;
BEGIN
    IF NOT public.is_active_user() THEN
        RAISE EXCEPTION 'لازم تسجيل دخول بحساب نشط';
    END IF;
    v_actor := COALESCE(p_actor_id, auth.uid());

    IF v_actor IS NOT NULL THEN
        SELECT full_name INTO v_actor_name
        FROM public.profiles
        WHERE id = v_actor;
    END IF;

    v_branch_name := p_branch_name;
    IF v_branch_name IS NULL AND p_branch_code IS NOT NULL THEN
        SELECT branch_name INTO v_branch_name
        FROM public.branches
        WHERE branch_code = p_branch_code;
    END IF;

    INSERT INTO public.transfer_lifecycle_events (
        barcode_full,
        transfer_id,
        event_type,
        event_title_ar,
        event_details,
        from_status,
        to_status,
        branch_code,
        branch_name,
        actor_id,
        actor_name,
        metadata,
        occurred_at
    )
    VALUES (
        TRIM(p_barcode_full),
        p_transfer_id,
        p_event_type,
        p_event_title_ar,
        p_event_details,
        p_from_status,
        p_to_status,
        p_branch_code,
        v_branch_name,
        v_actor,
        COALESCE(v_actor_name, 'النظام'),
        COALESCE(p_metadata, '{}'::JSONB),
        NOW()
    );
END;
$function$

CREATE OR REPLACE FUNCTION public.log_ui_user_action(p_event_type text, p_details text, p_screen_name text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_user_id UUID := auth.uid();
    v_username TEXT;
    v_full_name TEXT;
BEGIN
    IF v_user_id IS NULL THEN RETURN; END IF;

    SELECT username, full_name INTO v_username, v_full_name
    FROM public.profiles WHERE id = v_user_id;

    INSERT INTO public.user_activity_sessions (user_id, username, full_name, event_type, details, screen_name)
    VALUES (v_user_id, v_username, v_full_name, p_event_type, p_details, p_screen_name);

    IF p_event_type = 'LOGIN' THEN
        UPDATE public.profiles SET last_login_at = NOW() WHERE id = v_user_id;
    END IF;
END;
$function$

CREATE OR REPLACE FUNCTION public.set_own_record_archive_v46(p_kind text, p_id bigint, p_archive boolean, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  actor uuid := auth.uid();
  admin boolean;
  outcome bigint;
begin
  if actor is null or not public.is_active_user() or p_id is null or p_archive is null then
    raise exception 'يلزم حساب نشط وسجل وحالة أرشفة محددة';
  end if;
  if not public.has_permission(case when p_archive then 'archive.add' else 'archive.restore' end) then
    raise exception 'ليست لديك صلاحية تنفيذ العملية';
  end if;
  admin := public.is_active_admin();
  -- حصر الصف بالمالك والاتجاه في نفس الكتابة لمنع السباق. فحص السبب يتم
  -- في دالة التريجر نفسها، حتى يكون مطابقاً للكتابة العادية.
  if p_kind = 'error' then
    update public.transfer_errors
      set is_archived=p_archive,
          archive_reason=case when p_archive then p_reason else archive_reason end,
          unarchive_reason=case when not p_archive then p_reason else unarchive_reason end
    where id=p_id and (admin or created_by=actor) and is_archived is distinct from p_archive;
  elsif p_kind = 'relation' then
    update public.relations_cases
      set is_archived=p_archive,
          archive_reason=case when p_archive then p_reason else archive_reason end,
          unarchive_reason=case when not p_archive then p_reason else unarchive_reason end
    where id=p_id and (admin or opened_by=actor) and is_archived is distinct from p_archive;
  elsif p_kind = 'exception' then
    update public.transfer_exceptions
      set is_archived=p_archive,
          archive_reason=case when p_archive then p_reason else archive_reason end,
          unarchive_reason=case when not p_archive then p_reason else unarchive_reason end
    where id=p_id and (admin or approved_by=actor) and is_archived is distinct from p_archive;
  else
    raise exception 'نوع السجل غير مدعوم';
  end if;
  get diagnostics outcome = row_count;
  if outcome <> 1 then raise exception 'السجل غير متاح للعملية أو حالته تغيّرت'; end if;
end;
$function$

CREATE OR REPLACE FUNCTION public.tm_add_error(p_acc text, p_branch text, p_patient text, p_company text, p_mistake text, p_required text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_id bigint;v_transfer bigint;
BEGIN
IF NOT public.tm_is_active() THEN RAISE EXCEPTION 'الحساب غير مفعل';END IF;
IF nullif(btrim(p_patient),'') IS NULL OR nullif(btrim(p_company),'') IS NULL OR nullif(btrim(p_mistake),'') IS NULL OR nullif(btrim(p_required),'') IS NULL THEN RAISE EXCEPTION 'أكمل بيانات الخطأ';END IF;
SELECT id INTO v_transfer FROM public.tm_transfers WHERE barcode=p_acc LIMIT 1;
INSERT INTO public.tm_errors(transfer_id,branch_code,acc,patient,company,mistake,required_action) VALUES(v_transfer,p_branch,p_acc,p_patient,p_company,p_mistake,p_required) RETURNING id INTO v_id;
RETURN v_id;
END$function$

CREATE OR REPLACE FUNCTION public.tm_archive(p_id bigint, p_restore boolean, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE t public.tm_transfers%ROWTYPE;
BEGIN
IF NOT public.tm_is_active() OR nullif(btrim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'صلاحية وسبب الأرشفة مطلوبان';END IF;
SELECT * INTO t FROM public.tm_transfers WHERE id=p_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'السجل غير موجود';END IF;
IF p_restore AND NOT public.tm_is_admin() THEN RAISE EXCEPTION 'إخراج الأرشيف للإدارة فقط'; END IF;
IF p_restore AND t.archived_at IS NULL THEN RAISE EXCEPTION 'السجل ليس في الأرشيف';END IF;
IF NOT p_restore AND t.archived_at IS NOT NULL THEN RAISE EXCEPTION 'السجل مؤرشف بالفعل';END IF;
UPDATE public.tm_transfers SET archived_at=CASE WHEN p_restore THEN NULL ELSE now() END WHERE id=p_id;
INSERT INTO public.tm_events(transfer_id,kind,details) VALUES(p_id,CASE WHEN p_restore THEN 'RESTORE' ELSE 'ARCHIVE' END,jsonb_build_object('reason',p_reason));
END$function$

CREATE OR REPLACE FUNCTION public.tm_change_status(p_id bigint, p_new text, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE t public.tm_transfers%ROWTYPE;v_role text;
BEGIN
IF NOT public.tm_is_active() THEN RAISE EXCEPTION 'الحساب غير مفعل';END IF;
SELECT * INTO t FROM public.tm_transfers WHERE id=p_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'الكود غير موجود';END IF;
IF t.archived_at IS NOT NULL THEN RAISE EXCEPTION 'التحويل في الأرشيف';END IF;
SELECT role INTO v_role FROM public.tm_members WHERE user_id=auth.uid();
IF p_new=t.status THEN RAISE EXCEPTION 'الحالة لم تتغير'; END IF;
IF p_new='cancelled' THEN
 IF v_role NOT IN ('admin','supervisor') OR nullif(btrim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'الإلغاء للمشرف وبسبب إلزامي';END IF;
ELSIF t.status IN ('pending_error','pending_relations') AND p_new='received_correct' THEN NULL;
ELSIF t.received_by=auth.uid() AND (t.last_changed_at AT TIME ZONE 'Africa/Cairo')::date=(now() AT TIME ZONE 'Africa/Cairo')::date AND p_new IN ('received_correct','received_exception','pending_error','pending_relations') THEN
 IF p_new='received_exception' AND (nullif(btrim(t.exception_granted_by),'') IS NULL OR nullif(btrim(t.exception_notes),'') IS NULL) THEN RAISE EXCEPTION 'بيانات الاستثناء ناقصة';END IF;
ELSE RAISE EXCEPTION 'لا يمكن تغيير هذه الحالة بعد نهاية اليوم';END IF;
UPDATE public.tm_transfers SET status=p_new,last_changed_at=now(),cancelled_reason=CASE WHEN p_new='cancelled' THEN p_reason ELSE cancelled_reason END WHERE id=p_id;
INSERT INTO public.tm_events(transfer_id,kind,details) VALUES(p_id,'STATUS_CHANGED',jsonb_build_object('from',t.status,'to',p_new,'reason',coalesce(p_reason,'')));
END$function$

CREATE OR REPLACE FUNCTION public.tm_dispatch(p_id bigint, p_target text, p_notes text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE t public.tm_transfers%ROWTYPE;v_id bigint;
BEGIN
IF NOT public.tm_is_active() THEN RAISE EXCEPTION 'الحساب غير مفعل';END IF;
SELECT * INTO t FROM public.tm_transfers WHERE id=p_id FOR UPDATE;
IF NOT FOUND OR t.archived_at IS NOT NULL OR t.status NOT IN ('cancelled','pending_error','pending_relations') THEN RAISE EXCEPTION 'التنزيل مسموح للملغي أو المعلق فقط';END IF;
IF NOT EXISTS(SELECT 1 FROM public.tm_branches WHERE code=p_target AND active) THEN RAISE EXCEPTION 'فرع التنزيل غير موجود';END IF;
INSERT INTO public.tm_dispatches(transfer_id,original_branch,target_branch,notes) VALUES(t.id,t.branch_code,p_target,p_notes) RETURNING id INTO v_id;
INSERT INTO public.tm_events(transfer_id,kind,details) VALUES(t.id,'DISPATCH',jsonb_build_object('original',t.branch_code,'target',p_target,'notes',coalesce(p_notes,'')));
RETURN v_id;
END$function$

CREATE OR REPLACE FUNCTION public.tm_is_active()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS(SELECT 1 FROM public.tm_members WHERE user_id=auth.uid() AND active)
$function$

CREATE OR REPLACE FUNCTION public.tm_is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS(SELECT 1 FROM public.tm_members WHERE user_id=auth.uid() AND active AND role='admin')
$function$

CREATE OR REPLACE FUNCTION public.tm_receive(p_barcode text, p_branch text, p_period text, p_seq text, p_status text, p_grantor text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_rep text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_id bigint;
BEGIN
IF NOT public.tm_is_active() THEN RAISE EXCEPTION 'الحساب غير مفعل'; END IF;
IF p_status NOT IN ('received_correct','received_exception','pending_error','pending_relations') THEN RAISE EXCEPTION 'حالة الاستلام غير مسموحة'; END IF;
IF p_status='received_exception' AND (nullif(btrim(p_grantor),'') IS NULL OR nullif(btrim(p_notes),'') IS NULL) THEN RAISE EXCEPTION 'مانح الاستثناء والملاحظات مطلوبان'; END IF;
IF p_status='pending_relations' AND nullif(btrim(p_rep),'') IS NULL THEN RAISE EXCEPTION 'اسم مسؤول العلاقات العامة مطلوب'; END IF;
IF p_barcode !~ '^[1-9][0-9]+$' OR length(p_branch) NOT BETWEEN 1 AND 3 OR p_barcode NOT LIKE p_branch||p_period||p_seq THEN RAISE EXCEPTION 'تركيب الكود غير صحيح'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.tm_branches WHERE code=p_branch AND active) THEN RAISE EXCEPTION 'الفرع غير موجود'; END IF;
IF p_period NOT IN (to_char(now() AT TIME ZONE 'Africa/Cairo','YYMM'),to_char((now() AT TIME ZONE 'Africa/Cairo')-interval '1 month','YYMM')) THEN RAISE EXCEPTION 'الفترة يجب أن تكون الشهر الحالي أو السابق'; END IF;
INSERT INTO public.tm_transfers(barcode,branch_code,period,sequence_no,status,exception_granted_by,exception_notes,relations_rep,received_by) VALUES(p_barcode,p_branch,p_period,p_seq,p_status,p_grantor,p_notes,p_rep,auth.uid()) RETURNING id INTO v_id;
-- The original receipt is represented by tm_transfers itself; no duplicate receipt event.
RETURN v_id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'الكود مسجل بالفعل';
END$function$

CREATE OR REPLACE FUNCTION public.trg_fn_audit_dispatches_for_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.dispatched_by);
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.write_admin_audit_log(
            'branch_dispatches',
            NEW.id::TEXT,
            'INSERT',
            'إنزال تحويل إلى فرع',
            NEW.barcode_full,
            NEW.target_branch_code,
            NEW.target_branch_name,
            NULL,
            to_jsonb(NEW),
            v_actor,
            'صفحة إنزال التحويلات'
        );
    ELSIF TG_OP = 'UPDATE' THEN
        PERFORM public.write_admin_audit_log(
            'branch_dispatches',
            NEW.id::TEXT,
            CASE WHEN NEW.is_archived AND NOT OLD.is_archived THEN 'ARCHIVE' ELSE 'UPDATE' END,
            CASE WHEN NEW.is_archived AND NOT OLD.is_archived THEN 'أرشفة حركة إنزال' ELSE 'تعديل حركة إنزال' END,
            NEW.barcode_full,
            NEW.target_branch_code,
            NEW.target_branch_name,
            to_jsonb(OLD),
            to_jsonb(NEW),
            v_actor,
            'صفحة إنزال التحويلات'
        );
    END IF;
    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_audit_errors_for_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.created_by);
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.write_admin_audit_log(
            'transfer_errors',
            NEW.id::TEXT,
            'INSERT',
            CASE WHEN NEW.is_manual_entry THEN 'تسجيل خطأ يدوي' ELSE 'تسجيل خطأ على تحويل' END,
            NEW.acc_n,
            NEW.branch_code,
            NEW.branch,
            NULL,
            to_jsonb(NEW),
            v_actor,
            'صفحة الأخطاء'
        );
    ELSIF TG_OP = 'UPDATE' THEN
        PERFORM public.write_admin_audit_log(
            'transfer_errors',
            NEW.id::TEXT,
            CASE WHEN NEW.is_archived AND NOT OLD.is_archived THEN 'ARCHIVE' ELSE 'UPDATE' END,
            CASE WHEN NEW.is_archived AND NOT OLD.is_archived THEN 'أرشفة سجل خطأ' ELSE 'تعديل بيانات خطأ' END,
            NEW.acc_n,
            NEW.branch_code,
            NEW.branch,
            to_jsonb(OLD),
            to_jsonb(NEW),
            v_actor,
            'صفحة الأخطاء'
        );
    END IF;
    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_dispatches_lifecycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.dispatched_by);
    v_details TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_details := 'تم الإنزال إلى فرع: ' || NEW.target_branch_name || ' (' || NEW.target_branch_code || ')';
        IF NEW.branch_was_modified THEN
            v_details := v_details || ' [تم تعديل الفرع من: ' || COALESCE(NEW.original_branch_name, '') || ']';
        END IF;
        IF NEW.notes IS NOT NULL AND NEW.notes <> '' THEN
            v_details := v_details || ' | ملاحظات: ' || NEW.notes;
        END IF;

        PERFORM public.log_code_lifecycle_event(
            NEW.barcode_full,
            NEW.transfer_id,
            'DISPATCHED_TO_BRANCH',
            'إنزال التحويل إلى الفرع',
            v_details,
            NULL,
            NULL,
            NEW.target_branch_code,
            NEW.target_branch_name,
            v_actor,
            jsonb_build_object(
                'dispatch_id', NEW.id,
                'original_branch_code', NEW.original_branch_code,
                'target_branch_code', NEW.target_branch_code,
                'branch_was_modified', NEW.branch_was_modified
            )
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.is_archived = TRUE AND OLD.is_archived = FALSE THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.transfer_id,
                'ARCHIVED',
                'أرشفة حركة إنزال التحويل للفرع',
                'السبب: ' || NEW.archive_reason,
                NULL,
                NULL,
                NEW.target_branch_code,
                NEW.target_branch_name,
                v_actor
            );
        ELSIF NOT NEW.is_archived AND OLD.is_archived THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full, NEW.transfer_id,
                'UNARCHIVED', 'استعادة حركة الإنزال من الأرشيف',
                'السبب: ' || NEW.unarchive_reason,
                NULL, NULL, NEW.target_branch_code, NEW.target_branch_name, v_actor
            );
        ELSE
            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.transfer_id,
                'DISPATCH_UPDATED',
                'تعديل حركة إنزال التحويل للفرع في نفس اليوم',
                'الفرع المستهدف الحالي: ' || NEW.target_branch_name,
                NULL,
                NULL,
                NEW.target_branch_code,
                NEW.target_branch_name,
                v_actor
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_errors_lifecycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.created_by);
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.log_code_lifecycle_event(
            NEW.acc_n,
            NEW.transfer_id,
            'ERROR_LOGGED',
            CASE WHEN NEW.is_manual_entry THEN 'تسجيل خطأ يدوي على الكود' ELSE 'تسجيل خطأ على التحويل' END,
            'الخطأ: ' || NEW.mistake || ' | المريض: ' || NEW.patient_name || ' | التعاقد: ' || NEW.contract
            || CASE WHEN NEW.notes IS NOT NULL THEN ' | المطلوب/ملاحظات: ' || NEW.notes ELSE '' END,
            NULL,
            'pending_error',
            NEW.branch_code,
            NEW.branch,
            v_actor,
            jsonb_build_object(
                'error_id', NEW.id,
                'patient_name', NEW.patient_name,
                'contract', NEW.contract,
                'mistake', NEW.mistake,
                'notes', NEW.notes,
                'is_manual_entry', NEW.is_manual_entry
            )
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.is_resolved = TRUE AND OLD.is_resolved = FALSE THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.acc_n,
                NEW.transfer_id,
                'ERROR_RESOLVED',
                'تم حل الخطأ المسجل على الكود',
                'الخطأ المحلول: ' || NEW.mistake,
                NULL,
                NULL,
                NEW.branch_code,
                NEW.branch,
                v_actor
            );
        ELSIF NEW.is_archived = TRUE AND OLD.is_archived = FALSE THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.acc_n,
                NEW.transfer_id,
                'ARCHIVED',
                'أرشفة سجل الخطأ',
                'السبب: ' || NEW.archive_reason,
                NULL,
                NULL,
                NEW.branch_code,
                NEW.branch,
                v_actor
            );
        ELSIF NOT NEW.is_archived AND OLD.is_archived THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.acc_n, NEW.transfer_id,
                'UNARCHIVED', 'استعادة سجل الخطأ من الأرشيف',
                'السبب: ' || NEW.unarchive_reason,
                NULL, NULL, NEW.branch_code, NEW.branch, v_actor
            );
        ELSE
            PERFORM public.log_code_lifecycle_event(
                NEW.acc_n,
                NEW.transfer_id,
                'ERROR_UPDATED',
                'تعديل بيانات الخطأ في نفس اليوم',
                'الخطأ: ' || NEW.mistake || COALESCE(' | المطلوب: ' || NEW.notes, ''),
                NULL,
                NULL,
                NEW.branch_code,
                NEW.branch,
                v_actor
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_exceptions_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.approved_by);
BEGIN
    NEW.updated_at := NOW();
    NEW.updated_by := v_actor;

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_archived THEN
            NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL THEN
        RAISE EXCEPTION 'يجب كتابة سبب الأرشفة';
    END IF;
        END IF;
        PERFORM public.log_code_lifecycle_event(
            NEW.barcode_full,
            NEW.transfer_id,
            'RECEIVED_EXCEPTION',
            'تسجيل استثناء على الكود وتسليمه للفرز',
            'مانح الاستثناء: ' || NEW.granted_by_name
            || ' | المسؤول داخل الشركة: ' || NEW.internal_responsible_name
            || COALESCE(' | ملاحظات: ' || NEW.exception_notes, ''),
            NULL,
            'accepted_exception',
            NEW.branch_code,
            NEW.branch_name,
            v_actor,
            jsonb_build_object(
                'exception_id', NEW.id,
                'granted_by_name', NEW.granted_by_name,
                'internal_responsible_name', NEW.internal_responsible_name
            )
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF COALESCE(NEW.is_archived,false) IS DISTINCT FROM COALESCE(OLD.is_archived,false) THEN
    IF auth.uid() IS NULL OR NOT public.is_active_user() OR
       (NOT public.is_active_admin() AND OLD.approved_by IS DISTINCT FROM auth.uid()) THEN
        RAISE EXCEPTION 'الأرشفة والإخراج مسموحان لسجلاتك فقط';
    END IF;
    IF (to_jsonb(NEW) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by'])
       IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by']) THEN
        RAISE EXCEPTION 'الأرشفة أو الإخراج عملية منفصلة عن تعديل بيانات السجل';
    END IF;
    IF NEW.is_archived THEN
        IF NOT public.has_permission('archive.add') THEN RAISE EXCEPTION 'ليس لديك صلاحية أرشفة الاستثناءات'; END IF;
        NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL OR NEW.archive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.archive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب جديد للأرشفة';
    END IF;
        NEW.archived_at := NOW(); NEW.archived_by := v_actor;
        NEW.unarchive_reason := NULL;
    ELSE
        IF NOT public.has_permission('archive.restore') THEN RAISE EXCEPTION 'ليس لديك صلاحية الإخراج من الأرشيف'; END IF;
        NEW.unarchive_reason := public.v45_clean_archive_reason(NEW.unarchive_reason);
    IF NEW.unarchive_reason IS NULL OR NEW.unarchive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.unarchive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب جديد للإخراج من الأرشيف';
    END IF;
        NEW.unarchived_at := NOW(); NEW.unarchived_by := v_actor;
        NEW.archived_at := NULL; NEW.archived_by := NULL; NEW.archive_reason := NULL;
    END IF;
    PERFORM public.log_code_lifecycle_event(
        NEW.barcode_full, NEW.transfer_id,
        CASE WHEN NEW.is_archived THEN 'ARCHIVED' ELSE 'UNARCHIVED' END,
        CASE WHEN NEW.is_archived THEN 'أرشفة سجل الاستثناء' ELSE 'استعادة سجل الاستثناء من الأرشيف' END,
        'السبب: ' || CASE WHEN NEW.is_archived THEN NEW.archive_reason ELSE NEW.unarchive_reason END,
        NULL, NULL, NEW.branch_code, NEW.branch_name, v_actor
    );
            RETURN NEW;
        END IF;

        PERFORM public.validate_same_day_edit(OLD.approved_at, OLD.approved_by, v_actor);

        PERFORM public.log_code_lifecycle_event(
            NEW.barcode_full,
            NEW.transfer_id,
            'STATUS_CHANGED',
            'تعديل بيانات الاستثناء في نفس اليوم',
            'مانح الاستثناء: ' || NEW.granted_by_name || ' | المسؤول داخل الشركة: ' || NEW.internal_responsible_name,
            NULL,
            NULL,
            NEW.branch_code,
            NEW.branch_name,
            v_actor
        );
    END IF;

    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_relations_cases_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.opened_by);
BEGIN
    NEW.updated_at := NOW();
    NEW.updated_by := v_actor;

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_archived THEN
            NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL THEN
        RAISE EXCEPTION 'يجب كتابة سبب الأرشفة';
    END IF;
        END IF;
        PERFORM public.log_code_lifecycle_event(
            NEW.barcode_full,
            NEW.transfer_id,
            'RECEIVED_PENDING_RELATIONS',
            'فتح ملف متابعة علاقات عامة للكود',
            'مسؤول العلاقات: ' || NEW.rep_name || COALESCE(' | ملاحظات: ' || NEW.follow_up_notes, ''),
            NULL,
            'pending_relations',
            NEW.branch_code,
            NEW.branch_name,
            v_actor,
            jsonb_build_object('relations_case_id', NEW.id, 'rep_name', NEW.rep_name)
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF COALESCE(NEW.is_archived,false) IS DISTINCT FROM COALESCE(OLD.is_archived,false) THEN
    IF auth.uid() IS NULL OR NOT public.is_active_user() OR
       (NOT public.is_active_admin() AND OLD.opened_by IS DISTINCT FROM auth.uid()) THEN
        RAISE EXCEPTION 'الأرشفة والإخراج مسموحان لسجلاتك فقط';
    END IF;
    IF (to_jsonb(NEW) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by'])
       IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['is_archived','archive_reason','archived_at','archived_by',
                              'unarchive_reason','unarchived_at','unarchived_by','updated_at','updated_by']) THEN
        RAISE EXCEPTION 'الأرشفة أو الإخراج عملية منفصلة عن تعديل بيانات السجل';
    END IF;
    IF NEW.is_archived THEN
        IF NOT public.has_permission('archive.add') THEN RAISE EXCEPTION 'ليس لديك صلاحية أرشفة سجلات العلاقات'; END IF;
        NEW.archive_reason := public.v45_clean_archive_reason(NEW.archive_reason);
    IF NEW.archive_reason IS NULL OR NEW.archive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.archive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب جديد للأرشفة';
    END IF;
        NEW.archived_at := NOW(); NEW.archived_by := v_actor;
        NEW.unarchive_reason := NULL;
    ELSE
        IF NOT public.has_permission('archive.restore') THEN RAISE EXCEPTION 'ليس لديك صلاحية الإخراج من الأرشيف'; END IF;
        NEW.unarchive_reason := public.v45_clean_archive_reason(NEW.unarchive_reason);
    IF NEW.unarchive_reason IS NULL OR NEW.unarchive_reason IS NOT DISTINCT FROM public.v45_clean_archive_reason(OLD.unarchive_reason) THEN
        RAISE EXCEPTION 'يجب كتابة سبب جديد للإخراج من الأرشيف';
    END IF;
        NEW.unarchived_at := NOW(); NEW.unarchived_by := v_actor;
        NEW.archived_at := NULL; NEW.archived_by := NULL; NEW.archive_reason := NULL;
    END IF;
    PERFORM public.log_code_lifecycle_event(
        NEW.barcode_full, NEW.transfer_id,
        CASE WHEN NEW.is_archived THEN 'ARCHIVED' ELSE 'UNARCHIVED' END,
        CASE WHEN NEW.is_archived THEN 'أرشفة سجل العلاقات العامة' ELSE 'استعادة سجل العلاقات العامة من الأرشيف' END,
        'السبب: ' || CASE WHEN NEW.is_archived THEN NEW.archive_reason ELSE NEW.unarchive_reason END,
        NULL, NULL, NEW.branch_code, NEW.branch_name, v_actor
    );
            RETURN NEW;
        END IF;

        IF NEW.case_status = 'received_for_sorting' AND OLD.case_status <> 'received_for_sorting' THEN
            NEW.received_at := COALESCE(NEW.received_at, NOW());
            NEW.received_by := v_actor;

            IF NEW.transfer_id IS NOT NULL THEN
                UPDATE public.transfers
                SET status = 'delivered_to_sorting',
                    relations_received_at = NEW.received_at,
                    relations_received_by = v_actor,
                    relations_notes = COALESCE(NEW.resolution_notes, NEW.follow_up_notes, relations_notes)
                WHERE id = NEW.transfer_id AND status = 'pending_relations';
            END IF;

            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.transfer_id,
                'DELIVERED_TO_SORTING',
                'استلام التحويل من العلاقات العامة وتسليمه للفرز',
                'مسؤول العلاقات: ' || NEW.rep_name || COALESCE(' | ملاحظات الاستلام: ' || NEW.resolution_notes, ''),
                'pending_relations',
                'delivered_to_sorting',
                NEW.branch_code,
                NEW.branch_name,
                v_actor
            );
        ELSE
            -- v57: ملف العلاقات المفتوح مش مربوط بيوم ولا بكاتب الملف، بشرط صلاحية
            -- استلام معلقات العلاقات أو إغلاق التعليق. الملف المستلم زي ما هو.
            IF OLD.case_status = 'received_for_sorting' THEN
                PERFORM public.validate_same_day_edit(OLD.opened_at, OLD.opened_by, v_actor);
            ELSIF NOT (public.is_active_admin() OR public.has_permission('transfer.resolve_pending')
                       OR public.has_permission('relations.receive_to_sorting')) THEN
                PERFORM public.validate_same_day_edit(OLD.opened_at, OLD.opened_by, v_actor);
            END IF;

            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.transfer_id,
                'STATUS_CHANGED',
                'تحديث متابعة العلاقات العامة',
                'مسؤول العلاقات: ' || NEW.rep_name || COALESCE(' | ملاحظات: ' || NEW.follow_up_notes, ''),
                OLD.case_status,
                NEW.case_status,
                NEW.branch_code,
                NEW.branch_name,
                v_actor
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.trg_fn_transfers_lifecycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_actor UUID := COALESCE(auth.uid(), NEW.updated_by, NEW.received_by);
    v_details TEXT;
    v_ev_type TEXT;
    v_ev_title TEXT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'delivered_to_sorting' THEN
            v_ev_type := 'RECEIVED_VALID';
            v_ev_title := 'استلام تحويل صحيح وتسليمه للفرز';
            v_details := 'طريقة الإدخال: ' || CASE WHEN NEW.entry_method = 'barcode' THEN 'باركود' ELSE 'يدوي' END;
        ELSIF NEW.status = 'pending_error' THEN
            v_ev_type := 'RECEIVED_PENDING_ERROR';
            v_ev_title := 'استلام وتعليق التحويل كخطأ';
            v_details := 'تم توجيه المراجع لشاشة تسجيل الأخطاء';
        ELSIF NEW.status = 'pending_relations' THEN
            v_ev_type := 'RECEIVED_PENDING_RELATIONS';
            v_ev_title := 'استلام وتعليق التحويل للعلاقات العامة';
            v_details := 'مسؤول العلاقات: ' || COALESCE(NEW.relations_rep_name, 'غير محدد')
                         || CASE WHEN NEW.relations_notes IS NOT NULL THEN ' | ملاحظات: ' || NEW.relations_notes ELSE '' END;
        ELSIF NEW.status = 'accepted_exception' THEN
            v_ev_type := 'RECEIVED_EXCEPTION';
            v_ev_title := 'قبول التحويل كاستثناء وتسليمه للفرز';
            v_details := 'مانح الاستثناء: ' || COALESCE(NEW.exception_granted_by, 'غير محدد')
                         || ' | المسؤول داخل الشركة والملاحظات: ' || COALESCE(NEW.exception_notes, '');
        END IF;

        PERFORM public.log_code_lifecycle_event(
            NEW.barcode_full,
            NEW.id,
            v_ev_type,
            v_ev_title,
            v_details,
            NULL,
            NEW.status,
            NEW.branch_code,
            NEW.branch_name,
            v_actor,
            jsonb_build_object(
                'entry_method', NEW.entry_method,
                'code_year', NEW.code_year,
                'code_month', NEW.code_month,
                'sequence_no', NEW.sequence_no,
                'relations_rep_name', NEW.relations_rep_name,
                'exception_granted_by', NEW.exception_granted_by,
                'exception_notes', NEW.exception_notes
            )
        );

    ELSIF TG_OP = 'UPDATE' THEN
        -- حدث الأرشفة أو الاستعادة
        IF NEW.is_archived = TRUE AND OLD.is_archived = FALSE THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.id,
                'ARCHIVED',
                'أرشفة التحويل',
                'السبب: ' || NEW.archive_reason,
                OLD.status,
                NEW.status,
                NEW.branch_code,
                NEW.branch_name,
                v_actor
            );
        ELSIF NEW.is_archived = FALSE AND OLD.is_archived = TRUE THEN
            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.id,
                'UNARCHIVED',
                'استعادة التحويل من الأرشيف',
                'السبب: ' || NEW.unarchive_reason,
                OLD.status,
                NEW.status,
                NEW.branch_code,
                NEW.branch_name,
                v_actor
            );
        END IF;

        -- حدث تغيير الحالة
        IF NEW.status IS DISTINCT FROM OLD.status THEN
            IF OLD.status = 'pending_relations' AND NEW.status = 'delivered_to_sorting' THEN
                v_ev_type := 'DELIVERED_TO_SORTING';
                v_ev_title := 'استلام معلق العلاقات وتسليمه للفرز';
                v_details := 'مسؤول العلاقات: ' || COALESCE(NEW.relations_rep_name, '');
            ELSIF NEW.status = 'delivered_to_sorting' THEN
                v_ev_type := 'DELIVERED_TO_SORTING';
                v_ev_title := 'تسليم التحويل للفرز';
                v_details := 'تم تغيير الحالة من ' || OLD.status || ' إلى تم تسليمه للفرز';
            ELSE
                v_ev_type := 'STATUS_CHANGED';
                v_ev_title := 'تعديل حالة التحويل';
                v_details := 'تغيير الحالة من (' || OLD.status || ') إلى (' || NEW.status || ')';
            END IF;

            PERFORM public.log_code_lifecycle_event(
                NEW.barcode_full,
                NEW.id,
                v_ev_type,
                v_ev_title,
                v_details,
                OLD.status,
                NEW.status,
                NEW.branch_code,
                NEW.branch_name,
                v_actor
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

CREATE OR REPLACE FUNCTION public.v45_clean_archive_reason(value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO 'pg_catalog'
AS $function$
  select case when translate(reason, blank_chars, '') in ('', 'بدونسبب') then null else reason end
  from (select btrim(value, blank_chars) as reason, blank_chars
        from (select U&'\0009\000A\000B\000C\000D\0020\0085\00A0\061C\1680\180E\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\200B\200C\200D\200E\200F\2028\2029\202A\202B\202C\202D\202E\202F\205F\2060\2066\2067\2068\2069\3000\FEFF' as blank_chars) ranges) cleaned;
$function$

CREATE OR REPLACE FUNCTION public.validate_same_day_edit(p_created_at timestamp with time zone, p_owner_id uuid, p_actor_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_record_date DATE;
    v_today DATE;
BEGIN
    -- إذا كان المستخدم يملك صلاحية التجاوز الإداري (مدير النظام) يُسمح له
    IF public.has_permission('records.edit_anytime_override') THEN
        RETURN;
    END IF;

    v_record_date := (p_created_at AT TIME ZONE 'Africa/Cairo')::DATE;
    v_today := (NOW() AT TIME ZONE 'Africa/Cairo')::DATE;

    IF v_record_date <> v_today THEN
        RAISE EXCEPTION 'غير مسموح للمراجع بالتعديل بعد انتهاء نفس اليوم (تاريخ السجل: %)', v_record_date;
    END IF;

    IF p_owner_id IS DISTINCT FROM p_actor_id THEN
        RAISE EXCEPTION 'غير مسموح بالتعديل إلا للمراجع الذي أنشأ السجل في نفس اليوم';
    END IF;
END;
$function$

CREATE OR REPLACE FUNCTION public.write_admin_audit_log(p_entity_type text, p_entity_id text, p_action text, p_action_title_ar text, p_barcode_full text DEFAULT NULL::text, p_branch_code integer DEFAULT NULL::integer, p_branch_name text DEFAULT NULL::text, p_old_data jsonb DEFAULT NULL::jsonb, p_new_data jsonb DEFAULT NULL::jsonb, p_actor_id uuid DEFAULT NULL::uuid, p_screen_name text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_actor UUID := COALESCE(p_actor_id, auth.uid());
    v_actor_name TEXT;
    v_actor_role TEXT;
    v_changed TEXT[] := ARRAY[]::TEXT[];
    v_key TEXT;
BEGIN
    IF v_actor IS NOT NULL THEN
        SELECT p.full_name, COALESCE(r.role_name_ar, p.role)
        INTO v_actor_name, v_actor_role
        FROM public.profiles p
        LEFT JOIN public.roles r ON r.id = p.role_id
        WHERE p.id = v_actor;
    END IF;

    -- حساب الحقول التي تغيرت فعلياً عند التحديث (UPDATE)
    IF p_old_data IS NOT NULL AND p_new_data IS NOT NULL THEN
        FOR v_key IN SELECT jsonb_object_keys(p_new_data)
        LOOP
            IF v_key NOT IN ('updated_at', 'updated_by')
               AND (p_old_data -> v_key) IS DISTINCT FROM (p_new_data -> v_key) THEN
                v_changed := array_append(v_changed, v_key);
            END IF;
        END LOOP;
    END IF;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        action_title_ar,
        barcode_full,
        branch_code,
        branch_name,
        old_data,
        new_data,
        changed_fields,
        actor_id,
        actor_name,
        actor_role,
        screen_name,
        created_at
    )
    VALUES (
        p_entity_type,
        p_entity_id,
        p_action,
        p_action_title_ar,
        p_barcode_full,
        p_branch_code,
        p_branch_name,
        p_old_data,
        p_new_data,
        v_changed,
        v_actor,
        COALESCE(v_actor_name, 'غير معروف'),
        v_actor_role,
        p_screen_name,
        NOW()
    );
END;
$function$

CREATE TRIGGER branch_receipts_rules BEFORE INSERT ON public.branch_receipts FOR EACH ROW EXECUTE FUNCTION br_receipt_rules();
CREATE TRIGGER trg_admin_audit_dispatches AFTER INSERT OR UPDATE ON public.branch_dispatches FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_dispatches_for_admin();
CREATE TRIGGER trg_admin_audit_errors AFTER INSERT OR UPDATE ON public.transfer_errors FOR EACH ROW EXECUTE FUNCTION trg_fn_audit_errors_for_admin();
CREATE TRIGGER trg_after_dispatches_lifecycle AFTER INSERT OR UPDATE ON public.branch_dispatches FOR EACH ROW EXECUTE FUNCTION trg_fn_dispatches_lifecycle();
CREATE TRIGGER trg_after_errors_lifecycle AFTER INSERT OR UPDATE ON public.transfer_errors FOR EACH ROW EXECUTE FUNCTION trg_fn_errors_lifecycle();
CREATE TRIGGER trg_after_transfers_lifecycle AFTER INSERT OR UPDATE ON public.transfers FOR EACH ROW EXECUTE FUNCTION trg_fn_transfers_lifecycle();
CREATE TRIGGER trg_enforce_dispatch_insert BEFORE INSERT ON public.branch_dispatches FOR EACH ROW EXECUTE FUNCTION enforce_dispatch_insert();
CREATE TRIGGER trg_enforce_dispatch_rules BEFORE INSERT OR UPDATE ON public.branch_dispatches FOR EACH ROW EXECUTE FUNCTION enforce_dispatch_rules();
CREATE TRIGGER trg_enforce_error_rules BEFORE INSERT OR UPDATE ON public.transfer_errors FOR EACH ROW EXECUTE FUNCTION enforce_error_rules();
CREATE TRIGGER trg_enforce_transfer_rules BEFORE INSERT OR UPDATE ON public.transfers FOR EACH ROW EXECUTE FUNCTION enforce_transfer_rules();
CREATE TRIGGER trg_exceptions_rules BEFORE INSERT OR UPDATE ON public.transfer_exceptions FOR EACH ROW EXECUTE FUNCTION trg_fn_exceptions_rules();
CREATE TRIGGER trg_relations_cases_rules BEFORE INSERT OR UPDATE ON public.relations_cases FOR EACH ROW EXECUTE FUNCTION trg_fn_relations_cases_rules();
alter table public.audit_logs enable row level security;
alter table public.branch_dispatches enable row level security;
alter table public.branch_receipt_scans enable row level security;
alter table public.branch_receipts enable row level security;
alter table public.branches enable row level security;
alter table public.cash_excluded_codes enable row level security;
alter table public.contracts enable row level security;
alter table public.error_catalog enable row level security;
alter table public.exception_authorities enable row level security;
alter table public.permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.relations_cases enable row level security;
alter table public.relations_reps enable row level security;
alter table public.review_counts enable row level security;
alter table public.reviewer_activity enable row level security;
alter table public.role_permissions enable row level security;
alter table public.roles enable row level security;
alter table public.transfer_archive_events enable row level security;
alter table public.transfer_errors enable row level security;
alter table public.transfer_exceptions enable row level security;
alter table public.transfer_lifecycle_events enable row level security;
alter table public.transfers enable row level security;
alter table public.ui_lookup_lists enable row level security;
alter table public.ui_navigation_items enable row level security;
alter table public.ui_settings enable row level security;
alter table public.user_activity_sessions enable row level security;
alter table public.user_permission_overrides enable row level security;
create policy audit_logs_insert_authenticated on public.audit_logs as permissive for insert to authenticated with check ((is_active_user() AND (actor_id = auth.uid())));
create policy audit_select_admin_only on public.audit_logs as permissive for select to authenticated using (has_permission('screen.admin_panel'::text));
create policy branch_dispatches_delete_archived on public.branch_dispatches as permissive for delete to authenticated using ((is_active_user() AND has_permission('archive.delete'::text) AND COALESCE(is_archived, false)));
create policy branch_dispatches_delete_cleanup on public.branch_dispatches as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy branch_dispatches_read_scope on public.branch_dispatches as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR (has_permission('screen.dispatch'::text) AND (dispatched_by = auth.uid())))));
create policy branch_receipt_scans_insert on public.branch_receipt_scans as permissive for insert to authenticated with check ((br_is_active_user() AND (employee_id = auth.uid()) AND br_has_permission('branch_receipts.add'::text)));
create policy branch_receipt_scans_read on public.branch_receipt_scans as permissive for select to authenticated using (br_is_active_user());
create policy branch_receipts_insert on public.branch_receipts as permissive for insert to authenticated with check ((br_is_active_user() AND (employee_id = auth.uid()) AND (((kind = 'استلام'::text) AND br_has_permission('branch_receipts.add'::text)) OR ((kind = 'إلغاء'::text) AND br_has_permission('branch_receipts.cancel'::text)))));
create policy branch_receipts_read on public.branch_receipts as permissive for select to authenticated using (br_is_active_user());
create policy branches_select_active on public.branches as permissive for select to authenticated using (is_active_user());
create policy branches_select_authenticated on public.branches as permissive for select to authenticated using (is_active_user());
create policy branches_write_admin on public.branches as permissive for all to authenticated using ((is_active_admin() OR has_permission('lookups.manage'::text))) with check ((is_active_admin() OR has_permission('lookups.manage'::text)));
create policy cash_excluded_insert on public.cash_excluded_codes as permissive for insert to authenticated with check (true);
create policy cash_excluded_read on public.cash_excluded_codes as permissive for select to authenticated using (true);
create policy cash_excluded_update on public.cash_excluded_codes as permissive for update to authenticated using (true) with check (true);
create policy contracts_select_active on public.contracts as permissive for select to authenticated using (is_active_user());
create policy contracts_write_admin on public.contracts as permissive for all to authenticated using ((is_active_admin() OR has_permission('lookups.manage'::text))) with check ((is_active_admin() OR has_permission('lookups.manage'::text)));
create policy error_catalog_select_active on public.error_catalog as permissive for select to authenticated using (is_active_user());
create policy error_catalog_write_admin on public.error_catalog as permissive for all to authenticated using ((is_active_admin() OR has_permission('lookups.manage'::text))) with check ((is_active_admin() OR has_permission('lookups.manage'::text)));
create policy exception_authorities_select_active on public.exception_authorities as permissive for select to authenticated using (is_active_user());
create policy exception_authorities_write_admin on public.exception_authorities as permissive for all to authenticated using ((is_active_admin() OR has_permission('lookups.manage'::text))) with check ((is_active_admin() OR has_permission('lookups.manage'::text)));
create policy exceptions_delete_cleanup on public.transfer_exceptions as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy lifecycle_delete_cleanup on public.transfer_lifecycle_events as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy manage_contracts on public.contracts as permissive for all to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy manage_err_catalog on public.error_catalog as permissive for all to authenticated using (has_permission('errors.manage_types'::text)) with check (has_permission('errors.manage_types'::text));
create policy manage_exc_auth on public.exception_authorities as permissive for all to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy manage_rel_reps on public.relations_reps as permissive for all to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy manage_roles_admin on public.roles as permissive for all to authenticated using (has_permission('admin.manage_roles'::text)) with check (has_permission('admin.manage_roles'::text));
create policy manage_ui_lookups_admin on public.ui_lookup_lists as permissive for all to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy manage_ui_nav_admin on public.ui_navigation_items as permissive for all to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy manage_ui_settings_admin on public.ui_settings as permissive for update to authenticated using (has_permission('admin.manage_ui'::text)) with check (has_permission('admin.manage_ui'::text));
create policy permissions_admin_write on public.permissions as permissive for all to authenticated using (is_active_admin()) with check (is_active_admin());
create policy permissions_select_active on public.permissions as permissive for select to authenticated using (is_active_user());
create policy read_err_catalog on public.error_catalog as permissive for select to authenticated using (is_active_user());
create policy read_exc_auth on public.exception_authorities as permissive for select to authenticated using (is_active_user());
create policy read_perms_auth on public.permissions as permissive for select to authenticated using (is_active_user());
create policy read_rel_reps on public.relations_reps as permissive for select to authenticated using (is_active_user());
create policy read_roles_auth on public.roles as permissive for select to authenticated using (is_active_user());
create policy read_ui_lookups_auth on public.ui_lookup_lists as permissive for select to authenticated using (is_active_user());
create policy read_ui_nav_auth on public.ui_navigation_items as permissive for select to authenticated using (is_active_user());
create policy read_ui_settings_auth on public.ui_settings as permissive for select to authenticated using (is_active_user());
create policy rel_cases_delete_admin_only on public.relations_cases as permissive for delete to authenticated using (has_permission('records.delete_hard'::text));
create policy rel_cases_insert_strict on public.relations_cases as permissive for insert to authenticated with check ((is_active_user() AND (has_permission('screen.receiving'::text) OR has_permission('screen.relations'::text))));
create policy rel_cases_update_strict on public.relations_cases as permissive for update to authenticated using ((is_active_user() AND (is_active_admin() OR has_permission('screen.relations'::text)))) with check ((is_active_user() AND ((NOT COALESCE(is_archived, false)) OR has_permission('records.archive'::text))));
create policy relations_cases_delete_cleanup on public.relations_cases as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy relations_cases_read_scope on public.relations_cases as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR ((NOT COALESCE(is_archived, false)) AND ((opened_by = auth.uid()) OR (received_by = auth.uid()))))));
create policy relations_reps_select_active on public.relations_reps as permissive for select to authenticated using (is_active_user());
create policy relations_reps_write_admin on public.relations_reps as permissive for all to authenticated using ((is_active_admin() OR has_permission('lookups.manage'::text))) with check ((is_active_admin() OR has_permission('lookups.manage'::text)));
create policy review_counts_insert on public.review_counts as permissive for insert to authenticated with check ((reviewer_id = auth.uid()));
create policy review_counts_select on public.review_counts as permissive for select to authenticated using (alfa_is_review_supervisor());
create policy review_counts_update on public.review_counts as permissive for update to authenticated using ((reviewer_id = auth.uid())) with check ((reviewer_id = auth.uid()));
create policy reviewer_activity_insert on public.reviewer_activity as permissive for insert to authenticated with check ((reviewer_id = (auth.uid())::text));
create policy reviewer_activity_select on public.reviewer_activity as permissive for select to authenticated using (((reviewer_id = (auth.uid())::text) OR (EXISTS ( SELECT 1
   FROM ((profiles pr
     JOIN role_permissions rp ON ((rp.role_id = pr.role_id)))
     JOIN permissions p ON ((p.id = rp.permission_id)))
  WHERE ((pr.id = auth.uid()) AND (p.perm_key ~~ 'screen.reviewer%'::text)))) OR (EXISTS ( SELECT 1
   FROM (user_permission_overrides o
     JOIN permissions p ON ((p.id = o.permission_id)))
  WHERE ((o.user_id = auth.uid()) AND (p.perm_key ~~ 'screen.reviewer%'::text))))));
create policy roles_admin_write on public.roles as permissive for all to authenticated using (is_active_admin()) with check (is_active_admin());
create policy roles_select_active on public.roles as permissive for select to authenticated using (is_active_user());
create policy sessions_insert_authenticated on public.user_activity_sessions as permissive for insert to authenticated with check ((auth.uid() = user_id));
create policy sessions_select_admin_only on public.user_activity_sessions as permissive for select to authenticated using (has_permission('screen.admin_panel'::text));
create policy tm_audit_read on public.audit_logs as permissive for select to authenticated using ((is_active_admin() OR has_permission('admin.audit'::text)));
create policy tm_dispatch_insert on public.branch_dispatches as permissive for insert to authenticated with check ((is_active_user() AND has_permission('dispatch.create'::text) AND (dispatched_by = auth.uid()) AND (NOT is_archived)));
create policy tm_dispatch_update on public.branch_dispatches as permissive for update to authenticated using ((is_active_user() AND (has_permission('screen.dispatch'::text) OR has_permission('archive.add'::text) OR has_permission('archive.restore'::text)))) with check (is_active_user());
create policy tm_errors_insert on public.transfer_errors as permissive for insert to authenticated with check ((is_active_user() AND has_permission('errors.add'::text) AND (created_by = auth.uid()) AND (NOT is_archived)));
create policy tm_errors_update on public.transfer_errors as permissive for update to authenticated using ((is_active_user() AND has_permission('errors.edit'::text) AND (can_read_all() OR (created_by = auth.uid())))) with check ((is_active_user() AND has_permission('errors.edit'::text)));
create policy tm_overrides_read on public.user_permission_overrides as permissive for select to authenticated using ((is_active_user() AND ((user_id = auth.uid()) OR is_active_admin())));
create policy tm_overrides_write on public.user_permission_overrides as permissive for all to authenticated using ((is_active_admin() AND has_permission('admin.manage_roles'::text))) with check ((is_active_admin() AND has_permission('admin.manage_roles'::text)));
create policy tm_profiles_insert on public.profiles as permissive for insert to authenticated with check (is_active_admin());
create policy tm_profiles_read on public.profiles as permissive for select to authenticated using ((is_active_user() AND ((id = auth.uid()) OR has_permission('users.view'::text))));
create policy tm_profiles_update on public.profiles as permissive for update to authenticated using (is_active_admin()) with check (is_active_admin());
create policy tm_role_permissions_read on public.role_permissions as permissive for select to authenticated using (is_active_user());
create policy tm_role_permissions_write on public.role_permissions as permissive for all to authenticated using ((is_active_admin() AND has_permission('admin.manage_roles'::text))) with check ((is_active_admin() AND has_permission('admin.manage_roles'::text)));
create policy tm_transfers_insert on public.transfers as permissive for insert to authenticated with check ((is_active_user() AND has_permission('transfer.receive'::text) AND (received_by = auth.uid()) AND (NOT is_archived)));
create policy tm_transfers_update on public.transfers as permissive for update to authenticated using ((is_active_user() AND (has_permission('transfer.edit_same_day'::text) OR has_permission('transfer.resolve_pending'::text) OR has_permission('transfer.cancel'::text) OR has_permission('archive.add'::text) OR has_permission('archive.restore'::text)))) with check (is_active_user());
create policy trans_exc_delete_admin_only on public.transfer_exceptions as permissive for delete to authenticated using (has_permission('records.delete_hard'::text));
create policy trans_exc_insert_strict on public.transfer_exceptions as permissive for insert to authenticated with check ((is_active_user() AND has_permission('screen.receiving'::text)));
create policy trans_exc_update_strict on public.transfer_exceptions as permissive for update to authenticated using ((is_active_user() AND (is_active_admin() OR has_permission('screen.receiving'::text)))) with check ((is_active_user() AND ((NOT COALESCE(is_archived, false)) OR has_permission('records.archive'::text))));
create policy transfer_errors_delete_archived on public.transfer_errors as permissive for delete to authenticated using ((is_active_user() AND has_permission('archive.delete'::text) AND COALESCE(is_archived, false)));
create policy transfer_errors_delete_cleanup on public.transfer_errors as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy transfer_errors_read_scope on public.transfer_errors as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR (has_permission('screen.errors'::text) AND (created_by = auth.uid())))));
create policy transfer_exceptions_read_scope on public.transfer_exceptions as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR ((NOT COALESCE(is_archived, false)) AND (approved_by = auth.uid())))));
create policy transfer_lifecycle_events_insert_active on public.transfer_lifecycle_events as permissive for insert to authenticated with check (is_active_user());
create policy transfer_lifecycle_events_select_active on public.transfer_lifecycle_events as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR (actor_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM transfers t
  WHERE ((t.barcode_full = transfer_lifecycle_events.barcode_full) AND (t.received_by = auth.uid())))))));
create policy transfers_delete_archived on public.transfers as permissive for delete to authenticated using ((is_active_user() AND has_permission('archive.delete'::text) AND COALESCE(is_archived, false)));
create policy transfers_delete_cleanup on public.transfers as permissive for delete to authenticated using ((is_active_user() AND is_active_admin() AND has_permission('admin.cleanup'::text)));
create policy transfers_read_scope on public.transfers as permissive for select to authenticated using ((is_active_user() AND (can_read_all() OR (has_permission('screen.receiving'::text) AND (received_by = auth.uid())))));
create policy ui_lookup_lists_admin_write on public.ui_lookup_lists as permissive for all to authenticated using (is_active_admin()) with check (is_active_admin());
create policy ui_lookup_lists_select_active on public.ui_lookup_lists as permissive for select to authenticated using (is_active_user());
create policy ui_navigation_items_admin_write on public.ui_navigation_items as permissive for all to authenticated using (is_active_admin()) with check (is_active_admin());
create policy ui_navigation_items_select_active on public.ui_navigation_items as permissive for select to authenticated using (is_active_user());
create policy ui_settings_admin_write on public.ui_settings as permissive for all to authenticated using (is_active_admin()) with check (is_active_admin());
create policy ui_settings_select_active on public.ui_settings as permissive for select to authenticated using (is_active_user());
grant DELETE on public.audit_logs to authenticated;
grant DELETE on public.audit_logs to service_role;
grant DELETE on public.branch_dispatches to authenticated;
grant DELETE on public.branch_dispatches to service_role;
grant DELETE on public.branch_receipt_scans to service_role;
grant DELETE on public.branch_receipts to service_role;
grant DELETE on public.branches to authenticated;
grant DELETE on public.branches to service_role;
grant DELETE on public.cash_excluded_codes to anon;
grant DELETE on public.cash_excluded_codes to authenticated;
grant DELETE on public.cash_excluded_codes to service_role;
grant DELETE on public.contracts to authenticated;
grant DELETE on public.contracts to service_role;
grant DELETE on public.error_catalog to authenticated;
grant DELETE on public.error_catalog to service_role;
grant DELETE on public.exception_authorities to authenticated;
grant DELETE on public.exception_authorities to service_role;
grant DELETE on public.permissions to authenticated;
grant DELETE on public.permissions to service_role;
grant DELETE on public.profiles to authenticated;
grant DELETE on public.profiles to service_role;
grant DELETE on public.relations_cases to authenticated;
grant DELETE on public.relations_cases to service_role;
grant DELETE on public.relations_reps to authenticated;
grant DELETE on public.relations_reps to service_role;
grant DELETE on public.review_counts to anon;
grant DELETE on public.review_counts to authenticated;
grant DELETE on public.review_counts to service_role;
grant DELETE on public.reviewer_activity to anon;
grant DELETE on public.reviewer_activity to authenticated;
grant DELETE on public.reviewer_activity to service_role;
grant DELETE on public.role_permissions to authenticated;
grant DELETE on public.role_permissions to service_role;
grant DELETE on public.roles to authenticated;
grant DELETE on public.roles to service_role;
grant DELETE on public.transfer_archive_events to authenticated;
grant DELETE on public.transfer_archive_events to service_role;
grant DELETE on public.transfer_errors to authenticated;
grant DELETE on public.transfer_errors to service_role;
grant DELETE on public.transfer_exceptions to authenticated;
grant DELETE on public.transfer_exceptions to service_role;
grant DELETE on public.transfer_lifecycle_events to authenticated;
grant DELETE on public.transfer_lifecycle_events to service_role;
grant DELETE on public.transfers to authenticated;
grant DELETE on public.transfers to service_role;
grant DELETE on public.ui_lookup_lists to authenticated;
grant DELETE on public.ui_lookup_lists to service_role;
grant DELETE on public.ui_navigation_items to authenticated;
grant DELETE on public.ui_navigation_items to service_role;
grant DELETE on public.ui_settings to authenticated;
grant DELETE on public.ui_settings to service_role;
grant DELETE on public.user_activity_sessions to anon;
grant DELETE on public.user_activity_sessions to authenticated;
grant DELETE on public.user_activity_sessions to service_role;
grant DELETE on public.user_permission_overrides to authenticated;
grant DELETE on public.user_permission_overrides to service_role;
-- [اتنقلت 91 سطر صلاحيات على الـviews الستة إلى الملحق في آخر الملف —
--  الـviews نفسها مش موجودة في أي سكربت في الريبو، والصلاحيات عليها بتفشل قبل إنشائها.]
grant INSERT on public.audit_logs to authenticated;
grant INSERT on public.audit_logs to service_role;
grant INSERT on public.branch_dispatches to authenticated;
grant INSERT on public.branch_dispatches to service_role;
grant INSERT on public.branch_receipt_scans to authenticated;
grant INSERT on public.branch_receipt_scans to service_role;
grant INSERT on public.branch_receipts to authenticated;
grant INSERT on public.branch_receipts to service_role;
grant INSERT on public.branches to authenticated;
grant INSERT on public.branches to service_role;
grant INSERT on public.cash_excluded_codes to anon;
grant INSERT on public.cash_excluded_codes to authenticated;
grant INSERT on public.cash_excluded_codes to service_role;
grant INSERT on public.contracts to authenticated;
grant INSERT on public.contracts to service_role;
grant INSERT on public.error_catalog to authenticated;
grant INSERT on public.error_catalog to service_role;
grant INSERT on public.exception_authorities to authenticated;
grant INSERT on public.exception_authorities to service_role;
grant INSERT on public.permissions to authenticated;
grant INSERT on public.permissions to service_role;
grant INSERT on public.profiles to authenticated;
grant INSERT on public.profiles to service_role;
grant INSERT on public.relations_cases to authenticated;
grant INSERT on public.relations_cases to service_role;
grant INSERT on public.relations_reps to authenticated;
grant INSERT on public.relations_reps to service_role;
grant INSERT on public.review_counts to anon;
grant INSERT on public.review_counts to authenticated;
grant INSERT on public.review_counts to service_role;
grant INSERT on public.reviewer_activity to anon;
grant INSERT on public.reviewer_activity to authenticated;
grant INSERT on public.reviewer_activity to service_role;
grant INSERT on public.role_permissions to authenticated;
grant INSERT on public.role_permissions to service_role;
grant INSERT on public.roles to authenticated;
grant INSERT on public.roles to service_role;
grant INSERT on public.transfer_archive_events to authenticated;
grant INSERT on public.transfer_archive_events to service_role;
grant INSERT on public.transfer_errors to authenticated;
grant INSERT on public.transfer_errors to service_role;
grant INSERT on public.transfer_exceptions to authenticated;
grant INSERT on public.transfer_exceptions to service_role;
grant INSERT on public.transfer_lifecycle_events to authenticated;
grant INSERT on public.transfer_lifecycle_events to service_role;
grant INSERT on public.transfers to authenticated;
grant INSERT on public.transfers to service_role;
grant INSERT on public.ui_lookup_lists to authenticated;
grant INSERT on public.ui_lookup_lists to service_role;
grant INSERT on public.ui_navigation_items to authenticated;
grant INSERT on public.ui_navigation_items to service_role;
grant INSERT on public.ui_settings to authenticated;
grant INSERT on public.ui_settings to service_role;
grant INSERT on public.user_activity_sessions to anon;
grant INSERT on public.user_activity_sessions to authenticated;
grant INSERT on public.user_activity_sessions to service_role;
grant INSERT on public.user_permission_overrides to authenticated;
grant INSERT on public.user_permission_overrides to service_role;
grant REFERENCES on public.audit_logs to authenticated;
grant REFERENCES on public.audit_logs to service_role;
grant REFERENCES on public.branch_dispatches to authenticated;
grant REFERENCES on public.branch_dispatches to service_role;
grant REFERENCES on public.branch_receipt_scans to authenticated;
grant REFERENCES on public.branch_receipt_scans to service_role;
grant REFERENCES on public.branch_receipts to authenticated;
grant REFERENCES on public.branch_receipts to service_role;
grant REFERENCES on public.branches to authenticated;
grant REFERENCES on public.branches to service_role;
grant REFERENCES on public.cash_excluded_codes to anon;
grant REFERENCES on public.cash_excluded_codes to authenticated;
grant REFERENCES on public.cash_excluded_codes to service_role;
grant REFERENCES on public.contracts to authenticated;
grant REFERENCES on public.contracts to service_role;
grant REFERENCES on public.error_catalog to authenticated;
grant REFERENCES on public.error_catalog to service_role;
grant REFERENCES on public.exception_authorities to authenticated;
grant REFERENCES on public.exception_authorities to service_role;
grant REFERENCES on public.permissions to authenticated;
grant REFERENCES on public.permissions to service_role;
grant REFERENCES on public.profiles to authenticated;
grant REFERENCES on public.profiles to service_role;
grant REFERENCES on public.relations_cases to authenticated;
grant REFERENCES on public.relations_cases to service_role;
grant REFERENCES on public.relations_reps to authenticated;
grant REFERENCES on public.relations_reps to service_role;
grant REFERENCES on public.review_counts to anon;
grant REFERENCES on public.review_counts to authenticated;
grant REFERENCES on public.review_counts to service_role;
grant REFERENCES on public.reviewer_activity to anon;
grant REFERENCES on public.reviewer_activity to authenticated;
grant REFERENCES on public.reviewer_activity to service_role;
grant REFERENCES on public.role_permissions to authenticated;
grant REFERENCES on public.role_permissions to service_role;
grant REFERENCES on public.roles to authenticated;
grant REFERENCES on public.roles to service_role;
grant REFERENCES on public.transfer_archive_events to authenticated;
grant REFERENCES on public.transfer_archive_events to service_role;
grant REFERENCES on public.transfer_errors to authenticated;
grant REFERENCES on public.transfer_errors to service_role;
grant REFERENCES on public.transfer_exceptions to authenticated;
grant REFERENCES on public.transfer_exceptions to service_role;
grant REFERENCES on public.transfer_lifecycle_events to authenticated;
grant REFERENCES on public.transfer_lifecycle_events to service_role;
grant REFERENCES on public.transfers to authenticated;
grant REFERENCES on public.transfers to service_role;
grant REFERENCES on public.ui_lookup_lists to authenticated;
grant REFERENCES on public.ui_lookup_lists to service_role;
grant REFERENCES on public.ui_navigation_items to authenticated;
grant REFERENCES on public.ui_navigation_items to service_role;
grant REFERENCES on public.ui_settings to authenticated;
grant REFERENCES on public.ui_settings to service_role;
grant REFERENCES on public.user_activity_sessions to anon;
grant REFERENCES on public.user_activity_sessions to authenticated;
grant REFERENCES on public.user_activity_sessions to service_role;
grant REFERENCES on public.user_permission_overrides to authenticated;
grant REFERENCES on public.user_permission_overrides to service_role;
grant SELECT on public.audit_logs to authenticated;
grant SELECT on public.audit_logs to service_role;
grant SELECT on public.branch_dispatches to authenticated;
grant SELECT on public.branch_dispatches to service_role;
grant SELECT on public.branch_receipt_scans to authenticated;
grant SELECT on public.branch_receipt_scans to service_role;
grant SELECT on public.branch_receipts to authenticated;
grant SELECT on public.branch_receipts to service_role;
grant SELECT on public.branches to authenticated;
grant SELECT on public.branches to service_role;
grant SELECT on public.cash_excluded_codes to anon;
grant SELECT on public.cash_excluded_codes to authenticated;
grant SELECT on public.cash_excluded_codes to service_role;
grant SELECT on public.contracts to authenticated;
grant SELECT on public.contracts to service_role;
grant SELECT on public.error_catalog to authenticated;
grant SELECT on public.error_catalog to service_role;
grant SELECT on public.exception_authorities to authenticated;
grant SELECT on public.exception_authorities to service_role;
grant SELECT on public.permissions to authenticated;
grant SELECT on public.permissions to service_role;
grant SELECT on public.profiles to authenticated;
grant SELECT on public.profiles to service_role;
grant SELECT on public.relations_cases to authenticated;
grant SELECT on public.relations_cases to service_role;
grant SELECT on public.relations_reps to authenticated;
grant SELECT on public.relations_reps to service_role;
grant SELECT on public.review_counts to anon;
grant SELECT on public.review_counts to authenticated;
grant SELECT on public.review_counts to service_role;
grant SELECT on public.reviewer_activity to anon;
grant SELECT on public.reviewer_activity to authenticated;
grant SELECT on public.reviewer_activity to service_role;
grant SELECT on public.role_permissions to authenticated;
grant SELECT on public.role_permissions to service_role;
grant SELECT on public.roles to authenticated;
grant SELECT on public.roles to service_role;
grant SELECT on public.transfer_archive_events to authenticated;
grant SELECT on public.transfer_archive_events to service_role;
grant SELECT on public.transfer_errors to authenticated;
grant SELECT on public.transfer_errors to service_role;
grant SELECT on public.transfer_exceptions to authenticated;
grant SELECT on public.transfer_exceptions to service_role;
grant SELECT on public.transfer_lifecycle_events to authenticated;
grant SELECT on public.transfer_lifecycle_events to service_role;
grant SELECT on public.transfers to authenticated;
grant SELECT on public.transfers to service_role;
grant SELECT on public.ui_lookup_lists to authenticated;
grant SELECT on public.ui_lookup_lists to service_role;
grant SELECT on public.ui_navigation_items to authenticated;
grant SELECT on public.ui_navigation_items to service_role;
grant SELECT on public.ui_settings to authenticated;
grant SELECT on public.ui_settings to service_role;
grant SELECT on public.user_activity_sessions to anon;
grant SELECT on public.user_activity_sessions to authenticated;
grant SELECT on public.user_activity_sessions to service_role;
grant SELECT on public.user_permission_overrides to authenticated;
grant SELECT on public.user_permission_overrides to service_role;
grant TRIGGER on public.audit_logs to authenticated;
grant TRIGGER on public.audit_logs to service_role;
grant TRIGGER on public.branch_dispatches to authenticated;
grant TRIGGER on public.branch_dispatches to service_role;
grant TRIGGER on public.branch_receipt_scans to authenticated;
grant TRIGGER on public.branch_receipt_scans to service_role;
grant TRIGGER on public.branch_receipts to authenticated;
grant TRIGGER on public.branch_receipts to service_role;
grant TRIGGER on public.branches to authenticated;
grant TRIGGER on public.branches to service_role;
grant TRIGGER on public.cash_excluded_codes to anon;
grant TRIGGER on public.cash_excluded_codes to authenticated;
grant TRIGGER on public.cash_excluded_codes to service_role;
grant TRIGGER on public.contracts to authenticated;
grant TRIGGER on public.contracts to service_role;
grant TRIGGER on public.error_catalog to authenticated;
grant TRIGGER on public.error_catalog to service_role;
grant TRIGGER on public.exception_authorities to authenticated;
grant TRIGGER on public.exception_authorities to service_role;
grant TRIGGER on public.permissions to authenticated;
grant TRIGGER on public.permissions to service_role;
grant TRIGGER on public.profiles to authenticated;
grant TRIGGER on public.profiles to service_role;
grant TRIGGER on public.relations_cases to authenticated;
grant TRIGGER on public.relations_cases to service_role;
grant TRIGGER on public.relations_reps to authenticated;
grant TRIGGER on public.relations_reps to service_role;
grant TRIGGER on public.review_counts to anon;
grant TRIGGER on public.review_counts to authenticated;
grant TRIGGER on public.review_counts to service_role;
grant TRIGGER on public.reviewer_activity to anon;
grant TRIGGER on public.reviewer_activity to authenticated;
grant TRIGGER on public.reviewer_activity to service_role;
grant TRIGGER on public.role_permissions to authenticated;
grant TRIGGER on public.role_permissions to service_role;
grant TRIGGER on public.roles to authenticated;
grant TRIGGER on public.roles to service_role;
grant TRIGGER on public.transfer_archive_events to authenticated;
grant TRIGGER on public.transfer_archive_events to service_role;
grant TRIGGER on public.transfer_errors to authenticated;
grant TRIGGER on public.transfer_errors to service_role;
grant TRIGGER on public.transfer_exceptions to authenticated;
grant TRIGGER on public.transfer_exceptions to service_role;
grant TRIGGER on public.transfer_lifecycle_events to authenticated;
grant TRIGGER on public.transfer_lifecycle_events to service_role;
grant TRIGGER on public.transfers to authenticated;
grant TRIGGER on public.transfers to service_role;
grant TRIGGER on public.ui_lookup_lists to authenticated;
grant TRIGGER on public.ui_lookup_lists to service_role;
grant TRIGGER on public.ui_navigation_items to authenticated;
grant TRIGGER on public.ui_navigation_items to service_role;
grant TRIGGER on public.ui_settings to authenticated;
grant TRIGGER on public.ui_settings to service_role;
grant TRIGGER on public.user_activity_sessions to anon;
grant TRIGGER on public.user_activity_sessions to authenticated;
grant TRIGGER on public.user_activity_sessions to service_role;
grant TRIGGER on public.user_permission_overrides to authenticated;
grant TRIGGER on public.user_permission_overrides to service_role;
grant TRUNCATE on public.audit_logs to authenticated;
grant TRUNCATE on public.audit_logs to service_role;
grant TRUNCATE on public.branch_dispatches to authenticated;
grant TRUNCATE on public.branch_dispatches to service_role;
grant TRUNCATE on public.branch_receipt_scans to service_role;
grant TRUNCATE on public.branch_receipts to service_role;
grant TRUNCATE on public.branches to authenticated;
grant TRUNCATE on public.branches to service_role;
grant TRUNCATE on public.cash_excluded_codes to anon;
grant TRUNCATE on public.cash_excluded_codes to authenticated;
grant TRUNCATE on public.cash_excluded_codes to service_role;
grant TRUNCATE on public.contracts to authenticated;
grant TRUNCATE on public.contracts to service_role;
grant TRUNCATE on public.error_catalog to authenticated;
grant TRUNCATE on public.error_catalog to service_role;
grant TRUNCATE on public.exception_authorities to authenticated;
grant TRUNCATE on public.exception_authorities to service_role;
grant TRUNCATE on public.permissions to authenticated;
grant TRUNCATE on public.permissions to service_role;
grant TRUNCATE on public.profiles to authenticated;
grant TRUNCATE on public.profiles to service_role;
grant TRUNCATE on public.relations_cases to authenticated;
grant TRUNCATE on public.relations_cases to service_role;
grant TRUNCATE on public.relations_reps to authenticated;
grant TRUNCATE on public.relations_reps to service_role;
grant TRUNCATE on public.review_counts to anon;
grant TRUNCATE on public.review_counts to authenticated;
grant TRUNCATE on public.review_counts to service_role;
grant TRUNCATE on public.reviewer_activity to anon;
grant TRUNCATE on public.reviewer_activity to authenticated;
grant TRUNCATE on public.reviewer_activity to service_role;
grant TRUNCATE on public.role_permissions to authenticated;
grant TRUNCATE on public.role_permissions to service_role;
grant TRUNCATE on public.roles to authenticated;
grant TRUNCATE on public.roles to service_role;
grant TRUNCATE on public.transfer_archive_events to authenticated;
grant TRUNCATE on public.transfer_archive_events to service_role;
grant TRUNCATE on public.transfer_errors to authenticated;
grant TRUNCATE on public.transfer_errors to service_role;
grant TRUNCATE on public.transfer_exceptions to authenticated;
grant TRUNCATE on public.transfer_exceptions to service_role;
grant TRUNCATE on public.transfer_lifecycle_events to authenticated;
grant TRUNCATE on public.transfer_lifecycle_events to service_role;
grant TRUNCATE on public.transfers to authenticated;
grant TRUNCATE on public.transfers to service_role;
grant TRUNCATE on public.ui_lookup_lists to authenticated;
grant TRUNCATE on public.ui_lookup_lists to service_role;
grant TRUNCATE on public.ui_navigation_items to authenticated;
grant TRUNCATE on public.ui_navigation_items to service_role;
grant TRUNCATE on public.ui_settings to authenticated;
grant TRUNCATE on public.ui_settings to service_role;
grant TRUNCATE on public.user_activity_sessions to anon;
grant TRUNCATE on public.user_activity_sessions to authenticated;
grant TRUNCATE on public.user_activity_sessions to service_role;
grant TRUNCATE on public.user_permission_overrides to authenticated;
grant TRUNCATE on public.user_permission_overrides to service_role;
grant UPDATE on public.audit_logs to authenticated;
grant UPDATE on public.audit_logs to service_role;
grant UPDATE on public.branch_dispatches to authenticated;
grant UPDATE on public.branch_dispatches to service_role;
grant UPDATE on public.branch_receipt_scans to service_role;
grant UPDATE on public.branch_receipts to service_role;
grant UPDATE on public.branches to authenticated;
grant UPDATE on public.branches to service_role;
grant UPDATE on public.cash_excluded_codes to anon;
grant UPDATE on public.cash_excluded_codes to authenticated;
grant UPDATE on public.cash_excluded_codes to service_role;
grant UPDATE on public.contracts to authenticated;
grant UPDATE on public.contracts to service_role;
grant UPDATE on public.error_catalog to authenticated;
grant UPDATE on public.error_catalog to service_role;
grant UPDATE on public.exception_authorities to authenticated;
grant UPDATE on public.exception_authorities to service_role;
grant UPDATE on public.permissions to authenticated;
grant UPDATE on public.permissions to service_role;
grant UPDATE on public.profiles to authenticated;
grant UPDATE on public.profiles to service_role;
grant UPDATE on public.relations_cases to authenticated;
grant UPDATE on public.relations_cases to service_role;
grant UPDATE on public.relations_reps to authenticated;
grant UPDATE on public.relations_reps to service_role;
grant UPDATE on public.review_counts to anon;
grant UPDATE on public.review_counts to authenticated;
grant UPDATE on public.review_counts to service_role;
grant UPDATE on public.reviewer_activity to anon;
grant UPDATE on public.reviewer_activity to authenticated;
grant UPDATE on public.reviewer_activity to service_role;
grant UPDATE on public.role_permissions to authenticated;
grant UPDATE on public.role_permissions to service_role;
grant UPDATE on public.roles to authenticated;
grant UPDATE on public.roles to service_role;
grant UPDATE on public.transfer_archive_events to authenticated;
grant UPDATE on public.transfer_archive_events to service_role;
grant UPDATE on public.transfer_errors to authenticated;
grant UPDATE on public.transfer_errors to service_role;
grant UPDATE on public.transfer_exceptions to authenticated;
grant UPDATE on public.transfer_exceptions to service_role;
grant UPDATE on public.transfer_lifecycle_events to authenticated;
grant UPDATE on public.transfer_lifecycle_events to service_role;
grant UPDATE on public.transfers to authenticated;
grant UPDATE on public.transfers to service_role;
grant UPDATE on public.ui_lookup_lists to authenticated;
grant UPDATE on public.ui_lookup_lists to service_role;
grant UPDATE on public.ui_navigation_items to authenticated;
grant UPDATE on public.ui_navigation_items to service_role;
grant UPDATE on public.ui_settings to authenticated;
grant UPDATE on public.ui_settings to service_role;
grant UPDATE on public.user_activity_sessions to anon;
grant UPDATE on public.user_activity_sessions to authenticated;
grant UPDATE on public.user_activity_sessions to service_role;
grant UPDATE on public.user_permission_overrides to authenticated;
grant UPDATE on public.user_permission_overrides to service_role;


-- ============================================================
-- القسم 1 — 01_applied_operations.sql
-- جداول: 1 · دوال: 0 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 0
-- ============================================================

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


-- ============================================================
-- القسم 2 — 02_rpc_receive_atomic.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 02 — استلام تحويل + السجل المرتبط في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل، وإدخال بس.
-- مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده الواجهة كانت بتكتب صف التحويل، وبعده في
-- كتابة تانية منفصلة بتكتب سجل العلاقات أو الاستثناء. لو التانية فشلت،
-- التحويل يفضل «معلق علاقات» من غير سجل علاقات (أو «مقبول كاستثناء»
-- من غير سجل استثناء). الدالة دي بتعمل الاتنين في معاملة واحدة.
--
-- p_child: null أو {"kind":"relations", ...} أو {"kind":"exception", ...}
-- p_idem : مفتاح التكرار من الواجهة. نفس المفتاح = نفس النتيجة، مفيش تكرار.
-- ============================================================

create or replace function public.alfa_receive_atomic(
  p_idem     uuid,
  p_transfer jsonb,
  p_child    jsonb default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_id       bigint;
  v_child_id bigint;
  v_existing jsonb;
  v_kind     text := coalesce(p_child->>'kind', '');
  v_status   text := coalesce(p_transfer->>'status', 'pending_relations');
  v_code     text := nullif(btrim(p_transfer->>'barcode_full'), '');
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

  /* نفس مفتاح الصلاحية اللي الواجهة بتطلبه قبل الاستلام (transfer.receive).
     القاعدة هي اللي بتحكم، مش الشاشة. */
  if not public.has_permission('transfer.receive') then
    raise exception 'ليس لديك صلاحية تسجيل استلام تحويل';
  end if;

  if p_idem is null then
    raise exception 'مفتاح التكرار مطلوب';
  end if;

  if v_code is null then
    raise exception 'كود التحويل مطلوب';
  end if;

  if v_status not in ('delivered_to_sorting', 'pending_relations', 'accepted_exception', 'pending_error', 'cancelled') then
    raise exception 'حالة الاستلام غير مسموحة: %', v_status;
  end if;

  if v_status = 'pending_relations' and v_kind is distinct from 'relations' then
    raise exception 'حالة «معلق علاقات» لازم معاها سجل علاقات في نفس المعاملة';
  end if;

  if v_status = 'accepted_exception' and v_kind is distinct from 'exception' then
    raise exception 'حالة «مقبول كاستثناء» لازم معاها سجل استثناء في نفس المعاملة';
  end if;

  /* إعادة المحاولة بنفس المفتاح: نرجّع نفس النتيجة من غير تنفيذ تاني */
  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  insert into public.transfers (
    barcode_full, entry_method, branch_code, branch_name, code_year, code_month, sequence_no,
    status, relations_rep_name, relations_notes, exception_granted_by, exception_notes,
    received_by, received_at, delivered_to_sorting_by, delivered_to_sorting_at,
    updated_by, updated_at, is_archived, receipt_notes, patient_name, contract
  ) values (
    v_code,
    coalesce(nullif(p_transfer->>'entry_method', ''), 'يدوي'),
    nullif(p_transfer->>'branch_code', '')::int,
    p_transfer->>'branch_name',
    nullif(p_transfer->>'code_year', '')::int,
    nullif(p_transfer->>'code_month', '')::int,
    p_transfer->>'sequence_no',
    v_status,
    nullif(p_transfer->>'relations_rep_name', ''),
    nullif(p_transfer->>'relations_notes', ''),
    nullif(p_transfer->>'exception_granted_by', ''),
    nullif(p_transfer->>'exception_notes', ''),
    v_uid,
    coalesce(nullif(p_transfer->>'received_at', '')::timestamptz, now()),
    nullif(p_transfer->>'delivered_to_sorting_by', '')::uuid,
    nullif(p_transfer->>'delivered_to_sorting_at', '')::timestamptz,
    v_uid,
    now(),
    coalesce((p_transfer->>'is_archived')::boolean, false),
    nullif(p_transfer->>'receipt_notes', ''),
    nullif(p_transfer->>'patient_name', ''),
    nullif(p_transfer->>'contract', '')
  )
  returning id into v_id;

  if v_kind = 'relations' then
    insert into public.relations_cases (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      rep_id, rep_name, follow_up_notes, case_status, opened_by, opened_at,
      is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'rep_id', '')::int,
      coalesce(nullif(p_child->>'rep_name', ''), 'غير محدد'),
      nullif(p_child->>'follow_up_notes', ''),
      coalesce(nullif(p_child->>'case_status', ''), 'pending'),
      v_uid,
      coalesce(nullif(p_child->>'opened_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  elsif v_kind = 'exception' then
    insert into public.transfer_exceptions (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      granted_by_id, granted_by_name, internal_responsible_name, exception_notes,
      approved_by, approved_at, is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'granted_by_id', '')::int,
      coalesce(nullif(p_child->>'granted_by_name', ''), 'غير محدد'),
      nullif(p_child->>'internal_responsible_name', ''),
      nullif(p_child->>'exception_notes', ''),
      v_uid,
      coalesce(nullif(p_child->>'approved_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'receive', jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id, 'duplicate', false);

exception
  when unique_violation then
    raise exception 'الكود مسجل بالفعل' using errcode = '23505';
end;
$$;

revoke all on function public.alfa_receive_atomic(uuid, jsonb, jsonb) from public;
grant execute on function public.alfa_receive_atomic(uuid, jsonb, jsonb) to authenticated;

comment on function public.alfa_receive_atomic(uuid, jsonb, jsonb) is
  'v217 — استلام تحويل وسجل العلاقات/الاستثناء في معاملة واحدة، مع مفتاح تكرار.';


-- ============================================================
-- القسم 3 — 03_rpc_error_dispatch.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 03 — إنزال خطأ إلى فرع + قفل سجل الخطأ في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الإنزال
-- (dispatch.create). مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده الواجهة كانت بتضيف صف branch_dispatches،
-- وبعده في كتابة تانية بتقفل transfer_errors. لو التانية فشلت، الحركة
-- تتسجل والخطأ يفضل مفتوح (أو العكس لو الترتيب اتغيّر).
--
-- لو فيه إنزال مطابق موجود بالفعل (نفس الكود ونفس الفرع المستهدف)، الدالة
-- مابتضيفش واحد تاني — بتقفل الخطأ وترجّع نفس الإنزال، زي ما الواجهة بتعمل.
-- ============================================================

create or replace function public.alfa_error_dispatch(
  p_idem     uuid,
  p_error_id bigint,
  p_dispatch jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_existing  jsonb;
  v_dispatch  bigint;
  v_code      text := nullif(btrim(p_dispatch->>'barcode_full'), '');
  v_target    int  := nullif(p_dispatch->>'target_branch_code', '')::int;
  v_reused    boolean := false;
  v_now       timestamptz := now();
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

  if not public.has_permission('dispatch.create') then
    raise exception 'ليس لديك صلاحية إنزال التحويلات';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_error_id is null then raise exception 'سجل الخطأ مطلوب'; end if;
  if v_code is null or v_target is null then raise exception 'بيانات الإنزال ناقصة'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  if not exists (select 1 from public.transfer_errors where id = p_error_id) then
    raise exception 'سجل الخطأ غير موجود';
  end if;

  select id into v_dispatch
  from public.branch_dispatches
  where barcode_full = v_code
    and target_branch_code = v_target
    and coalesce(is_archived, false) = false
  order by id
  limit 1;

  if v_dispatch is not null then
    v_reused := true;
  else
    insert into public.branch_dispatches (
      transfer_id, barcode_full, original_branch_code, original_branch_name,
      target_branch_code, target_branch_name, branch_was_modified,
      dispatched_by, dispatched_at, notes, is_archived, updated_by, updated_at
    ) values (
      nullif(p_dispatch->>'transfer_id', '')::bigint,
      v_code,
      nullif(p_dispatch->>'original_branch_code', '')::int,
      p_dispatch->>'original_branch_name',
      v_target,
      coalesce(nullif(p_dispatch->>'target_branch_name', ''), ''),
      coalesce((p_dispatch->>'branch_was_modified')::boolean, false),
      v_uid,
      coalesce(nullif(p_dispatch->>'dispatched_at', '')::timestamptz, v_now),
      nullif(p_dispatch->>'notes', ''),
      false,
      v_uid,
      v_now
    )
    returning id into v_dispatch;
  end if;

  update public.transfer_errors
     set is_resolved = true,
         resolved_at = coalesce(resolved_at, v_now),
         updated_by  = v_uid,
         updated_at  = v_now
   where id = p_error_id
     and coalesce(is_resolved, false) = false;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'error_dispatch', jsonb_build_object('dispatch_id', v_dispatch, 'reused', v_reused))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('dispatch_id', v_dispatch, 'reused', v_reused, 'duplicate', false);
end;
$$;

revoke all on function public.alfa_error_dispatch(uuid, bigint, jsonb) from public;
grant execute on function public.alfa_error_dispatch(uuid, bigint, jsonb) to authenticated;

comment on function public.alfa_error_dispatch(uuid, bigint, jsonb) is
  'v217 — إنزال خطأ لفرع وقفل سجل الخطأ في معاملة واحدة، مع مفتاح تكرار.';


-- ============================================================
-- القسم 4 — 04_cash_excluded_codes_lockdown.sql
-- جداول: 0 · دوال: 0 · فهارس: 0 · سياسات RLS: 3 · تريجرات: 0 · grants: 2
-- ============================================================

-- ============================================================
-- 04 — قفل جدول cash_excluded_codes
-- الأمان: أيوه — بيغيّر الأمان فعلاً. بيشيل سياسات (true) ويسحب صلاحيات anon.
--
-- قبل السكربت: أي مستخدم مسجّل (وأي واحد بـ anon key) يقدر يقرا ويكتب
-- قايمة المستثنين من النقدي، فتعديلها بيغيّر نتائج مراجعة النقدي لكل الفروع.
-- بعد السكربت: القراءة لكل مستخدم مفعّل (الواجهة محتاجاها لحساب النقدي)،
-- والكتابة لمدير النظام أو مشرف المراجعة بس، وanon مالوش أي وصول.
--
-- الحذف: مفيش سياسة حذف ولا هتتضاف. الصف واحد (scope = 'all') وبيتحدّث،
-- فالحذف مش محتاج أصلاً.
-- ============================================================

alter table public.cash_excluded_codes enable row level security;

-- 1) السياسات القديمة المفتوحة
drop policy if exists cash_excluded_read   on public.cash_excluded_codes;
drop policy if exists cash_excluded_insert on public.cash_excluded_codes;
drop policy if exists cash_excluded_update on public.cash_excluded_codes;
drop policy if exists cash_excluded_delete on public.cash_excluded_codes;

-- 2) القراءة: أي مستخدم مفعّل (شاشة النقدي بتحسب المستثنين لكل المستخدمين)
create policy cash_excluded_read on public.cash_excluded_codes
  for select
  to authenticated
  using (public.is_active_user());

-- 3) الكتابة: مدير النظام أو مشرف المراجعة بس
create policy cash_excluded_insert on public.cash_excluded_codes
  for insert
  to authenticated
  with check (public.is_active_admin() or public.alfa_is_review_supervisor());

create policy cash_excluded_update on public.cash_excluded_codes
  for update
  to authenticated
  using (public.is_active_admin() or public.alfa_is_review_supervisor())
  with check (public.is_active_admin() or public.alfa_is_review_supervisor());

-- 4) سحب وصول anon بالكامل
revoke all on public.cash_excluded_codes from anon;
revoke all on public.cash_excluded_codes from public;

-- 5) إعادة منح ما تحتاجه الواجهة للمسجّلين (RLS هي اللي بتحكم بعد كده)
grant select, insert, update on public.cash_excluded_codes to authenticated;
grant all on public.cash_excluded_codes to service_role;

comment on table public.cash_excluded_codes is
  'v217 — قايمة أكواد مستثناة من النقدي. قراءة لكل مستخدم مفعّل، كتابة لمدير النظام أو مشرف المراجعة بس.';

-- تحقق سريع بعد التشغيل:
-- select polname, polcmd from pg_policy where polrelid = 'public.cash_excluded_codes'::regclass;


-- ============================================================
-- القسم 5 — 05_branch_work_counts_table.sql
-- جداول: 1 · دوال: 0 · فهارس: 2 · سياسات RLS: 0 · تريجرات: 0 · grants: 0
-- ============================================================

-- ============================================================
-- 05 — جدول أعداد حجم عمل الفروع (v212، سكربت 1 من 3)
-- الأمان: لا — جدول جديد بس، مابيلمسش أي سياسة ولا صلاحية موجودة.
--
-- اللي بيتخزن: عدد أكواد النقدي وعدد أكواد الآجل لكل فرع في اليوم،
-- من ملفات Work amount اللي بتترفع في «مراجعة النقدي». مفيش مبالغ خالص.
-- كل صف = ملف واحد لفرع واحد في يوم واحد. عمود fingerprint فريد،
-- فإعادة رفع نفس الملف بتترمي عليه وما بتزوّدش العدد.
-- ============================================================

create table if not exists public.branch_work_counts (
  id          bigint generated by default as identity primary key,
  branch_code text        not null,
  work_day    date        not null,
  cash_count  integer     not null default 0,
  ajel_count  integer     not null default 0,
  file_name   text,
  fingerprint text        not null,
  created_by  uuid        default auth.uid(),
  created_at  timestamptz not null default now(),
  constraint branch_work_counts_counts_check check (cash_count >= 0 and ajel_count >= 0),
  constraint branch_work_counts_fingerprint_key unique (fingerprint)
);

create index if not exists branch_work_counts_day_idx    on public.branch_work_counts (work_day desc);
create index if not exists branch_work_counts_branch_idx on public.branch_work_counts (branch_code);

comment on table public.branch_work_counts is
  'v212 — عدد أكواد Work amount لكل فرع/يوم (نقدي وآجل). أعداد بس، مفيش مبالغ.';


-- ============================================================
-- القسم 6 — 06_branch_work_counts_read_policy.sql
-- جداول: 0 · دوال: 0 · فهارس: 0 · سياسات RLS: 1 · تريجرات: 0 · grants: 2
-- ============================================================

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


-- ============================================================
-- القسم 7 — 07_alfa_work_volume_add.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 07 — دالة تسجيل الأعداد وقت رفع ملف Work amount (v212، سكربت 3 من 3)
-- الأمان: أيوه — SECURITY DEFINER، والتنفيذ للمسجّلين بس، وإدخال بس.
-- الدالة مابتقراش ولا بترجّع أي بيانات من الجدول، فالمستخدم العادي يقدر
-- يسجّل أعداد الفرع اللي رفعه من غير ما يشوف أرقام الفروع التانية.
--
-- القيم بتتظبط هنا: أعداد سالبة بتتحول لصفر، والتكرار بيتلغي بالـ fingerprint.
-- نفس السكربت اللي اتشغّل على القاعدة الحالية — من غير أي تغيير في المنطق.
-- ============================================================

create or replace function public.alfa_work_volume_add(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_item     jsonb;
  v_inserted integer := 0;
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

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return 0;
  end if;

  for v_item in select * from jsonb_array_elements(p_rows) loop
    continue when coalesce(v_item->>'fingerprint', '') = '';
    continue when coalesce(v_item->>'branch_code', '') = '';
    continue when coalesce(v_item->>'work_day', '') !~ '^\d{4}-\d{2}-\d{2}$';

    insert into public.branch_work_counts
      (branch_code, work_day, cash_count, ajel_count, file_name, fingerprint, created_by)
    values (
      left(v_item->>'branch_code', 12),
      (v_item->>'work_day')::date,
      greatest(0, coalesce((v_item->>'cash_count')::int, 0)),
      greatest(0, coalesce((v_item->>'ajel_count')::int, 0)),
      left(coalesce(v_item->>'file_name', ''), 200),
      left(v_item->>'fingerprint', 200),
      v_uid
    )
    on conflict (fingerprint) do nothing;

    if found then
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return v_inserted;
end;
$$;

revoke all on function public.alfa_work_volume_add(jsonb) from public;
revoke all on function public.alfa_work_volume_add(jsonb) from anon;
grant execute on function public.alfa_work_volume_add(jsonb) to authenticated;


-- ============================================================
-- القسم 8 — 08_alfa_error_branch_summary.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 08 — ملخص الفروع في تقرير الأخطاء، محسوب في القاعدة
-- الأمان: لا — مابيغيّرش أي صلاحية ولا سياسة ولا RLS. الدالة بتشتغل
-- بصلاحيات اللي بيناديها (SECURITY INVOKER، الوضع الافتراضي)، يعني سياسات
-- transfer_errors شغالة عليها زي ما هي: أي مستخدم بيشوف نفس الصفوف اللي
-- بيشوفها في الشاشة، ومفيش فرع بيظهر لحد مش من حقه. قراءة بس، مفيش كتابة.
--
-- الترتيب: يتشغّل بعد 07 (أو أي وقت بعد سكيما الأخطاء). رقمه 08.
-- ملف واحد، تغيير واحد: دالة قراءة واحدة.
--
-- ليه: جدول الفروع جوه تقرير الأخطاء كان بيتجمع من الصفوف المعروضة (٣٠٠ كحد
-- أقصى)، فلو المطابق أكتر الأعداد كانت أقل من الحقيقة. الدالة دي بترجع نفس
-- التجميع بـ group by على كل الصفوف المطابقة، بنفس فلاتر الشاشة.
-- ============================================================

create or replace function public.alfa_error_branch_summary(
  p_from    timestamptz default null,   -- بداية الفترة (فجر القاهرة) أو null
  p_to      timestamptz default null,   -- نهاية الفترة (آخر اليوم بتوقيت القاهرة) أو null
  p_branch  text        default null,   -- اسم الفرع أو كوده، أو null
  p_search  text        default null,   -- نص البحث زي خانة البحث في الشاشة
  p_status  text        default null,   -- 'open' أو 'resolved' أو null لكل الحالات
  p_own     boolean     default false,  -- true = سجلات المستخدم الحالي بس
  p_archived boolean    default false   -- false = استبعد المؤرشف زي الشاشة
) returns table (
  br_name     text,
  br_total    bigint,
  br_open     bigint,
  br_resolved bigint
)
language sql
stable
set search_path = public, pg_temp
as $$
  with base as (
    select
      coalesce(nullif(btrim(e.branch), ''), '-') as branch_name,
      coalesce(e.is_resolved, false)             as is_resolved
    from public.transfer_errors e
    where (p_from   is null or e.created_at >= p_from)
      and (p_to     is null or e.created_at <= p_to)
      and (p_own    is not true or e.created_by = auth.uid())
      and (p_archived is true or coalesce(e.is_archived, false) = false)
      and (
        p_branch is null or btrim(p_branch) = ''
        or btrim(e.branch) = btrim(p_branch)
        or (e.branch_code is not null and btrim(p_branch) ~ '^[0-9]+$' and e.branch_code = btrim(p_branch)::int)
      )
      and (
        p_status is null or p_status = ''
        or (p_status = 'resolved' and coalesce(e.is_resolved, false))
        or (p_status = 'open'     and not coalesce(e.is_resolved, false))
      )
      and (
        p_search is null or btrim(p_search) = ''
        /* نفس الخمس أعمدة اللي الشاشة بتدوّر فيها، ونفس تنضيف النص:
           [%,()] بتتحول مسافة، وبعدها trim، وبعدها ilike. */
        or concat_ws(' ', e.acc_n, e.patient_name, e.branch, e.mistake, e.contract)
           ilike '%' || btrim(regexp_replace(btrim(p_search), '[%,()]', ' ', 'g')) || '%'
      )
  )
  select
    b.branch_name          as br_name,
    count(*)               as br_total,
    count(*) filter (where not b.is_resolved) as br_open,
    count(*) filter (where b.is_resolved)     as br_resolved
  from base b
  group by b.branch_name
  order by count(*) desc, b.branch_name asc;
$$;

revoke all on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) from public;
revoke all on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) from anon;
grant execute on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) to authenticated;

comment on function public.alfa_error_branch_summary(timestamptz, timestamptz, text, text, text, boolean, boolean) is
  'v219 — ملخص أخطاء الفروع بـ group by على كل الصفوف المطابقة، بصلاحيات المستخدم نفسه (RLS شغالة).';

-- ============================================================
-- سكربت التحقق — شغّله بعد الإنشاء. لازم يرجّع صف واحد:
--   exists = true، و same_numbers = true
-- نفس الاستعلام بيتحسب مرتين: مرة من الدالة، ومرة بـ group by مباشر على
-- الجدول. لو الرقمين متساويين يبقى الدالة بتشوف نفس الصفوف بالظبط.
-- (شغّله بحساب مدير عشان يشوف كل الصفوف؛ وبحساب مراجع عادي لازم يرجّع
--  أرقام أقل أو صفر لو مفيش عنده صلاحية رؤية الكل — وده هو المطلوب.)
-- ============================================================

with fn as (
  select coalesce(sum(br_total), 0)::bigint as total
  from public.alfa_error_branch_summary(null, null, null, null, null, false, false)
),
direct as (
  select count(*)::bigint as total
  from public.transfer_errors e
  where coalesce(e.is_archived, false) = false
)
select
  exists (
    select 1 from pg_proc
    where proname = 'alfa_error_branch_summary'
      and pronamespace = 'public'::regnamespace
  ) as exists,
  (select total from fn) = (select total from direct) as same_numbers,
  (select total from fn) as summary_total,
  (select total from direct) as direct_total;


-- ============================================================
-- القسم 9 — 09_alfa_receive_delivered.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 09 — استلام «مستلم صحيح» + قفل السجلات المفتوحة في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الاستلام
-- (transfer.receive) زي 02 بالظبط، وبيحترم صلاحية archive.add قبل ما يقفل
-- سطر استثناء (نفس شرط الواجهة). مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده التحويل بيتحفظ في كتابة، وبعده ملف العلاقات
-- وسطر الاستثناء وسجل الخطأ بيتقفلوا في كتابات منفصلة. لو واحدة فيهم فشلت،
-- الكود يبقى «مستلم صحيح» وسطر مفتوح وراه.
--
-- p_close: {"relations":true,"exceptions":true,"errors":true,"reason":"..."}
-- p_idem : مفتاح التكرار — نفس المفتاح بيرجّع نفس النتيجة من غير تنفيذ تاني.
-- ============================================================

create or replace function public.alfa_receive_delivered(
  p_idem     uuid,
  p_transfer jsonb,
  p_close    jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_id       bigint;
  v_existing jsonb;
  v_code     text := nullif(btrim(p_transfer->>'barcode_full'), '');
  v_now      timestamptz := now();
  v_reason   text := coalesce(nullif(p_close->>'reason', ''), 'أُغلق مع استلام التحويل كتحويل صحيح');
  v_rel      integer := 0;
  v_exc      integer := 0;
  v_err      integer := 0;
  v_can_arch boolean := false;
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

  if not public.has_permission('transfer.receive') then
    raise exception 'ليس لديك صلاحية تسجيل استلام تحويل';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if v_code is null then raise exception 'كود التحويل مطلوب'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  insert into public.transfers (
    barcode_full, entry_method, branch_code, branch_name, code_year, code_month, sequence_no,
    status, received_by, received_at, delivered_to_sorting_by, delivered_to_sorting_at,
    updated_by, updated_at, is_archived, receipt_notes, patient_name, contract
  ) values (
    v_code,
    coalesce(nullif(p_transfer->>'entry_method', ''), 'barcode'),
    nullif(p_transfer->>'branch_code', '')::int,
    p_transfer->>'branch_name',
    nullif(p_transfer->>'code_year', '')::int,
    nullif(p_transfer->>'code_month', '')::int,
    p_transfer->>'sequence_no',
    'delivered_to_sorting',
    v_uid,
    coalesce(nullif(p_transfer->>'received_at', '')::timestamptz, v_now),
    v_uid,
    v_now,
    v_uid,
    v_now,
    false,
    nullif(p_transfer->>'receipt_notes', ''),
    nullif(p_transfer->>'patient_name', ''),
    nullif(p_transfer->>'contract', '')
  )
  returning id into v_id;

  /* ملف العلاقات المفتوح بيتقفل */
  if coalesce((p_close->>'relations')::boolean, false) then
    update public.relations_cases
       set case_status = 'received_for_sorting',
           received_at = v_now,
           received_by = v_uid,
           resolution_notes = v_reason,
           updated_by = v_uid,
           updated_at = v_now
     where barcode_full = v_code
       and coalesce(case_status, 'pending') <> 'received_for_sorting'
       and coalesce(is_archived, false) = false;
    get diagnostics v_rel = row_count;
  end if;

  /* سطر الاستثناء بيتأرشف — التريجر بيطلب archive.add، فبنتأكد قبلها */
  if coalesce((p_close->>'exceptions')::boolean, false) then
    v_can_arch := public.has_permission('archive.add');
    if v_can_arch then
      update public.transfer_exceptions
         set is_archived = true,
             archive_reason = v_reason || ' — ' || to_char(v_now at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI'),
             updated_by = v_uid,
             updated_at = v_now
       where barcode_full = v_code
         and coalesce(is_archived, false) = false;
      get diagnostics v_exc = row_count;
    end if;
  end if;

  /* سجل الخطأ اللي معناه «الكود ملوش تحويل» بس هو اللي الاستلام بيرد عليه */
  if coalesce((p_close->>'errors')::boolean, false) and public.has_permission('transfer.resolve_pending') then
    update public.transfer_errors
       set is_resolved = true,
           resolved_at = coalesce(resolved_at, v_now),
           updated_by = v_uid,
           updated_at = v_now
     where acc_n = v_code
       and coalesce(is_resolved, false) = false
       and coalesce(is_archived, false) = false
       and btrim(coalesce(mistake, '')) in ('نقدي بدون مستند', 'آجل بدون تحويل');
    get diagnostics v_err = row_count;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'receive_delivered',
          jsonb_build_object('transfer_id', v_id, 'closed_relations', v_rel,
                             'closed_exceptions', v_exc, 'closed_errors', v_err))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('transfer_id', v_id, 'closed_relations', v_rel,
                            'closed_exceptions', v_exc, 'closed_errors', v_err,
                            'duplicate', false);

exception
  when unique_violation then
    raise exception 'الكود مسجل بالفعل' using errcode = '23505';
end;
$$;

revoke all on function public.alfa_receive_delivered(uuid, jsonb, jsonb) from public;
revoke all on function public.alfa_receive_delivered(uuid, jsonb, jsonb) from anon;
grant execute on function public.alfa_receive_delivered(uuid, jsonb, jsonb) to authenticated;

comment on function public.alfa_receive_delivered(uuid, jsonb, jsonb) is
  'v225 — استلام «مستلم صحيح» وقفل ملف العلاقات والاستثناء وسجل الخطأ في معاملة واحدة، بمفتاح تكرار.';


-- ============================================================
-- القسم 10 — 10_alfa_errors_bulk_add.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 10 — «أضف إلى أخطاء الفروع»: كل الكودات في عملية واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية إضافة
-- الأخطاء (errors.add) زي الشاشة. إدخال بس، ومابيلمسش أي سياسة ولا صلاحية.
--
-- المشكلة اللي بيحلها: قبل كده كل سطر بيتكتب بنداء منفصل، فلو النص فشل،
-- نص الدفعة يتحفظ والباقي لأ، والمستخدم ميعرفش إيه اللي اتحفظ.
-- دلوقتي: يا كلهم يا مفيش، ومفتاح تكرار بيمنع إضافة نفس الدفعة مرتين.
--
-- p_rows: مصفوفة صفوف بنفس أعمدة transfer_errors اللي الشاشة بتبعتها.
-- الصفوف الناقصة (من غير acc_n أو branch أو mistake أو contract) بتترفض
-- كلها قبل أي إدخال، وبنرجّع سبب واضح.
-- ============================================================

create or replace function public.alfa_errors_bulk_add(
  p_idem uuid,
  p_rows jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_existing jsonb;
  v_item     jsonb;
  v_bad      integer := 0;
  v_count    integer := 0;
  v_ids      bigint[] := '{}';
  v_id       bigint;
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

  if not public.has_permission('errors.add') then
    raise exception 'ليس لديك صلاحية إضافة أخطاء';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'مفيش صفوف للإضافة'; end if;
  if jsonb_array_length(p_rows) = 0 then raise exception 'مفيش صفوف للإضافة'; end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* تحقق كامل قبل أي كتابة: لو صف واحد ناقص، مفيش حاجة بتتحفظ */
  select count(*) into v_bad
  from jsonb_array_elements(p_rows) r
  where coalesce(btrim(r->>'acc_n'), '') = ''
     or coalesce(btrim(r->>'branch'), '') = ''
     or coalesce(btrim(r->>'mistake'), '') = ''
     or coalesce(btrim(r->>'contract'), '') = '';

  if v_bad > 0 then
    raise exception 'فيه % سطر ناقص (كود أو فرع أو نوع خطأ أو شركة) — مفيش أي سطر اتحفظ', v_bad;
  end if;

  for v_item in select * from jsonb_array_elements(p_rows) loop
    insert into public.transfer_errors (
      transfer_id, is_manual_entry, branch_code, branch, acc_n, patient_name, contract,
      mistake, notes, code_year, code_month, is_resolved, created_by, created_at,
      updated_by, updated_at, is_archived, error_catalog_id, contract_id
    ) values (
      nullif(v_item->>'transfer_id', '')::bigint,
      coalesce((v_item->>'is_manual_entry')::boolean, false),
      nullif(v_item->>'branch_code', '')::int,
      v_item->>'branch',
      btrim(v_item->>'acc_n'),
      nullif(v_item->>'patient_name', ''),
      btrim(v_item->>'contract'),
      btrim(v_item->>'mistake'),
      nullif(v_item->>'notes', ''),
      nullif(v_item->>'code_year', '')::int,
      nullif(v_item->>'code_month', '')::int,
      coalesce((v_item->>'is_resolved')::boolean, false),
      v_uid,
      coalesce(nullif(v_item->>'created_at', '')::timestamptz, now()),
      v_uid,
      now(),
      false,
      nullif(v_item->>'error_catalog_id', '')::int,
      nullif(v_item->>'contract_id', '')::int
    )
    returning id into v_id;

    v_ids := v_ids || v_id;
    v_count := v_count + 1;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'errors_bulk_add', jsonb_build_object('inserted', v_count, 'ids', to_jsonb(v_ids)))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('inserted', v_count, 'ids', to_jsonb(v_ids), 'duplicate', false);
end;
$$;

revoke all on function public.alfa_errors_bulk_add(uuid, jsonb) from public;
revoke all on function public.alfa_errors_bulk_add(uuid, jsonb) from anon;
grant execute on function public.alfa_errors_bulk_add(uuid, jsonb) to authenticated;

comment on function public.alfa_errors_bulk_add(uuid, jsonb) is
  'v225 — إضافة دفعة أخطاء فروع في معاملة واحدة (كلهم أو مفيش)، بمفتاح تكرار.';


-- ============================================================
-- القسم 11 — 11_alfa_restore_backup.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 11 — استرداد النسخة الاحتياطية في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل وصلاحية الاسترداد
-- (admin.backup_restore) زي الشاشة. إدخال بس، ومابيلمسش أي سياسة ولا صلاحية.
-- الجداول المسموحة ثابتة في الدالة (whitelist)، فمفيش أي اسم جدول جاي من العميل.
--
-- المشكلة اللي بيحلها: قبل كده الاسترداد كان بيكتب جدول ورا جدول في نداءات
-- منفصلة، فلو واحد فشل كان فيه نص استعادة في القاعدة. دلوقتي: يا النسخة كلها
-- بتتحفظ يا مفيش حاجة خالص.
--
-- ملاحظة: الدالة بتضيف صفوف (insert) زي الشاشة الحالية بالظبط، مش بتمسح القديم.
-- ============================================================

create or replace function public.alfa_restore_backup(
  p_idem    uuid,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_existing jsonb;
  v_tables   text[] := array[
    'branches', 'transfers', 'transfer_errors', 'relations_cases',
    'transfer_exceptions', 'branch_dispatches', 'transfer_lifecycle_events', 'audit_logs'
  ];
  v_lookups  text[] := array[
    'contracts', 'exception_authorities', 'relations_reps', 'error_catalog', 'ui_lookup_lists'
  ];
  v_t        text;
  v_n        integer := 0;
  v_total    integer := 0;
  v_item     jsonb;
  v_cols     text;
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

  if not public.has_permission('admin.backup_restore') then
    raise exception 'ليس لديك صلاحية استرداد النسخ الاحتياطية';
  end if;

  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'ملف النسخة غير صالح';
  end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* أعمدة صريحة بس: مفاتيح الصفوف اللي في النسخة والموجودة فعلًا في الجدول.
     باقي الأعمدة بتاخد افتراضياتها، فمفيش NULL بيتحط في عمود NOT NULL. */
  foreach v_t in array v_tables loop
    if p_payload ? v_t then
      select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
      from (
        select distinct k.key
        from jsonb_array_elements(coalesce(p_payload->v_t, '[]'::jsonb)) e,
             lateral jsonb_object_keys(e) k(key)
      ) keys
      join information_schema.columns c
        on c.table_schema = 'public' and c.table_name = v_t and c.column_name = keys.key;
      if v_cols is not null and v_cols <> '' then
        execute format(
          'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)',
          v_t, v_cols, v_cols, v_t
        ) using (p_payload->v_t);
        get diagnostics v_n = row_count;
        v_total := v_total + v_n;
      end if;
    end if;
  end loop;

  for v_item in select * from jsonb_array_elements(coalesce(p_payload->'lookups', '[]'::jsonb)) loop
    v_t := v_item->>'table';
    if v_t is null or not (v_t = any(v_lookups)) then
      raise exception 'جدول قوائم غير مسموح: %', coalesce(v_t, '(فاضي)');
    end if;
    select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
    from (select distinct k.key from jsonb_object_keys(coalesce(v_item->'row', '{}'::jsonb)) k(key)) keys
    join information_schema.columns c
      on c.table_schema = 'public' and c.table_name = v_t and c.column_name = keys.key;
    if v_cols is not null and v_cols <> '' then
      execute format(
        'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)',
        v_t, v_cols, v_cols, v_t
      ) using (coalesce(v_item->'row', '{}'::jsonb));
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
    end if;
  end loop;

  /* تسلسل الأرقام يتظبط على أكبر قيمة موجودة، وإلا أول إدخال جديد يصطدم */
  foreach v_t in array v_tables loop
    begin
      execute format(
        'select setval(pg_get_serial_sequence(%L, %L), greatest((select coalesce(max(id), 1) from public.%I), 1), true)',
        'public.' || v_t, 'id', v_t
      );
    exception when others then
      null;  /* الجدول معندوش تسلسل رقمي (معرّفاته uuid) — مفيش حاجة تتظبط */
    end;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'restore_backup', jsonb_build_object('inserted', v_total))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('inserted', v_total, 'duplicate', false);
end;
$$;

revoke all on function public.alfa_restore_backup(uuid, jsonb) from public;
revoke all on function public.alfa_restore_backup(uuid, jsonb) from anon;
grant execute on function public.alfa_restore_backup(uuid, jsonb) to authenticated;

comment on function public.alfa_restore_backup(uuid, jsonb) is
  'v225 — استرداد نسخة احتياطية في معاملة واحدة، بمفتاح تكرار، وجداول مسموحة ثابتة.';


-- ============================================================
-- القسم 12 — 12_alfa_receive_atomic_default_fix.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 12 — تصحيح الافتراضي في 02 (entry_method)
-- الأمان: لا — نفس دالة 02 بالحرف، التغيير الوحيد إن الافتراضي بقى 'barcode'
-- بدل 'يدوي' عشان يطابق transfers_entry_method_check. مفيش أي صلاحية ولا سياسة
-- بتتغيّر، ومفيش أي سلوك تاني بيختلف.
-- الأمان: أيوه — SECURITY DEFINER مع فحص المستخدم المفعّل، وإدخال بس.
-- مابيلمسش أي سياسة RLS ولا صلاحية موجودة.
--
-- المشكلة اللي بيحلها: قبل كده الواجهة كانت بتكتب صف التحويل، وبعده في
-- كتابة تانية منفصلة بتكتب سجل العلاقات أو الاستثناء. لو التانية فشلت،
-- التحويل يفضل «معلق علاقات» من غير سجل علاقات (أو «مقبول كاستثناء»
-- من غير سجل استثناء). الدالة دي بتعمل الاتنين في معاملة واحدة.
--
-- p_child: null أو {"kind":"relations", ...} أو {"kind":"exception", ...}
-- p_idem : مفتاح التكرار من الواجهة. نفس المفتاح = نفس النتيجة، مفيش تكرار.
-- ============================================================

create or replace function public.alfa_receive_atomic(
  p_idem     uuid,
  p_transfer jsonb,
  p_child    jsonb default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_id       bigint;
  v_child_id bigint;
  v_existing jsonb;
  v_kind     text := coalesce(p_child->>'kind', '');
  v_status   text := coalesce(p_transfer->>'status', 'pending_relations');
  v_code     text := nullif(btrim(p_transfer->>'barcode_full'), '');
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

  /* نفس مفتاح الصلاحية اللي الواجهة بتطلبه قبل الاستلام (transfer.receive).
     القاعدة هي اللي بتحكم، مش الشاشة. */
  if not public.has_permission('transfer.receive') then
    raise exception 'ليس لديك صلاحية تسجيل استلام تحويل';
  end if;

  if p_idem is null then
    raise exception 'مفتاح التكرار مطلوب';
  end if;

  if v_code is null then
    raise exception 'كود التحويل مطلوب';
  end if;

  if v_status not in ('delivered_to_sorting', 'pending_relations', 'accepted_exception', 'pending_error', 'cancelled') then
    raise exception 'حالة الاستلام غير مسموحة: %', v_status;
  end if;

  if v_status = 'pending_relations' and v_kind is distinct from 'relations' then
    raise exception 'حالة «معلق علاقات» لازم معاها سجل علاقات في نفس المعاملة';
  end if;

  if v_status = 'accepted_exception' and v_kind is distinct from 'exception' then
    raise exception 'حالة «مقبول كاستثناء» لازم معاها سجل استثناء في نفس المعاملة';
  end if;

  /* إعادة المحاولة بنفس المفتاح: نرجّع نفس النتيجة من غير تنفيذ تاني */
  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  insert into public.transfers (
    barcode_full, entry_method, branch_code, branch_name, code_year, code_month, sequence_no,
    status, relations_rep_name, relations_notes, exception_granted_by, exception_notes,
    received_by, received_at, delivered_to_sorting_by, delivered_to_sorting_at,
    updated_by, updated_at, is_archived, receipt_notes, patient_name, contract
  ) values (
    v_code,
    coalesce(nullif(p_transfer->>'entry_method', ''), 'barcode'),
    nullif(p_transfer->>'branch_code', '')::int,
    p_transfer->>'branch_name',
    nullif(p_transfer->>'code_year', '')::int,
    nullif(p_transfer->>'code_month', '')::int,
    p_transfer->>'sequence_no',
    v_status,
    nullif(p_transfer->>'relations_rep_name', ''),
    nullif(p_transfer->>'relations_notes', ''),
    nullif(p_transfer->>'exception_granted_by', ''),
    nullif(p_transfer->>'exception_notes', ''),
    v_uid,
    coalesce(nullif(p_transfer->>'received_at', '')::timestamptz, now()),
    nullif(p_transfer->>'delivered_to_sorting_by', '')::uuid,
    nullif(p_transfer->>'delivered_to_sorting_at', '')::timestamptz,
    v_uid,
    now(),
    coalesce((p_transfer->>'is_archived')::boolean, false),
    nullif(p_transfer->>'receipt_notes', ''),
    nullif(p_transfer->>'patient_name', ''),
    nullif(p_transfer->>'contract', '')
  )
  returning id into v_id;

  if v_kind = 'relations' then
    insert into public.relations_cases (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      rep_id, rep_name, follow_up_notes, case_status, opened_by, opened_at,
      is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'rep_id', '')::int,
      coalesce(nullif(p_child->>'rep_name', ''), 'غير محدد'),
      nullif(p_child->>'follow_up_notes', ''),
      coalesce(nullif(p_child->>'case_status', ''), 'pending'),
      v_uid,
      coalesce(nullif(p_child->>'opened_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  elsif v_kind = 'exception' then
    insert into public.transfer_exceptions (
      transfer_id, barcode_full, branch_code, branch_name, code_year, code_month,
      granted_by_id, granted_by_name, internal_responsible_name, exception_notes,
      approved_by, approved_at, is_archived, updated_by, updated_at
    ) values (
      v_id,
      coalesce(nullif(p_child->>'barcode_full', ''), v_code),
      nullif(p_child->>'branch_code', '')::int,
      p_child->>'branch_name',
      nullif(p_child->>'code_year', '')::int,
      nullif(p_child->>'code_month', '')::int,
      nullif(p_child->>'granted_by_id', '')::int,
      coalesce(nullif(p_child->>'granted_by_name', ''), 'غير محدد'),
      nullif(p_child->>'internal_responsible_name', ''),
      nullif(p_child->>'exception_notes', ''),
      v_uid,
      coalesce(nullif(p_child->>'approved_at', '')::timestamptz, now()),
      false,
      v_uid,
      now()
    )
    returning id into v_child_id;
  end if;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'receive', jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('transfer_id', v_id, 'child_id', v_child_id, 'duplicate', false);

exception
  when unique_violation then
    raise exception 'الكود مسجل بالفعل' using errcode = '23505';
end;
$$;

revoke all on function public.alfa_receive_atomic(uuid, jsonb, jsonb) from public;
grant execute on function public.alfa_receive_atomic(uuid, jsonb, jsonb) to authenticated;

comment on function public.alfa_receive_atomic(uuid, jsonb, jsonb) is
  'v217 — استلام تحويل وسجل العلاقات/الاستثناء في معاملة واحدة، مع مفتاح تكرار.';


-- ============================================================
-- القسم 13 — 13_alfa_lookup_import.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 13 — استيراد القوائم المرجعية في معاملة واحدة
-- الأمان: أيوه — SECURITY DEFINER مع فحص مستخدم مفعّل، ونفس شرط شاشة
-- الاستيراد بالحرف: مدير نظام نشط، أو صلاحية errors.manage_types لقائمة
-- أنواع الأخطاء بس. قائمة الجداول ثابتة، ومفيش أسماء أعمدة جاية من العميل.
--
-- اللي بيعمله نفس اللي الكود بيعمله النهاردة لكل صف، في معاملة واحدة:
--   insert  → صف جديد (نفس أعمدة الاستيراد)
--   rename  → تحديث اسم فرع موجود (id + branch_name) — ده اللي الكود بيعمله فعلًا
--   restore → إرجاع عنصر كان معطّل (id + is_active = true، واسم جديد للفرع لو جه)
-- يا كل الصفوف يا مفيش. مفتاح تكرار بيمنع تنفيذ نفس الدفعة مرتين.
-- ============================================================

create or replace function public.alfa_lookup_import(
  p_idem uuid,
  p_ops  jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_existing jsonb;
  v_item    jsonb;
  v_table   text;
  v_action  text;
  v_id      bigint;
  v_cols    text;
  v_row     jsonb;
  v_count   integer := 0;
  v_ids     bigint[] := '{}';
  v_tables  text[] := array['branches','contracts','exception_authorities','relations_reps','error_catalog'];
begin
  if v_uid is null then raise exception 'لازم تسجيل دخول'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and coalesce(p.is_active, true)) then
    raise exception 'المستخدم غير مفعّل';
  end if;
  if p_idem is null then raise exception 'مفتاح التكرار مطلوب'; end if;
  if p_ops is null or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) = 0 then
    raise exception 'مفيش صفوف للاستيراد';
  end if;

  select result into v_existing from public.applied_operations where idem_key = p_idem;
  if found then
    return coalesce(v_existing, '{}'::jsonb) || jsonb_build_object('duplicate', true);
  end if;

  /* تحقق كامل قبل أي كتابة */
  for v_item in select * from jsonb_array_elements(p_ops) loop
    v_table := v_item->>'table';
    v_action := coalesce(v_item->>'action', 'insert');
    if v_table is null or not (v_table = any(v_tables)) then
      raise exception 'جدول غير مسموح: %', coalesce(v_table, '(فاضي)');
    end if;
    if v_action not in ('insert','rename','restore') then
      raise exception 'نوع عملية غير معروف: %', v_action;
    end if;
    if v_action = 'insert' and (v_item->'row') is null then
      raise exception 'صف إدخال من غير بيانات';
    end if;
    if v_action = 'rename' and v_table <> 'branches' then
      raise exception 'تعديل الاسم متاح للفروع بس';
    end if;
    if v_action in ('rename','restore') and coalesce(v_item->>'id', '') = '' then
      raise exception 'عملية % من غير معرّف', v_action;
    end if;
    /* نفس شرط سياسات الجداول دي: is_active_admin() OR has_permission('lookups.manage') */
    if not (public.is_active_admin() or public.has_permission('lookups.manage')) then
      raise exception 'ليس لديك صلاحية استيراد عناصر لهذه القائمة';
    end if;
  end loop;

  for v_item in select * from jsonb_array_elements(p_ops) loop
    v_table  := v_item->>'table';
    v_action := coalesce(v_item->>'action', 'insert');

    if v_action = 'insert' then
      v_row := v_item->'row';
      select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_cols
      from (select distinct k.key from jsonb_object_keys(v_row) k(key)) keys
      join information_schema.columns c
        on c.table_schema = 'public' and c.table_name = v_table and c.column_name = keys.key;
      if v_cols is null or v_cols = '' then raise exception 'صف بدون أعمدة معروفة في %', v_table; end if;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id',
                     v_table, v_cols, v_cols, v_table)
        into v_id using v_row;
      v_ids := v_ids || v_id;
      v_count := v_count + 1;

    elsif v_action = 'rename' then
      /* الفروع بس — العمود branch_name. مفيش updated_at في الجداول دي. */
      v_id := (v_item->>'id')::bigint;
      update public.branches set branch_name = (v_item->>'value') where id = v_id;
      v_count := v_count + 1;

    else  /* restore */
      v_id := (v_item->>'id')::bigint;
      if v_table = 'branches' and coalesce(v_item->>'new_name', '') <> '' then
        update public.branches set is_active = true, branch_name = (v_item->>'new_name') where id = v_id;
      else
        execute format('update public.%I set is_active = true where id = $1', v_table) using v_id;
      end if;
      v_count := v_count + 1;
    end if;
  end loop;

  insert into public.applied_operations (idem_key, op, result)
  values (p_idem, 'lookup_import', jsonb_build_object('applied', v_count, 'ids', to_jsonb(v_ids)))
  on conflict (idem_key) do nothing;

  return jsonb_build_object('applied', v_count, 'ids', to_jsonb(v_ids), 'duplicate', false);
end;
$$;

revoke all on function public.alfa_lookup_import(uuid, jsonb) from public;
revoke all on function public.alfa_lookup_import(uuid, jsonb) from anon;
grant execute on function public.alfa_lookup_import(uuid, jsonb) to authenticated;


-- ============================================================
-- القسم 14 — 14_alfa_code_settle.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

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


-- ============================================================
-- القسم 15 — 16_alfa_dispatched_status.sql
-- جداول: 0 · دوال: 1 · فهارس: 0 · سياسات RLS: 0 · تريجرات: 0 · grants: 0
-- ============================================================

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


-- ============================================================
-- القسم 16 — 18_branch_work_counts_report_dates.sql
-- جداول: 0 · دوال: 1 · فهارس: 1 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 18 — تاريخين لأعداد حجم العمل: تاريخ التقرير + تاريخ الرفع (v232)
-- الأمان: لا — مفيش صلاحية جديدة ومفيش توسيع. عمودين جداد بيقبلوا NULL،
-- ودالة التسجيل هي اللي بتكتبهم بنفس صلاحياتها الحالية.
--
-- ليه: الشاشة كانت بتعرض تاريخ واحد بس، وأحمد طلب الاتنين مع بعض:
--   report_month = شهر التقرير، من فترة الأكواد (YYMM) → 'YYYY-MM'
--   upload_day   = يوم رفع الملف، بتوقيت القاهرة → date
--
-- مفيش أي صف موجود بيتغيّر: العمودين بيتضافوا NULL، فالصفوف القديمة
-- (بصمة wv1) بتفضل زي ما هي بالتاريخ اللي كان فيها.
--
-- ليه الملف ده فيه الجزئين مع بعض: الدالة بتقرا العمودين الجداد، فلو
-- اتشغّلوا في ملفين منفصلين وحصل ترتيب غلط (الدالة قبل الأعمدة) التسجيل
-- يفشل. ملف واحد بترتيب من فوق لتحت = مفيش نافذة غلط.
-- ============================================================

-- (١) العمودين الجداد — NULL للصفوف القديمة، ومفيش أي تعديل على صف موجود
alter table public.branch_work_counts
  add column if not exists report_month text,
  add column if not exists upload_day   date;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'branch_work_counts_report_month_check'
      and conrelid = 'public.branch_work_counts'::regclass
  ) then
    alter table public.branch_work_counts
      add constraint branch_work_counts_report_month_check
      check (report_month is null or report_month ~ '^[0-9]{4}-[0-9]{2}$');
  end if;
end $$;

comment on column public.branch_work_counts.report_month is
  'v232 — شهر التقرير من فترة الأكواد (YYMM) بصيغة YYYY-MM. NULL لو الفترة مش مقروءة.';
comment on column public.branch_work_counts.upload_day is
  'v232 — يوم رفع الملف بتوقيت القاهرة. NULL للصفوف اللي اتسجلت قبل v232.';

create index if not exists branch_work_counts_report_month_idx
  on public.branch_work_counts (report_month);

-- (٢) نفس دالة 07 بالحرف + العمودين الجداد.
--     القديم اللي مش بيبعت الحقلين لسه شغال: القيم بتتحول NULL.
create or replace function public.alfa_work_volume_add(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_item     jsonb;
  v_inserted integer := 0;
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

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    return 0;
  end if;

  for v_item in select * from jsonb_array_elements(p_rows) loop
    continue when coalesce(v_item->>'fingerprint', '') = '';
    continue when coalesce(v_item->>'branch_code', '') = '';
    continue when coalesce(v_item->>'work_day', '') !~ '^\d{4}-\d{2}-\d{2}$';

    insert into public.branch_work_counts
      (branch_code, work_day, cash_count, ajel_count, file_name, fingerprint, created_by,
       report_month, upload_day)
    values (
      left(v_item->>'branch_code', 12),
      (v_item->>'work_day')::date,
      greatest(0, coalesce((v_item->>'cash_count')::int, 0)),
      greatest(0, coalesce((v_item->>'ajel_count')::int, 0)),
      left(coalesce(v_item->>'file_name', ''), 200),
      left(v_item->>'fingerprint', 200),
      v_uid,
      case when coalesce(v_item->>'report_month', '') ~ '^\d{4}-\d{2}$'
           then left(v_item->>'report_month', 7) else null end,
      case when coalesce(v_item->>'upload_day', '') ~ '^\d{4}-\d{2}-\d{2}$'
           then (v_item->>'upload_day')::date else null end
    )
    on conflict (fingerprint) do nothing;

    if found then
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return v_inserted;
end;
$$;

revoke all on function public.alfa_work_volume_add(jsonb) from public;
revoke all on function public.alfa_work_volume_add(jsonb) from anon;
grant execute on function public.alfa_work_volume_add(jsonb) to authenticated;

-- ============================================================
-- التحقق بعد التشغيل (قراءة بس):
--
--   select column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema = 'public' and table_name = 'branch_work_counts'
--     and column_name in ('report_month', 'upload_day');
--   -- لازم يرجّع صفين: text / date
--
--   select branch_code, work_day, report_month, upload_day, fingerprint
--   from public.branch_work_counts order by id desc limit 10;
--   -- الصفوف القديمة: report_month و upload_day فاضيين (NULL) وبصمتها wv1
--   -- الصفوف الجديدة بعد v232: التاريخين موجودين وبصمتها wv2
-- ============================================================


-- ============================================================
-- القسم 17 — 19-فهارس-التحميل.sql
-- جداول: 0 · دوال: 0 · فهارس: 16 · سياسات RLS: 0 · تريجرات: 0 · grants: 0
-- ============================================================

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


-- ============================================================
-- القسم 18 — 20_alfa_error_work_type.sql
-- جداول: 0 · دوال: 1 · فهارس: 1 · سياسات RLS: 0 · تريجرات: 0 · grants: 1
-- ============================================================

-- ============================================================
-- 20 — نوع عمل الخطأ (نقدي / آجل) ونسبة الأخطاء من حجم العمل
-- الأمان: لا — مابيوسّعش أي صلاحية ومابيلمسش أي سياسة RLS.
--   * العمود الجديد بقيد check، وبيتسجّل يدويًا من شاشة الخطأ.
--   * الدالة SECURITY INVOKER (الوضع الافتراضي)، يعني سياسات
--     transfer_errors و branch_work_counts شغالة عليها زي ما هي:
--     اللي مش من حقه يشوف صف مش هيشوفه في النسبة كمان.
--   * قراءة بس. مفيش كتابة ومفيش تعديل بيانات موجودة.
-- الترتيب: شغّله بعد 08 (بيستخدم نفس فلاتر ملخص الفروع) وبعد 05
--   (جدول أعداد حجم العمل). آمن لو اتشغّل أكتر من مرة.
-- ============================================================

-- ١) عمود نوع العمل. القيم: 'cash' نقدي، 'ajel' آجل، null = غير محدد.
alter table public.transfer_errors
  add column if not exists work_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'transfer_errors_work_type_check'
      and conrelid = 'public.transfer_errors'::regclass
  ) then
    alter table public.transfer_errors
      add constraint transfer_errors_work_type_check
      check (work_type is null or work_type in ('cash', 'ajel'));
  end if;
end $$;

comment on column public.transfer_errors.work_type is
  'v239 — نوع عمل الكود اللي عليه الخطأ: cash نقدي، ajel آجل، null = غير محدد (السجلات القديمة قبل السكربت 20).';

-- فهرس للنسبة: فرع + نوع + تاريخ
create index if not exists idx_transfer_errors_work_type
  on public.transfer_errors (branch_code, work_type, created_at desc);

-- ============================================================
-- ٢) نسبة الأخطاء لكل فرع من حجم عمله، بنفس فلاتر الشاشة
--    الأخطاء: transfer_errors بنفس فلاتر الدالة 08 (فترة/فرع/بحث/حالة/ملكية/مؤرشف)
--    الحجم  : branch_work_counts على work_day داخل نفس الفترة، بنفس الفرع
--    النسبة null لو الحجم صفر أو مش موجود (الشاشة بتكتب «—»)
-- ============================================================
create or replace function public.alfa_error_rate_by_branch(
  p_from     timestamptz default null,
  p_to       timestamptz default null,
  p_branch   text        default null,
  p_search   text        default null,
  p_status   text        default null,
  p_own      boolean     default false,
  p_archived boolean     default false
) returns table (
  br_name        text,
  br_total       bigint,
  br_cash        bigint,
  br_ajel        bigint,
  br_unknown     bigint,
  vol_cash       bigint,
  vol_ajel       bigint,
  vol_total      bigint,
  rate_total     numeric,
  rate_cash      numeric,
  rate_ajel      numeric
)
language sql
stable
set search_path = public, pg_temp
as $$
  with errs as (
    select
      coalesce(nullif(btrim(e.branch), ''), '-')  as branch_name,
      btrim(coalesce(e.branch_code::text, ''))    as branch_code,
      e.work_type
    from public.transfer_errors e
    where (p_from   is null or e.created_at >= p_from)
      and (p_to     is null or e.created_at <= p_to)
      and (p_own    is not true or e.created_by = auth.uid())
      and (p_archived is true or coalesce(e.is_archived, false) = false)
      and (
        p_branch is null or btrim(p_branch) = ''
        or btrim(e.branch) = btrim(p_branch)
        or (e.branch_code is not null and btrim(p_branch) ~ '^[0-9]+$' and e.branch_code = btrim(p_branch)::int)
      )
      and (
        p_status is null or p_status = ''
        or (p_status = 'resolved' and coalesce(e.is_resolved, false))
        or (p_status = 'open'     and not coalesce(e.is_resolved, false))
      )
      and (
        p_search is null or btrim(p_search) = ''
        or concat_ws(' ', e.acc_n, e.patient_name, e.branch, e.mistake, e.contract)
           ilike '%' || btrim(regexp_replace(btrim(p_search), '[%,()]', ' ', 'g')) || '%'
      )
  ),
  err_by_branch as (
    select
      branch_name,
      branch_code,
      count(*)                                                  as total,
      count(*) filter (where work_type = 'cash')                as cash,
      count(*) filter (where work_type = 'ajel')                as ajel,
      count(*) filter (where work_type is null)                 as unknown
    from errs
    group by branch_name, branch_code
  ),
  vol as (
    select
      btrim(w.branch_code)                                      as branch_code,
      sum(coalesce(w.cash_count, 0))::bigint                    as vol_cash,
      sum(coalesce(w.ajel_count, 0))::bigint                    as vol_ajel
    from public.branch_work_counts w
    where (p_from is null or w.work_day >= (p_from at time zone 'Africa/Cairo')::date)
      and (p_to   is null or w.work_day <= (p_to   at time zone 'Africa/Cairo')::date)
    group by btrim(w.branch_code)
  )
  select
    e.branch_name,
    e.total,
    e.cash,
    e.ajel,
    e.unknown,
    coalesce(v.vol_cash, 0)                                     as vol_cash,
    coalesce(v.vol_ajel, 0)                                     as vol_ajel,
    coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0)           as vol_total,
    /* النسبة % بمنزلة عشرية واحدة. null لو الحجم صفر أو مش موجود */
    case when coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0) > 0
      then round(e.total::numeric * 100 / (coalesce(v.vol_cash, 0) + coalesce(v.vol_ajel, 0)), 1)
      else null end                                             as rate_total,
    case when coalesce(v.vol_cash, 0) > 0
      then round(e.cash::numeric * 100 / v.vol_cash, 1)
      else null end                                             as rate_cash,
    case when coalesce(v.vol_ajel, 0) > 0
      then round(e.ajel::numeric * 100 / v.vol_ajel, 1)
      else null end                                             as rate_ajel
  from err_by_branch e
  left join vol v on v.branch_code = e.branch_code
  order by e.total desc, e.branch_name asc;
$$;

revoke all on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) from public;
revoke all on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) from anon;
grant execute on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) to authenticated;

comment on function public.alfa_error_rate_by_branch(timestamptz, timestamptz, text, text, text, boolean, boolean) is
  'v239 — أخطاء كل فرع مقسومة نقدي/آجل/غير محدد، وحجم عمله في نفس الفترة، والنسب المئوية. قراءة بس بصلاحيات اللي بيناديها.';

-- ============================================================
-- سكربت التحقق — شغّله بعد الإنشاء. لازم يرجّع صف واحد:
--   col_ok = true (العمود موجود)، fn_ok = true (الدالة موجودة)،
--   same_numbers = true (إجمالي الأخطاء زي الدالة 08 لنفس الفلاتر)
-- ============================================================
with chk as (
  select
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'transfer_errors' and column_name = 'work_type'
    ) as col_ok,
    exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'alfa_error_rate_by_branch'
    ) as fn_ok
),
a as (select coalesce(sum(br_total), 0) as t from public.alfa_error_rate_by_branch()),
b as (select coalesce(sum(br_total), 0) as t from public.alfa_error_branch_summary())
select chk.col_ok, chk.fn_ok, (a.t = b.t) as same_numbers
from chk, a, b;

-- ============================================================
-- ملحق — صلاحيات الـviews الستة (نفس سطور اللقطة بالحرف)
-- ============================================================
-- السطور دي كانت جوه القسم 0. نقلناها هنا لأن الـviews نفسها مش موجودة
-- في أي سكربت في الريبو، و(grant ... on public.v_x) بيفشل لو الـview مش
-- موجود — يعني الملف كان هيقف عند أول سطر منها على مشروع فاضي.
-- شغّل الملحق ده بعد ما الـviews الستة تتعمل (pg_dump للـviews، أو تعريفاتك).
-- عدد السطور: 91

grant DELETE on public.v_admin_user_activity_summary to anon;
grant DELETE on public.v_admin_user_activity_summary to authenticated;
grant DELETE on public.v_admin_user_activity_summary to service_role;
grant DELETE on public.v_barcode_status_report to authenticated;
grant DELETE on public.v_barcode_status_report to service_role;
grant DELETE on public.v_branch_errors_export to authenticated;
grant DELETE on public.v_branch_errors_export to service_role;
grant DELETE on public.v_branch_errors_report to authenticated;
grant DELETE on public.v_branch_errors_report to service_role;
grant DELETE on public.v_exceptions_report to authenticated;
grant DELETE on public.v_exceptions_report to service_role;
grant DELETE on public.v_relations_transfers_report to authenticated;
grant DELETE on public.v_relations_transfers_report to service_role;
grant INSERT on public.v_admin_user_activity_summary to anon;
grant INSERT on public.v_admin_user_activity_summary to authenticated;
grant INSERT on public.v_admin_user_activity_summary to service_role;
grant INSERT on public.v_barcode_status_report to authenticated;
grant INSERT on public.v_barcode_status_report to service_role;
grant INSERT on public.v_branch_errors_export to authenticated;
grant INSERT on public.v_branch_errors_export to service_role;
grant INSERT on public.v_branch_errors_report to authenticated;
grant INSERT on public.v_branch_errors_report to service_role;
grant INSERT on public.v_exceptions_report to authenticated;
grant INSERT on public.v_exceptions_report to service_role;
grant INSERT on public.v_relations_transfers_report to authenticated;
grant INSERT on public.v_relations_transfers_report to service_role;
grant REFERENCES on public.v_admin_user_activity_summary to anon;
grant REFERENCES on public.v_admin_user_activity_summary to authenticated;
grant REFERENCES on public.v_admin_user_activity_summary to service_role;
grant REFERENCES on public.v_barcode_status_report to authenticated;
grant REFERENCES on public.v_barcode_status_report to service_role;
grant REFERENCES on public.v_branch_errors_export to authenticated;
grant REFERENCES on public.v_branch_errors_export to service_role;
grant REFERENCES on public.v_branch_errors_report to authenticated;
grant REFERENCES on public.v_branch_errors_report to service_role;
grant REFERENCES on public.v_exceptions_report to authenticated;
grant REFERENCES on public.v_exceptions_report to service_role;
grant REFERENCES on public.v_relations_transfers_report to authenticated;
grant REFERENCES on public.v_relations_transfers_report to service_role;
grant SELECT on public.v_admin_user_activity_summary to anon;
grant SELECT on public.v_admin_user_activity_summary to authenticated;
grant SELECT on public.v_admin_user_activity_summary to service_role;
grant SELECT on public.v_barcode_status_report to authenticated;
grant SELECT on public.v_barcode_status_report to service_role;
grant SELECT on public.v_branch_errors_export to authenticated;
grant SELECT on public.v_branch_errors_export to service_role;
grant SELECT on public.v_branch_errors_report to authenticated;
grant SELECT on public.v_branch_errors_report to service_role;
grant SELECT on public.v_exceptions_report to authenticated;
grant SELECT on public.v_exceptions_report to service_role;
grant SELECT on public.v_relations_transfers_report to authenticated;
grant SELECT on public.v_relations_transfers_report to service_role;
grant TRIGGER on public.v_admin_user_activity_summary to anon;
grant TRIGGER on public.v_admin_user_activity_summary to authenticated;
grant TRIGGER on public.v_admin_user_activity_summary to service_role;
grant TRIGGER on public.v_barcode_status_report to authenticated;
grant TRIGGER on public.v_barcode_status_report to service_role;
grant TRIGGER on public.v_branch_errors_export to authenticated;
grant TRIGGER on public.v_branch_errors_export to service_role;
grant TRIGGER on public.v_branch_errors_report to authenticated;
grant TRIGGER on public.v_branch_errors_report to service_role;
grant TRIGGER on public.v_exceptions_report to authenticated;
grant TRIGGER on public.v_exceptions_report to service_role;
grant TRIGGER on public.v_relations_transfers_report to authenticated;
grant TRIGGER on public.v_relations_transfers_report to service_role;
grant TRUNCATE on public.v_admin_user_activity_summary to anon;
grant TRUNCATE on public.v_admin_user_activity_summary to authenticated;
grant TRUNCATE on public.v_admin_user_activity_summary to service_role;
grant TRUNCATE on public.v_barcode_status_report to authenticated;
grant TRUNCATE on public.v_barcode_status_report to service_role;
grant TRUNCATE on public.v_branch_errors_export to authenticated;
grant TRUNCATE on public.v_branch_errors_export to service_role;
grant TRUNCATE on public.v_branch_errors_report to authenticated;
grant TRUNCATE on public.v_branch_errors_report to service_role;
grant TRUNCATE on public.v_exceptions_report to authenticated;
grant TRUNCATE on public.v_exceptions_report to service_role;
grant TRUNCATE on public.v_relations_transfers_report to authenticated;
grant TRUNCATE on public.v_relations_transfers_report to service_role;
grant UPDATE on public.v_admin_user_activity_summary to anon;
grant UPDATE on public.v_admin_user_activity_summary to authenticated;
grant UPDATE on public.v_admin_user_activity_summary to service_role;
grant UPDATE on public.v_barcode_status_report to authenticated;
grant UPDATE on public.v_barcode_status_report to service_role;
grant UPDATE on public.v_branch_errors_export to authenticated;
grant UPDATE on public.v_branch_errors_export to service_role;
grant UPDATE on public.v_branch_errors_report to authenticated;
grant UPDATE on public.v_branch_errors_report to service_role;
grant UPDATE on public.v_exceptions_report to authenticated;
grant UPDATE on public.v_exceptions_report to service_role;
grant UPDATE on public.v_relations_transfers_report to authenticated;
grant UPDATE on public.v_relations_transfers_report to service_role;

-- ============================================================
-- اللي مش موجود في أي سكربت في الريبو — لازم ييجي من القاعدة نفسها
-- ============================================================
--
-- ١) تعريفات الـ6 views: v_barcode_status_report، v_branch_errors_report،
--    v_branch_errors_export، v_relations_transfers_report، v_exceptions_report،
--    v_admin_user_activity_summary. في الملف ده صلاحياتهم بس (في الملحق)،
--    من غير create view. مش موجودة في أي ملف في الريبو.
--
-- ٢) بيانات البداية: صفوف permissions و roles و role_permissions و ui_settings
--    و ui_navigation_items. مفيش أي (insert into) ليها في أي سكربت في الريبو.
--    seed.sql اللي جنب الملف ده مبني من كتالوج البرنامج المدمج في
--    js/core/state-defaults.js وطريق الإدخال في js/core/admin-panel.js —
--    يعني قيم تشغيلية مبدئية، مش نسخة من صفوف القاعدة الحقيقية.
--
-- ٣) الدالة الطرفية (edge function) admin اللي بتعمل حسابات الموظفين.
-- ٤) ملفات التخزين (Storage buckets) وسياساتها.
-- ٥) حسابات الدخول (auth.users) وبروفايلاتها.
-- ٦) أي عمود أو جدول أو دالة اتضافت من Table Editor / SQL Editor من غير
--    ما تنزل في docs/sql.
--
-- الطريقة الأدق لكل ده: pg_dump من المشروع الحقيقي — الخطوات القصيرة في
-- docs/sql/schema/README.md.
