# نسخة السكيما وبيانات البداية

الملفات في الفولدر ده:

| الملف | إيه ده |
|---|---|
| `schema-2026-12-24.sql` | لقطة سكيما `public` المصدّرة من المشروع يوم ٢٤ ديسمبر ٢٠٢٦، زي ما هي. مرجع للمقارنة. |
| `schema-full.sql` | السكيما كاملة: اللقطة + السكربتات 01 → 20 بترتيبهم في ملف واحد. |
| `seed.sql` | بيانات البداية للجداول المرجعية الخمسة. |

## schema-full.sql

- اتبنى من ملفات `docs/sql/` نفسها، مش تصدير من القاعدة. كل قسم في الملف مكتوب فوقه جاي من أنهي ملف، وأول الملف فيه فهرس بعدد الجداول والدوال والفهارس والسياسات في كل قسم.
- الترتيب هو ترتيب التشغيل: القسم 0 اللقطة، وبعده 01، 02، 03، ... 14، 16، 18، 19، 20.
- **مش جواه:** السكربت 15 و 17 (إصلاح صفوف قديمة، بيتشغّلوا بقرار منك بعد ما تقرا الأرقام) و `16-alfa-dispatched-status.sql` (نفس `16_alfa_dispatched_status.sql` بالحرف).
- **القسم 0 بيتشغّل مرة واحدة بس** على مشروع فاضي: فيه `alter table … add constraint` و`create policy` من غير حماية، فلو اتشغّل تاني هيقف على أول قيد موجود. الأقسام اللي بعده آمنة لو اتشغّلت أكتر من مرة.
- **صلاحيات الـ6 views اتنقلت لملحق في آخر الملف.** الـviews نفسها مش موجودة في أي سكربت في الريبو، و`grant … on public.v_x` بيفشل قبل ما الـview يتعمل، فكان الملف هيقف عند أول سطر منها على مشروع فاضي. الملحق بيتشغّل بعد ما الـviews تتعمل.
- **مش جواه كمان:** تعريفات الـ6 views، وبيانات البداية (في `seed.sql`)، ودالة الحافة `admin`، وملفات التخزين، وحسابات الدخول.

## seed.sql

مفيش أي سكربت SQL في الريبو فيه صفوف الجداول الخمسة، فالملف ده مبني من كتالوج البرنامج المدمج:

- `permissions`: ٤١ مفتاح، والمجموعة والاسم العربي من `DB_PERM_CATALOG` في `js/core/state-defaults.js`.
- `roles`: أربعة أدوار (`admin`, `supervisor`, `reviewer`, `relations`) بأسماء `ROLE_LABELS`.
- `role_permissions`: من `DEFAULT_ROLE_PERMS`. المدير بياخد كل المفاتيح، والمشرف ٢٥، والمراجع ١٧، والعلاقات ٥.
- `ui_settings`: صف واحد `id = 1` بقيم الأعمدة الافتراضية في الجدول نفسه.
- `ui_navigation_items`: ١١ بند من `defaultNavItems()`، و`icon_name` و`route_path` فاضيين زي ما `js/core/admin-panel.js` بيكتبهم لما بيعمل صف جديد.

يعني ده تشغيل مبدئي، **مش نسخة من صفوف القاعدة الحقيقية**. أي اسم بند أو ترتيب أو إظهار/إخفاء أو نص إعلان أو لون اتعدّل من «إدارة المستخدمين والواجهة»، وأي مفتاح صلاحية اتضاف في القاعدة، مش هنا. القيم الحقيقية تطلع من القاعدة بالخطوة اللي تحت.

الملف آمن لو اتشغّل أكتر من مرة (`on conflict do nothing`)، وشغّله بعد `schema-full.sql`.

## الطريقة الأدق: pg_dump من المشروع نفسه

سطر واحد بـ Supabase CLI. محتاج Docker، ورابط الاتصال من زرار **Connect** في لوحة المشروع (استخدم Session pooler على 5432 لو شبكتك IPv4، أو Direct لو عندك IPv6):

```bash
supabase db dump --remote="postgresql://postgres.<ref>:<كلمة سر القاعدة>@aws-0-<region>.pooler.supabase.com:5432/postgres" -f schema-real.sql
```

ده بيطلّع الجداول والدوال والـviews والسياسات والفهارس والصلاحيات من القاعدة نفسها، وبيستثني سكيماات Supabase الداخلية. ولو عايز بيانات الجداول الخمسة بس:

```bash
pg_dump --data-only --inserts \
  -t public.permissions -t public.roles -t public.role_permissions \
  -t public.ui_settings -t public.ui_navigation_items \
  "postgresql://postgres.<ref>:<كلمة سر القاعدة>@aws-0-<region>.pooler.supabase.com:5432/postgres" > seed-real.sql
```

- ملفات الـdump فيها اسم مستخدم القاعدة، فمتحطهاش في المستودع. السكيما اللي في الريبو مش سر: مفيش فيها مفتاح ولا كلمة سر.
- المصدر: [Supabase CLI: db dump](https://supabase.com/docs/reference/cli/supabase-db-dump) و [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
