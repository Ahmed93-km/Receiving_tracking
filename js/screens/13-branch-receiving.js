/* ===== app.js part 13 (from inline <script> #14) ===== */
/* =========================================================================
   استلام الفروع — شاشة جوه برنامج الترحيلات (v197)
   -------------------------------------------------------------------------
   نفس شاشة استلام الفروع اللي كانت إكستنشن لوحدها، بقت شاشة جوه البرنامج:
     - القسم (تواصل / حسابات) ثم اليومية (أسهم فوق وتحت) ثم مسح كود الفرع.
     - مكرر = رسالة وسطر واحد بس في اليومية (مفيش سطر جديد).
     - كود مش موجود = رسالة، ومفيش سطر.
     - إلغاء استلام خلال 24 ساعة، والحركة الأصلية بتفضل، والتقرير يعتبر الفرع
       غير مستلم.
     - تقارير اليوم + تصدير Excel/CSV، وباركودات الفروع PNG ولابل طباعة.

   البيانات:
     - على الموقع: جدولين في Supabase (branch_receipts / branch_receipt_scans)
       والقواعد متطبقة في القاعدة نفسها (RLS + تريجر).
     - في النسخة التجريبية: نفس الكود بيكتب في المخزن المحلي (sb) اللي البرنامج
       شغال عليه، في جدولين منفصلين تمامًا عن جداول التحويلات.

   مفيش أي تعارض مع باقي البرنامج: كل العناصر بادئتها bre-، والستايل محصور
   تحت #screen-branchreceipt، ومفيش أي دالة أو متغير بيلمس حالة البرنامج.
   ========================================================================= */
(function () {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('13-branch-receiving.js', function () { try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; } }, function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  'use strict';

  var SECTION_ID = 'screen-branchreceipt';
  var SCREEN_KEY = 'branchreceipt';
  /* النسخة التجريبية بتشتغل على المخزن المحلي (supabase-lite بيعلم العلم ده)،
     والموقع على Supabase الحقيقي. العلم موجود أصلًا في البرنامج، فمفيش سكربت
     مضمّن جديد (كروم بيمنع السكربت المضمّن في الإكستنشن). */
  var MODE = window.BRE_MODE ? window.BRE_MODE : (window.__ALFA_LOCAL_STORE ? 'device' : 'supabase');
  var T_RECEIPTS = 'branch_receipts';
  var T_SCANS = 'branch_receipt_scans';
  var DEPTS = ['تواصل', 'حسابات'];
  var CANCEL_MS = 24 * 60 * 60 * 1000;
  var KIND_IN = 'استلام';
  var KIND_CANCEL = 'إلغاء';
  var SCAN_DUP = 'مكرر';
  var SCAN_UNKNOWN = 'كود غير موجود';
  var PERM_SCREEN = 'screen.branch_receipts';
  var PERM_ADD = 'branch_receipts.add';
  var PERM_CANCEL = 'branch_receipts.cancel';
  /* v263 — صلاحية القسم: «مستلم الفروع» يستلم في التواصل بس أو الحسابات بس.
     نفس المفتاحين بيتحققوا في القاعدة (br_dept_allowed) مش في الشاشة بس. */
  var PERM_DEPT = { 'تواصل': 'branch_receipts.dept_contact', 'حسابات': 'branch_receipts.dept_accounts' };

  /* ---------------- ترجمة الواجهة (نفس زر اللغة في البرنامج) ---------------- */
  var EN = {
    'استلام الفروع': 'Branch receipts',
    'القسم': 'Department',
    'اليومية': 'Day',
    'تم الاستلام': 'Received',
    'لم يتم': 'Not received',
    'مكرر': 'Duplicate',
    'كود غير موجود': 'Unknown code',
    'تحديث': 'Refresh',
    'امسح باركود الفرع': 'Scan the branch barcode',
    'كود الفرع': 'Branch code',
    'اكتب الكود ثم Enter — أو ▲ ▼ لتغيير اليومية': 'Type the code then Enter — or ▲ ▼ to change the day',
    'جاهز للمسح': 'Ready to scan',
    'الكود يظهر هنا بعد كل مسحة': 'The code shows here after each scan',
    'استلامات اليومية': "Today's receipts",
    'لا يوجد استلام في هذا اليوم بعد': 'No receipts for this day yet',
    'إلغاء': 'Cancel',
    'مقفل': 'Locked',
    'ملغى': 'Cancelled',
    'باركودات الفروع': 'Branch barcodes',
    'بحث بالكود أو الاسم': 'Search by code or name',
    'تقرير فترة': 'Period report',
    'عرض الفترة': 'Show period',
    'أيام فيها استلام': 'days with receipts',
    'فروع استلمت كل الأيام': 'branches with every day',
    'فروع ناقصة': 'branches missing days',
    'مفيش أي استلام في الفترة دي': 'No receipts in this period',
    'كل الفروع استلمت في كل أيام الفترة': 'Every branch was received on every day',
    'التقارير': 'Reports',
    'ربط الشيت': 'Sheet link',
    'إضافة فرع': 'Add a branch',
    'رجوع للمسح': 'Back to scanning',
    'تحميل PNG': 'Download PNG',
    'طباعة': 'Print',
    'طباعة A4': 'Print A4',
    'الفروع النشطة فقط': 'Active branches only',
    'فرع': 'branches',
    'تقرير يوم': 'Report for',
    'عدد الفروع': 'Branches',
    'لم يتم الاستلام': 'Not received',
    'كود غير موجود': 'Unknown code',
    'إلغاءات': 'Cancellations',
    'عدد المسحات': 'Scans',
    'الفروع غير المستلمة': 'Branches not received',
    'كل الفروع تم استلامها في هذا اليوم': 'Every branch was received on this day',
    'تصدير Excel': 'Export Excel',
    'كل السجل Excel': 'Whole log Excel',
    'إلغاء الاستلام': 'Cancel the receipt',
    'تم الاستلام ✓': 'Received ✓',
    'الفرع ده اتسجل قبل كده في اليومية دي': 'This branch was already recorded for this day',
    'كود': 'Code',
    'قسم': 'Department',
    'حالة الإرسال للشيت': 'Sheet status',
    'الشيت: مش مربوط': 'Sheet: not linked',
    'الشيت: متصل ✓': 'Sheet: connected ✓',
    'حفظ واختبار': 'Save and test',
    'إرسال المنتظر الآن': 'Send pending now',
    'إرسال يومية اليوم': "Send today's day",
    'رابط الوجهة (Web App / Endpoint)': 'Destination URL (Web App / Endpoint)',
    'التوكن (نفس الكلمة السرية اللي في Apps Script)': 'Token (same secret as in Apps Script)',
    'الموظف اللي بيتسجل مع كل حركة': 'Employee recorded with each movement',
    'نعم، ألغِ': 'Yes, cancel',
    'لا': 'No',
    'تقرير استلام يومية الفروع': 'Daily branch receipts report',
    'تقرير استلام الفروع': 'Branch receipts report',
    'نوع التقرير': 'Report type',
    'التقارير': 'Reports',
    'حالة كل باركود': 'Barcode status',
    'أخطاء الفروع': 'Branch errors',
    'تحويلات العلاقات': 'Relations transfers',
    'الاستثناءات': 'Exceptions',
    'طباعة التقرير': 'Print report',
    'اليوم': 'Today',
    'بيحمّل': 'Loading',
    'مفيش إلغاءات في اليومية دي': 'No cancellations on this day',
    'كود الفرع': 'Branch code',
    'التاريخ': 'Date',
    'وصل': 'Arrived',
    'لسه': 'still waiting',
    'مستني': 'Waiting for',
    'مش في قائمة الفروع — يعني ماوصلش في اليومية دي': 'is not in the branch list — so it did not arrive on this day',
    'فيه': 'There are',
    'فرع كمان مطابق — زوّد حرف من الاسم': 'more matching branches — type more letters',
    'وقت الطباعة': 'Printed at',
    'اسم الفرع': 'Branch name',
    'الموظف': 'Employee',
    'وقت الاستلام': 'Received at',
    'وقت الإلغاء': 'Cancelled at',
    'تم استلامه': 'Received',
    'لم يتم استلامه': 'Not received',
    'التسليم للحسابات': 'Handover to Accounts',
    'تم التسليم': 'Handed over',
    'لسه عند التواصل': 'Still with Communication',
    'تم التسليم — استلمه القسمين': 'Handed over — received by both departments',
    'لسه — استلمه التواصل ومستني الحسابات': 'Pending — received by Communication, waiting for Accounts',
    'مفيش فرع استلمه القسمين في اليومية دي': 'No branch was received by both departments on this day',
    'مفيش فرع مستني الحسابات': 'No branch is waiting for Accounts',
    'مفيش استلام في القسم ده في اليومية دي': 'No receipts in this department on this day',
    'الحسابات استلمت': 'Accounts received',
    'فرع قبل التواصل': 'branch(es) before Communication',
    'تواصل': 'Communication',
    'حسابات': 'Accounts',
    'مفيش قسم مسموح لك': 'No department is allowed for you',
    'مش معاك صلاحية الاستلام في قسم': 'You cannot receive in department'
  };
  function lang() {
    try { return window.AlfaI18n && window.AlfaI18n.lang === 'en' ? 'en' : 'ar'; } catch (e) { return 'ar'; }
  }
  function t(s) { return lang() === 'en' ? (EN[s] || s) : s; }

  /* ---------------- أدوات صغيرة ---------------- */
  function el(id) { return document.getElementById(id); }
  function esc(v) {
    try { return escapeHtml(v); } catch (e) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
  }
  function toast(msg) { try { showToast(msg); } catch (e) { /* البرنامج مش جاهز */ } }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { return ymd(new Date()); }
  function parseDay(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { var d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); }
  function hhmm(iso) { var d = new Date(iso); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'bre-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayLabel(s) {
    var d = parseDay(s);
    if (lang() === 'en') return EN_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + EN_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function dateText(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return lang() === 'en' ? (m[1] + '-' + m[2] + '-' + m[3]) : (m[3] + '/' + m[2] + '/' + m[1]);
  }
  function downloadBlob(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
  }

  /* ---------------- حالة الشاشة ---------------- */
  var S = {
    ready: false,      /* الشاشة اتولدت في الصفحة */
    day: todayISO(),
    dept: 'تواصل',
    rows: [],          /* حركات اليوم (كل الأقسام) */
    scans: [],         /* مسحات مرفوضة اليوم (مكرر / كود غير موجود) */
    panel: null,       /* null | barcodes | reports | sheets */
    last: null,        /* نتيجة آخر مسحة */
    loaded: false,
    loadedAt: 0,
    loading: false,
    error: '',
    confirmCancel: null, /* سطر مستني تأكيد الإلغاء */
    bcQuery: ''          /* نص البحث في شبكة باركودات الفروع */
  };

  /* ---------------- الوصول لبيانات البرنامج (قراءة بس) ---------------- */
  function appUser() {
    var u = null;
    try { u = getCurrentUser(); } catch (e) { u = null; }
    if (!u) { try { u = (state && state.currentUser) || null; } catch (e) { u = null; } }
    return { id: u && u.id ? String(u.id) : '', name: (u && (u.fullName || u.username)) || '' };
  }
  function appBranches() {
    var list = [];
    try { if (Array.isArray(BRANCHES)) list = BRANCHES; } catch (e) { list = []; }
    return list.map(function (b) {
      return { code: String(b.code == null ? '' : b.code), name: String(b.name == null ? '' : b.name) };
    }).filter(function (b) { return b.code; });
  }
  function can(perm) {
    try { return typeof hasPerm === 'function' ? Boolean(hasPerm(perm)) : true; } catch (e) { return true; }
  }
  /* v263 — الأقسام اللي المستخدم معاه صلاحية يستلم فيها.
     لو مفيش صلاحية قسم خالص بترجع قايمة فاضية، والشاشة بتقولها بصراحة
     بدل ما تسجّل استلام في قسم مش من حقه. */
  function allowedDepts() {
    return DEPTS.filter(function (d) { return can(PERM_DEPT[d]); });
  }
  function deptAllowed(d) { return allowedDepts().indexOf(d) !== -1; }
  function ensureDept() {
    var ok = allowedDepts();
    if (ok.length && ok.indexOf(S.dept) === -1) S.dept = ok[0];
  }
  function db() {
    try { return sb || null; } catch (e) { return null; }
  }
  function dbErrorText(e) {
    if (!e) return 'خطأ غير معروف';
    var msg = String(e.message || e.error_description || e.details || e || '');
    if (String(e.code) === '23505' || /duplicate key|unique/i.test(msg)) return 'مكرر';
    return msg;
  }

  /* ---------------- تحميل يوم من القاعدة ---------------- */
  async function loadDay(day, opts) {
    var sbx = db();
    if (!sbx) { S.error = 'مفيش اتصال بقاعدة البيانات'; S.rows = []; S.scans = []; return; }
    S.loading = true;
    if (!opts || !opts.silent) S.error = '';
    render();
    try {
      var r = await sbx.from(T_RECEIPTS).select('*').eq('receipt_day', day);
      if (r && r.error) throw r.error;
      var s = await sbx.from(T_SCANS).select('*').eq('receipt_day', day);
      if (s && s.error) throw s.error;
      S.rows = (r && r.data) || [];
      S.scans = (s && s.data) || [];
      S.loaded = true;
      S.loadedAt = Date.now();
    } catch (e) {
      S.error = dbErrorText(e);
      S.rows = [];
      S.scans = [];
    }
    S.loading = false;
    render();
  }

  /* ---------------- مشتقات اليوم ---------------- */
  function deptRows(day, dept, src) {
    /* v239 — التقرير بيمرّر صفوف اليومية اللي هو قراها؛ من غيره بنستخدم صفوف الشاشة */
    var all = (src && src.length !== undefined) ? src : S.rows;
    return all.filter(function (r) { return String(r.receipt_day) === day && String(r.department) === dept; })
      .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? -1 : 1; });
  }
  /* الكود → سطر الاستلام اللي لسه محسوب (الإلغاء بيشيله من الحساب) */
  function effectiveMap(day, dept, src) {
    var rows = deptRows(day, dept, src);
    var map = {};
    rows.forEach(function (r) {
      if (String(r.kind) !== KIND_IN) return;
      if (r.cancelled_at) return;
      map[String(r.branch_code)] = r;
    });
    return map;
  }
  function stats(day, dept, src, scanSrc) {
    var rows = deptRows(day, dept, src);
    var eff = effectiveMap(day, dept, src);
    var branches = appBranches();
    var receivedCodes = Object.keys(eff);
    var missing = branches.filter(function (b) { return !eff[b.code]; })
      .sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var sc = (scanSrc || S.scans).filter(function (x) { return String(x.receipt_day) === day && String(x.department) === dept; });
    var dup = sc.filter(function (x) { return String(x.kind) === SCAN_DUP; }).length;
    var unknown = sc.filter(function (x) { return String(x.kind) === SCAN_UNKNOWN; }).length;
    var cancels = rows.filter(function (r) { return String(r.kind) === KIND_CANCEL; }).length;
    var receipts = rows.filter(function (r) { return String(r.kind) === KIND_IN; }).length;
    return {
      total: branches.length,
      received: receivedCodes.length,
      missingCount: Math.max(0, branches.length - receivedCodes.length),
      dup: dup, unknown: unknown, cancels: cancels, receipts: receipts,
      scans: receipts + dup + unknown,
      missing: missing
    };
  }
  function findBranch(code) {
    var c = String(code);
    var list = appBranches();
    for (var i = 0; i < list.length; i++) if (list[i].code === c) return list[i];
    return null;
  }

  /* ---------------- v239: البحث بكود الفرع في اليومية ----------------
     بيدوّر بكود الفرع أو اسمه، وبيرجّع حالته في اليومية المختارة:
     وصل (مين استلمه وامتى) أو لسه ماوصلش (مستني أي قسم). */
  function branchByCode(code) {
    var c = String(code || '').trim();
    if (!c) return null;
    var list = appBranches();
    for (var i = 0; i < list.length; i++) if (String(list[i].code) === c) return list[i];
    return null;
  }

  function branchArrival(day, rows, branch) {
    var code = String(branch.code);
    var out = { code: code, name: branch.name || '', got: [], waiting: [] };
    DEPTS.forEach(function (d) {
      var r = effectiveMap(day, d, rows)[code];
      if (r) out.got.push({ dept: d, at: r.received_at, employee: r.employee_name || '' });
      else out.waiting.push(d);
    });
    return out;
  }

  /* نتيجة البحث: سطر واحد — وصل (مين وامتى) أو لسه ماوصلش (مستني مين) */
  function branchLookupHtml(day, rows, code) {
    var q = String(code || '').trim();
    if (!q) return '';
    var branch = branchByCode(q);
    if (!branch) {
      return '<div class="bre-msg err">' + esc(t('الفرع')) + ' ' + esc(q) + ' ' +
        esc(t('مش في قائمة الفروع — يعني ماوصلش في اليومية دي')) + '</div>';
    }
    var st = branchArrival(day, rows, branch);
    if (st.got.length) {
      var gotTxt = st.got.map(function (g) {
        return t('قسم') + ' ' + esc(t(g.dept)) + ' ' + esc(hhmm(g.at)) + (g.employee ? ' · ' + esc(g.employee) : '');
      }).join(' · ');
      return '<div class="bre-msg ok"><b>' + esc(st.code) + ' ' + esc(st.name) + '</b> — '
        + '<b>' + esc(t('وصل')) + '</b> ' + gotTxt
        + (st.waiting.length ? ' · ' + esc(t('لسه')) + ' ' + esc(st.waiting.map(function (d) { return t(d); }).join(' / ')) : '')
        + '</div>';
    }
    return '<div class="bre-msg err"><b>' + esc(st.code) + ' ' + esc(st.name) + '</b> — '
      + '<b>' + esc(t('لسه ماوصلش')) + '</b> ' + esc(t('مستني')) + ' '
      + esc(st.waiting.map(function (d) { return t(d); }).join(' / ')) + '</div>';
  }

  /* ---------------- بناء الشاشة ---------------- */
  function ensureSection() {
    if (document.getElementById(SECTION_ID)) { S.ready = true; return true; }
    var host = document.querySelector('main.content') || document.querySelector('.content');
    if (!host) return false;
    var sec = document.createElement('section');
    sec.id = SECTION_ID;
    sec.className = 'screen bre-scope';
    sec.style.display = 'none';
    sec.innerHTML = '<div id="breRoot"></div>';
    host.appendChild(sec);
    S.ready = true;
    return true;
  }

  function render() {
    if (!ensureSection()) return;
    ensureDept();
    var root = el('breRoot');
    if (!root) return;
    var hadFocus = document.activeElement && document.activeElement.id === 'breScan';
    var caret = hadFocus ? document.activeElement.value : '';
    root.innerHTML = renderTop() + (S.panel ? renderPanel() : renderScanArea());
    if (S.panel === 'barcodes') { paintBarcodeGrid(); applyBarcodeFilter(); }
    if (hadFocus && !S.panel) {
      var inp = el('breScan');
      if (inp) { inp.focus(); inp.value = caret; }
    }
  }

  function renderTop() {
    var st = stats(S.day, S.dept);
    var html = '<div class="card bre-top"><div class="bre-bar">';
    /* v263 — القسم بيتعرض على قد صلاحية المستخدم: واحد بس = ثابت ومش بيتغيّر */
    var myDepts = allowedDepts();
    if (myDepts.length > 1) {
      html += '<div class="bre-ctl"><label for="breDept">' + t('القسم') + '</label>' +
        '<select id="breDept">' +
        myDepts.map(function (d) {
          return '<option value="' + esc(d) + '"' + (d === S.dept ? ' selected' : '') + '>' + esc(t(d)) + '</option>';
        }).join('') + '</select></div>';
    } else {
      html += '<div class="bre-ctl"><label>' + t('القسم') + '</label>' +
        '<span class="pill" id="breDept">' + esc(myDepts.length ? t(myDepts[0]) : t('مفيش قسم مسموح لك')) + '</span></div>';
    }
    html += '<div class="bre-ctl"><label>' + t('اليومية') + '</label><div class="bre-day">' +
      '<button type="button" class="bre-day-btn" data-bre-act="day-up" title="' + t('اليومية') + '">▲</button>' +
      '<div class="bre-day-label">' + esc(dayLabel(S.day)) + '</div>' +
      '<button type="button" class="bre-day-btn" data-bre-act="day-down" title="' + t('اليومية') + '">▼</button>' +
      '</div></div>';
    html += '<div class="bre-counters">' +
      counter('is-ok', st.received, t('تم الاستلام')) +
      counter('is-miss', st.missingCount, t('لم يتم')) +
      counter('is-dup', st.dup, t('مكرر')) +
      counter('', st.unknown, t('كود غير موجود')) +
      '</div>';
    html += '<button type="button" class="btn-light" data-bre-act="refresh">' + t('تحديث') + '</button>';
    html += '</div>';
    if (S.error) html += '<div class="bre-msg err">' + esc(S.error) + '</div>';
    html += '</div>';
    return html;
  }
  function counter(cls, n, label) {
    return '<div class="bre-count ' + cls + '"><b>' + n + '</b><span>' + esc(label) + '</span></div>';
  }

  function renderScanArea() {
    var html = '<div class="bre-grid">';
    html += '<div class="card bre-scan-card">' +
      '<div class="card-title"><span>' + t('امسح باركود الفرع') + '</span>' +
      '<span class="pill" style="background:var(--bg);color:var(--text);">' + esc(t(S.dept)) + '</span></div>' +
      '<label class="bre-scan-label" for="breScan">' + t('كود الفرع') + '</label>' +
      '<input id="breScan" class="bre-scan-input" type="text" inputmode="numeric" autocomplete="off" ' +
      'autocorrect="off" spellcheck="false" placeholder="— — —" />' +
      '<div class="bre-hint">' + t('اكتب الكود ثم Enter — أو ▲ ▼ لتغيير اليومية') + '</div>' +
      /* v262 — خانة بحث باسم الفرع جنب خانة المسح، للفرع اللي باركوده مش موجود:
         تختار الفرع فيتحول لكوده ويتسجل استلامه على طول. */
      '<label class="bre-scan-label" for="breBranchSearch" style="margin-top:10px;">' + t('أو ابحث باسم الفرع') + '</label>' +
      '<input id="breBranchSearch" type="search" list="breBranchList" autocomplete="off" autocorrect="off" spellcheck="false" dir="auto"' +
      ' placeholder="' + esc(t('اكتب اسم الفرع أو كوده')) + '"' +
      ' style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit;font:inherit;" />' +
      '<datalist id="breBranchList">' + appBranches().map(function (b) {
        return '<option value="' + esc(String(b.name || '')) + '" label="' + esc(String(b.code)) + '"></option>';
      }).join('') + '</datalist>' +
      renderResult() +
      '<div class="bre-actions" style="margin-top:12px;">' +
      '<button type="button" class="btn-light" data-bre-act="panel-barcodes">' + t('باركودات الفروع') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="panel-reports">' + t('التقارير') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="add-branch">' + t('إضافة فرع') + '</button>' +
      (MODE === 'device' ? '<button type="button" class="btn-light" data-bre-act="panel-sheets">' + t('ربط الشيت') + '</button>' : '') +
      '</div></div>';
    html += '<div class="card bre-list-card">' +
      '<div class="card-title"><span>' + t('استلامات اليومية') + '</span>' +
      '<span class="pill" style="background:var(--bg);color:var(--text);" id="breListCount">' +
      Object.keys(effectiveMap(S.day, S.dept)).length + '</span></div>' +
      renderList() + '</div>';
    html += '</div>';
    return html;
  }

  function renderResult() {
    var r = S.last;
    if (!r) {
      return '<div class="bre-result"><div class="bre-r1">' + t('جاهز للمسح') + '</div>' +
        '<div class="bre-r3">' + t('الكود يظهر هنا بعد كل مسحة') + '</div></div>';
    }
    if (r.kind === 'ok') {
      return '<div class="bre-result is-ok"><div class="bre-r1">' + t('تم الاستلام ✓') + '</div>' +
        '<div class="bre-r2">' + t('كود') + ' ' + esc(r.code) + ' — ' + esc(r.name || '') + '</div>' +
        '<div class="bre-r3">' + esc(t(r.dept)) + ' · ' + esc(hhmm(r.at)) + ' · ' + esc(r.employee || '') + '</div>' +
        (r.canCancel ? '<div class="bre-actions"><button type="button" class="bre-x" data-bre-act="cancel" data-id="' +
          esc(r.id) + '">' + t('إلغاء الاستلام') + '</button></div>' : '') +
        '</div>';
    }
    if (r.kind === 'dup') {
      return '<div class="bre-result is-dup"><div class="bre-r1">' + t('مكرر') + '</div>' +
        '<div class="bre-r2">' + t('الفرع ده اتسجل قبل كده في اليومية دي') + '</div>' +
        '<div class="bre-r3">' + t('كود') + ' ' + esc(r.code) + ' — ' + esc(r.name || '') +
        (r.prevTime ? ' · ' + esc(r.prevTime) + (r.prevEmployee ? ' · ' + esc(r.prevEmployee) : '') : '') + '</div></div>';
    }
    return '<div class="bre-result is-bad"><div class="bre-r1">' + t('كود غير موجود') + '</div>' +
      '<div class="bre-r2">' + t('كود') + ': ' + esc(r.code) + '</div>' +
      '<div class="bre-r3">' + esc(r.note || '') + '</div></div>';
  }

  function renderList() {
    var eff = effectiveMap(S.day, S.dept);
    var rows = Object.keys(eff).map(function (k) { return eff[k]; })
      .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? 1 : -1; });
    var st = stats(S.day, S.dept);
    if (!rows.length) {
      return '<div class="bre-list"><div class="bre-empty">' + t('لا يوجد استلام في هذا اليوم بعد') + '</div>' +
        (st.cancels ? '<div class="bre-empty">' + t('ملغى') + ': ' + st.cancels + '</div>' : '') + '</div>';
    }
    var html = rows.map(function (r) {
      var canCancel = can(PERM_CANCEL) && deptAllowed(r.department) && (Date.now() - Date.parse(r.received_at)) <= CANCEL_MS;
      var btn;
      if (String(S.confirmCancel) === String(r.id)) {
        btn = '<button type="button" class="bre-x" data-bre-act="cancel" data-id="' + esc(r.id) + '">' + t('نعم، ألغِ') + '</button>' +
          ' <button type="button" class="bre-x" data-bre-act="cancel-no" style="color:var(--muted);border-color:var(--border);">' + t('لا') + '</button>';
      } else {
        btn = canCancel
          ? '<button type="button" class="bre-x" data-bre-act="cancel" data-id="' + esc(r.id) + '">' + t('إلغاء') + '</button>'
          : '<button type="button" class="bre-x" disabled>' + t('مقفل') + '</button>';
      }
      return '<div class="bre-row">' +
        '<div class="bre-code">' + esc(r.branch_code) + '</div>' +
        '<div><div class="bre-name">' + esc(r.branch_name || '') + '</div>' +
        '<div class="bre-meta">' + esc(hhmm(r.received_at)) + ' · ' + esc(r.employee_name || '') + '</div></div>' +
        '<div>' + btn + '</div></div>';
    }).join('');
    return '<div class="bre-list">' + html +
      (st.cancels ? '<div class="bre-empty">' + t('ملغى') + ': ' + st.cancels + '</div>' : '') + '</div>';
  }

  /* ---------------- لوحات الشاشة (باركودات / تقارير / الشيت) ---------------- */
  function renderPanel() {
    var head = '<div class="card"><div class="card-title"><span>' +
      esc(S.panel === 'barcodes' ? t('باركودات الفروع') : S.panel === 'reports' ? t('التقارير') : t('ربط الشيت')) +
      '</span><button type="button" class="btn-light" data-bre-act="panel-close">' + t('رجوع للمسح') + ' ✕</button></div>';
    if (S.panel === 'barcodes') return head + renderBarcodesPanel() + '</div>';
    if (S.panel === 'reports') return head + renderReportsPanel() + '</div>';
    return head + renderSheetsPanel() + '</div>';
  }

  function renderBarcodesPanel() {
    var branches = appBranches().sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var html = '<div class="bre-bar" style="margin-bottom:10px;">' +
      '<div class="bre-ctl" style="min-width:auto;"><label>&nbsp;</label>' +
      '<button type="button" class="btn-light" data-bre-act="refresh-branches">' + t('تحديث') + '</button></div>' +
      '<div class="bre-ctl" style="min-width:240px;flex:1 1 240px;">' +
      '<label for="breBcSearch">' + t('بحث بالكود أو الاسم') + '</label>' +
      '<input type="search" id="breBcSearch" autocomplete="off" spellcheck="false" dir="auto"' +
      ' placeholder="' + esc(t('بحث بالكود أو الاسم')) + '" value="' + esc(S.bcQuery) + '"' +
      ' style="width:100%;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit;font:inherit;">' +
      '</div>' +
      '<div class="bre-ctl" style="min-width:auto;margin-inline-start:auto;"><label>&nbsp;</label>' +
      '<button type="button" class="btn-primary" data-bre-act="print-all">' + t('طباعة A4') + '</button></div>' +
      '</div>';
    html += '<div class="bre-note"><span id="breBcCount">' + branches.length + ' ' + t('فرع') + '</span>' +
      ' — كل فرع ليه زرار تحميل PNG وزرار طباعة لابل ٥٠×٢٥ مم.</div>';
    html += '<div class="bre-bc-grid" id="breBcGrid">' + branches.map(function (b) {
      return '<div class="bre-bc-box" data-code="' + esc(b.code) + '">' +
        '<div class="bre-bc-code">' + esc(b.code) + '</div>' +
        '<svg class="bre-bc-svg" data-barcode="' + esc(b.code) + '"></svg>' +
        '<div class="bre-bc-name">' + esc(b.name) + '</div>' +
        '<div class="bre-bc-btns">' +
        '<button type="button" class="bre-bc-png" data-bre-act="png" data-code="' + esc(b.code) + '" data-name="' + esc(b.name) + '">' + t('تحميل PNG') + '</button>' +
        '<button type="button" class="bre-bc-print" data-bre-act="print-label" data-code="' + esc(b.code) + '" data-name="' + esc(b.name) + '">' + t('طباعة') + '</button>' +
        '</div></div>';
    }).join('') + '</div>';
    return html;
  }

  function renderReportsPanel() {
    var html = '<div class="bre-bar" style="margin-bottom:10px;">' +
      '<div class="bre-ctl" style="min-width:auto;"><label>' + t('تقرير يوم') + '</label>' +
      '<div class="bre-day-label">' + esc(dayLabel(S.day)) + '</div></div>' +
      '<div class="bre-actions" style="margin:0;margin-inline-start:auto;">' +
      '<button type="button" class="btn-primary" data-bre-act="xlsx-day">' + t('تصدير Excel') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="csv-day">CSV</button>' +
      '<button type="button" class="btn-light" data-bre-act="xlsx-all">' + t('كل السجل Excel') + '</button>' +
      '<button type="button" class="btn-light" data-bre-act="print-report">' + t('طباعة') + '</button>' +
      '</div></div>';
    html += '<div class="bre-rep-grid">' + DEPTS.map(function (d) {
      var st = stats(S.day, d);
      var rows = '';
      rows += statRow(t('عدد الفروع'), st.total, '');
      rows += statRow(t('تم الاستلام'), st.received, 'hl');
      rows += statRow(t('لم يتم الاستلام'), st.missingCount, 'miss');
      rows += statRow(t('مكرر'), st.dup, '');
      rows += statRow(t('كود غير موجود'), st.unknown, '');
      rows += statRow(t('إلغاءات'), st.cancels, '');
      rows += statRow(t('عدد المسحات'), st.scans, '');
      var miss = st.missing.length
        ? '<div class="bre-missing">' + st.missing.map(function (b) {
            return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
          }).join('') + '</div>'
        : '<div class="bre-empty">' + t('كل الفروع تم استلامها في هذا اليوم') + '</div>';
      return '<div class="bre-rep"><div class="bre-rep-head"><span>' + t('قسم') + ' ' + esc(t(d)) + '</span>' +
        '<span>' + esc(dayLabel(S.day)) + '</span></div>' + rows +
        '<div class="bre-missing-head"><span>' + t('الفروع غير المستلمة') + '</span><span>' + st.missing.length + '</span></div>' +
        miss + '</div>';
    }).join('') + '</div>';

    /* التسليم للحسابات — نفس اللي بيطبع في الورقة */
    var ho = handover(S.day);
    var list = function (arr, empty) {
      if (!arr.length) return '<div class="bre-empty">' + empty + '</div>';
      return '<div class="bre-missing">' + arr.map(function (b) {
        return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
      }).join('') + '</div>';
    };
    html += '<div class="bre-rep" style="grid-column:1/-1;">' +
      '<div class="bre-rep-head"><span>' + t('التسليم للحسابات') + '</span>' +
      '<span>' + t('تم التسليم') + ': ' + ho.delivered.length + ' · ' + t('لسه عند التواصل') + ': ' + ho.pending.length + '</span></div>' +
      '<div class="bre-missing-head"><span>' + t('تم التسليم — استلمه القسمين') + '</span><span>' + ho.delivered.length + '</span></div>' +
      list(ho.delivered, t('مفيش فرع استلمه القسمين في اليومية دي')) +
      '<div class="bre-missing-head"><span>' + t('لسه — استلمه التواصل ومستني الحسابات') + '</span><span>' + ho.pending.length + '</span></div>' +
      list(ho.pending, t('مفيش فرع مستني الحسابات')) +
      (ho.reverse.length ? '<div class="bre-note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</div>' : '') +
      '</div>';
    return html;
  }
  function statRow(k, v, cls) {
    return '<div class="bre-stat ' + cls + '"><span>' + esc(k) + '</span><b>' + v + '</b></div>';
  }

  function renderSheetsPanel() {
    return '<div class="bre-note" role="status">' +
      t('ربط Google Sheets متوقف في نسخة التشغيل الداخلي. استلام الفروع والحفظ الأساسي يعملان من خلال قاعدة البيانات.') +
      '</div>';
  }
  function barcodeSvg(code, height) {
    if (typeof window.JsBarcode !== 'function') return '';
    try {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      window.JsBarcode(svg, String(code), {
        format: 'CODE128', width: 2, height: height || 60, displayValue: false,
        margin: 0, background: '#ffffff', lineColor: '#000000'
      });
      return new XMLSerializer().serializeToString(svg);
    } catch (e) { return ''; }
  }

  /* بحث في شبكة الباركودات: بالكود أو باسم الفرع. الأرقام العربية بتتحول لإنجليزية
     عشان لو كتب ٧٢ يلاقي 72. */
  function bcNorm(v) {
    var s = String(v == null ? '' : v);
    var ar = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
    var fa = '\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9';
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), ai = ar.indexOf(c), fi = fa.indexOf(c);
      out += ai >= 0 ? String(ai) : (fi >= 0 ? String(fi) : c);
    }
    return out.replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function applyBarcodeFilter() {
    var grid = el('breBcGrid');
    if (!grid) return;
    var boxes = grid.querySelectorAll('.bre-bc-box');
    var q = bcNorm(S.bcQuery);
    var shown = 0;
    Array.prototype.forEach.call(boxes, function (box) {
      var code = bcNorm(box.getAttribute('data-code'));
      var nameEl = box.querySelector('.bre-bc-name');
      var name = bcNorm(nameEl ? nameEl.textContent : '');
      var hit = !q || code.indexOf(q) >= 0 || name.indexOf(q) >= 0;
      box.style.display = hit ? '' : 'none';
      if (hit) shown += 1;
    });
    var cnt = el('breBcCount');
    if (cnt) {
      cnt.textContent = q
        ? (shown + ' / ' + boxes.length + ' ' + t('فرع'))
        : (boxes.length + ' ' + t('فرع'));
    }
  }

  function paintBarcodeGrid() {
    var nodes = document.querySelectorAll('#breRoot .bre-bc-svg[data-barcode]');
    Array.prototype.forEach.call(nodes, function (svg) {
      var code = svg.getAttribute('data-barcode');
      try {
        window.JsBarcode(svg, String(code), {
          format: 'CODE128', width: 1.6, height: 40, displayValue: false,
          margin: 0, background: '#ffffff', lineColor: '#000000'
        });
        var w = parseFloat(svg.getAttribute('width'));
        var h = parseFloat(svg.getAttribute('height'));
        if (isFinite(w) && isFinite(h) && w > 0 && h > 0) {
          svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
          svg.removeAttribute('width');
          svg.removeAttribute('height');
        }
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } catch (e) { svg.style.height = '0'; }
    });
  }

  /* صورة PNG: الباركود + الكود + اسم الفرع */
  function barcodePng(code, name) {
    var tmp = document.createElement('canvas');
    window.JsBarcode(tmp, String(code), {
      format: 'CODE128', width: 1, height: 100, displayValue: false,
      margin: 0, background: '#ffffff', lineColor: '#000000'
    });
    var modules = tmp.width;
    var scale = Math.max(2, Math.floor(1200 / modules));
    var bcH = 240;
    window.JsBarcode(tmp, String(code), {
      format: 'CODE128', width: scale, height: bcH, displayValue: false,
      margin: 0, background: '#ffffff', lineColor: '#000000'
    });
    var bcW = tmp.width;
    var padX = Math.max(40, 10 * scale);
    var padTop = 46, gap1 = 34, codeH = 78, gap2 = 14, nameH = 62, padBottom = 46;
    var W = bcW + padX * 2;
    var H = padTop + bcH + gap1 + codeH + gap2 + nameH + padBottom;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, padX, padTop);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'ltr';
    ctx.font = '700 66px Consolas, "Courier New", monospace';
    ctx.fillText(String(code), W / 2, padTop + bcH + gap1 + codeH - 14);
    ctx.direction = 'rtl';
    ctx.font = '700 44px "Segoe UI", Tahoma, "Noto Sans Arabic", Arial, sans-serif';
    ctx.fillText(String(name || ''), W / 2, padTop + bcH + gap1 + codeH + gap2 + nameH - 16);
    return new Promise(function (resolve) {
      cv.toBlob(function (blob) { resolve({ blob: blob, width: W, height: H }); }, 'image/png');
    });
  }

  async function downloadBarcodePng(code, name) {
    if (typeof window.JsBarcode !== 'function') { toast('مكتبة الباركود مش محمّلة'); return; }
    var res = await barcodePng(code, name);
    downloadBlob('barcode-' + code + '.png', res.blob);
    toast('تم تحميل الباركود PNG (' + res.width + '×' + res.height + ')');
  }

  /* ---------------- طباعة الليبل (٥٠×٢٥ مم) ---------------- */
  var LABEL_CSS = [
    '*{box-sizing:border-box;}',
    'html,body{margin:0;padding:0;background:#fff;color:#000;height:25mm;overflow:hidden;}',
    'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
    '@page{size:50mm 25mm;margin:0;}',
    '.label{width:50mm;height:24.6mm;padding:2mm;display:flex;flex-direction:column;align-items:center;overflow:hidden;}',
    '.bar{width:38mm;height:10mm;flex:0 0 auto;}',
    '.bar svg{width:38mm;height:10mm;display:block;}',
    '.code{font-size:3.2mm;line-height:1;font-weight:700;letter-spacing:.1mm;direction:ltr;unicode-bidi:isolate;margin-top:.6mm;}',
    '.name{font-size:2.9mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.6mm;}'
  ].join('');

  function labelHtml(code, name) {
    var bar = barcodeSvg(code, 40);
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' +
      esc('باركود الفرع ' + code) + '</title><style>' + LABEL_CSS + '</style></head><body>' +
      '<div class="label">' +
      (bar ? '<div class="bar">' + bar + '</div>' : '') +
      '<div class="code" dir="ltr">' + esc(code) + '</div>' +
      '<div class="name">' + esc(name || '') + '</div>' +
      '</div></body></html>';
  }

  function sheetHtml() {
    var branches = appBranches().sort(function (a, b) { return Number(a.code) - Number(b.code); });
    var cells = branches.map(function (b) {
      var bar = barcodeSvg(b.code, 40);
      return '<div class="lbl">' +
        (bar ? '<div class="bar">' + bar + '</div>' : '') +
        '<div class="code" dir="ltr">' + esc(b.code) + '</div>' +
        '<div class="name">' + esc(b.name) + '</div></div>';
    }).join('');
    var css = [
      '*{box-sizing:border-box;}',
      'html,body{margin:0;padding:0;background:#fff;color:#000;}',
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
      '@page{size:A4;margin:5mm;}',
      '.sheet{display:grid;grid-template-columns:repeat(4,50mm);grid-auto-rows:25mm;gap:0;}',
      '.lbl{width:50mm;height:25mm;padding:2mm;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:flex-start;overflow:hidden;break-inside:avoid;page-break-inside:avoid;}',
      '.bar{width:38mm;height:10mm;}',
      '.bar svg{width:38mm;height:10mm;display:block;}',
      '.code{font-size:3.2mm;line-height:1;font-weight:700;direction:ltr;unicode-bidi:isolate;margin-top:.6mm;}',
      '.name{font-size:2.7mm;line-height:1.05;font-weight:700;width:100%;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.5mm;}'
    ].join('');
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' +
      esc('باركودات الفروع') + '</title><style>' + css + '</style></head><body>' +
      '<div class="sheet">' + cells + '</div></body></html>';
  }

  function printHtml(html) {
    var frame = document.getElementById('brePrintFrame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = 'brePrintFrame';
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('tabindex', '-1');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
      document.body.appendChild(frame);
    }
    try {
      var doc = frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();
    } catch (e) { toast('مش قادر أجهّز الطباعة'); return; }
    setTimeout(function () {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch (e) { toast('المتصفح منع الطباعة'); }
    }, 150);
  }

  function printLabel(code, name) {
    if (typeof window.JsBarcode !== 'function') { toast('مكتبة الباركود مش محمّلة'); return; }
    printHtml(labelHtml(code, name));
  }
  function printAllLabels() { printHtml(sheetHtml()); }

  /* ---------------- طباعة تقرير اليومية (A4) ---------------- */
  /* فروع اليوم المستلمة فعلًا في قسم، بكود واسم من قائمة الفروع */
  function receivedList(day, dept, src) {
    var eff = effectiveMap(day, dept, src);
    var byCode = {};
    appBranches().forEach(function (b) { byCode[b.code] = b; });
    return Object.keys(eff).map(function (c) {
      return byCode[c] || { code: c, name: eff[c].branch_name || '' };
    }).sort(function (a, b) { return Number(a.code) - Number(b.code); });
  }

  /* التسليم للحسابات: مين استلمه القسمين (تم التسليم) ومين التواصل بس (لسه) */
  function handover(day, src) {
    var effT = effectiveMap(day, 'تواصل', src);
    var effH = effectiveMap(day, 'حسابات', src);
    var byCode = {};
    appBranches().forEach(function (b) { byCode[b.code] = b; });
    var delivered = [], pending = [], reverse = [];
    Object.keys(effT).forEach(function (c) {
      var b = byCode[c] || { code: c, name: effT[c].branch_name || '' };
      if (effH[c]) delivered.push(b); else pending.push(b);
    });
    Object.keys(effH).forEach(function (c) {
      if (!effT[c]) reverse.push(byCode[c] || { code: c, name: effH[c].branch_name || '' });
    });
    var byNum = function (a, b) { return Number(a.code) - Number(b.code); };
    return { delivered: delivered.sort(byNum), pending: pending.sort(byNum), reverse: reverse.sort(byNum) };
  }

  function printGrid(list) {
    return '<div class="grid3">' + list.map(function (b) {
      return '<div><b>' + esc(b.code) + '</b><span>' + esc(b.name) + '</span></div>';
    }).join('') + '</div>';
  }

  function reportHtml(day, src, scanSrc) {
    var ui = {};
    try { ui = state.ui || {}; } catch (e) { ui = {}; }
    var appTitle = String(ui.appTitle || 'نظام استلام ومتابعة التحويلات');
    var company = String(ui.companyName || '');
    var who = appUser().name || '';
    var now = new Date();
    var stamp = ymd(now) + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());

    var css = [
      '*{box-sizing:border-box;}',
      'html,body{margin:0;padding:0;background:#fff;color:#000;}',
      'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;}',
      '@page{size:A4;margin:12mm;}',
      'h1{font-size:17px;margin:0 0 2mm;}',
      '.sub{font-size:11px;color:#333;margin-bottom:6mm;display:flex;justify-content:space-between;gap:6mm;flex-wrap:wrap;}',
      '.sub b{font-size:12px;}',
      '.dept{margin-bottom:7mm;}',
      '.dept h2{font-size:14px;margin:0 0 3mm;padding-bottom:1.5mm;border-bottom:1.5px solid #111;break-after:avoid;page-break-after:avoid;}',
      '.hand h2{border-bottom-width:2px;}',
      '.hand{break-before:page;page-break-before:always;}',
      '.hand-head{break-inside:avoid;page-break-inside:avoid;}',
      '.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-bottom:2mm;}',
      '.stat{border:1px solid #999;border-radius:2mm;padding:2mm;text-align:center;}',
      '.stat b{display:block;font-size:15px;line-height:1.3;}',
      '.stat span{font-size:9.5px;color:#333;}',
      'h3{font-size:12px;margin:3.5mm 0 1.5mm;break-after:avoid;page-break-after:avoid;}',
      'h3 span{color:#555;font-weight:600;}',
      '.grid3{columns:3;column-gap:6mm;font-size:10px;}',
      '.grid3 div{break-inside:avoid;page-break-inside:avoid;padding:0.6mm 0;border-bottom:1px dotted #ccc;display:flex;gap:2mm;}',
      '.grid3 b{min-width:11mm;direction:ltr;text-align:right;}',
      'table{width:100%;border-collapse:collapse;font-size:10px;}',
      'th,td{border:1px solid #bbb;padding:1.2mm 2mm;text-align:right;}',
      'th{background:#eee;}',
      'td.c{font-weight:700;direction:ltr;text-align:center;}',
      '.none{font-size:10px;color:#555;margin:0;}',
      '.note{font-size:9.5px;color:#333;margin:2mm 0 0;}',
      '.foot{margin-top:6mm;border-top:1px solid #bbb;padding-top:2mm;font-size:9px;color:#444;display:flex;justify-content:space-between;gap:4mm;flex-wrap:wrap;}'
    ].join('');

    var body = '';
    DEPTS.forEach(function (d) {
      var st = stats(day, d, src, scanSrc);
      var got = receivedList(day, d, src);
      var cancels = deptRows(day, d, src).filter(function (r) { return String(r.kind) === KIND_CANCEL; })
        .sort(function (a, b) { return String(a.received_at) < String(b.received_at) ? -1 : 1; });

      var boxes = [
        [t('عدد الفروع'), st.total], [t('تم الاستلام'), st.received], [t('لم يتم الاستلام'), st.missingCount],
        [t('مكرر'), st.dup], [t('كود غير موجود'), st.unknown], [t('إلغاءات'), st.cancels], [t('عدد المسحات'), st.scans]
      ].map(function (x) {
        return '<div class="stat"><b>' + x[1] + '</b><span>' + esc(x[0]) + '</span></div>';
      }).join('');

      var cancelBlock = cancels.length
        ? '<table><thead><tr><th>' + t('كود الفرع') + '</th><th>' + t('اسم الفرع') + '</th>' +
          '<th>' + t('الموظف') + '</th><th>' + t('وقت الإلغاء') + '</th></tr></thead><tbody>' +
          cancels.map(function (r) {
            return '<tr><td class="c">' + esc(r.branch_code) + '</td><td>' + esc(r.branch_name || '') + '</td>' +
              '<td>' + esc(r.employee_name || '') + '</td><td class="c">' + esc(hhmm(r.received_at)) + '</td></tr>';
          }).join('') + '</tbody></table>'
        : '<p class="none">' + t('مفيش إلغاءات في اليومية دي') + '</p>';

      body += '<section class="dept">' +
        '<h2>' + t('قسم') + ' ' + esc(t(d)) + '</h2>' +
        '<div class="stats">' + boxes + '</div>' +
        '<h3>' + t('تم استلامه') + ' <span>(' + got.length + ')</span></h3>' +
        (got.length ? printGrid(got) : '<p class="none">' + t('مفيش استلام في القسم ده في اليومية دي') + '</p>') +
        '<h3>' + t('لم يتم استلامه') + ' <span>(' + st.missing.length + ')</span></h3>' +
        (st.missing.length ? printGrid(st.missing) : '<p class="none">' + t('كل الفروع تم استلامها في هذا اليوم') + '</p>') +
        '<h3>' + t('إلغاءات') + ' <span>(' + cancels.length + ')</span></h3>' + cancelBlock +
        '</section>';
    });

    var ho = handover(day, src);
    body += '<section class="dept hand">' +
      '<div class="hand-head">' +
      '<h2>' + t('التسليم للحسابات') + '</h2>' +
      '<div class="stats">' +
        '<div class="stat"><b>' + ho.delivered.length + '</b><span>' + t('تم التسليم') + '</span></div>' +
        '<div class="stat"><b>' + ho.pending.length + '</b><span>' + t('لسه عند التواصل') + '</span></div>' +
      '</div></div>' +
      '<h3>' + t('تم التسليم — استلمه القسمين') + ' <span>(' + ho.delivered.length + ')</span></h3>' +
      (ho.delivered.length ? printGrid(ho.delivered) : '<p class="none">' + t('مفيش فرع استلمه القسمين في اليومية دي') + '</p>') +
      '<h3>' + t('لسه — استلمه التواصل ومستني الحسابات') + ' <span>(' + ho.pending.length + ')</span></h3>' +
      (ho.pending.length ? printGrid(ho.pending) : '<p class="none">' + t('مفيش فرع مستني الحسابات') + '</p>') +
      (ho.reverse.length ? '<p class="note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</p>' : '') +
      '</section>';

    return '<!DOCTYPE html><html lang="' + (lang() === 'en' ? 'en' : 'ar') + '" dir="' + (lang() === 'en' ? 'ltr' : 'rtl') + '">' +
      '<head><meta charset="utf-8"><title>' + esc(t('تقرير استلام يومية الفروع')) + '</title>' +
      '<style>' + css + '</style></head><body>' +
      '<h1>' + esc(t('تقرير استلام يومية الفروع')) + '</h1>' +
      '<div class="sub"><span>' + esc(company) + '</span>' +
      '<span>' + t('اليومية') + ': <b>' + esc(dayLabel(day)) + '</b></span></div>' +
      body +
      '<div class="foot"><span>' + esc(appTitle) + '</span>' +
      '<span>' + t('الموظف') + ': ' + esc(who || '—') + '</span>' +
      '<span>' + t('وقت الطباعة') + ': ' + esc(stamp) + '</span></div>' +
      '</body></html>';
  }

  function printReport() { printHtml(reportHtml(S.day)); }

  /* ---------------- تقرير استلام الفروع جوه شاشة «التقارير وتاريخ الكود» ---------------- */
  var RPT = { day: '', rows: null, scans: null, loading: false, error: '', active: false, branchQuery: '',
    range: { from: '', to: '', rows: null, scans: null, loading: false, error: '' } };

  /* v199 — قايمة اختيار بدل صف أزرار التقارير الخمسة */
  function ensureReportSelect() {
    var tabs = document.querySelector('#screen-reports .report-tabs');
    if (!tabs) return false;
    tabs.classList.add('bre-hidden');
    if (document.getElementById('breReportSelect')) return true;
    var wrap = document.createElement('div');
    wrap.className = 'bre-scope bre-rptsel';
    wrap.id = 'breReportSelectWrap';
    wrap.innerHTML = '<label for="breReportSelect">' + t('نوع التقرير') + '</label>' +
      '<select id="breReportSelect">' +
      '<option value="r_barcode">' + t('حالة كل باركود') + '</option>' +
      '<option value="r_errors">' + t('أخطاء الفروع') + '</option>' +
      '<option value="r_relations">' + t('تحويلات العلاقات') + '</option>' +
      '<option value="r_exceptions">' + t('الاستثناءات') + '</option>' +
      (typeof window.alfaWorkVolumeAllowed === 'function' && window.alfaWorkVolumeAllowed() ? '<option value="r_workvolume">' + t('حجم عمل الفروع') + '</option>' : '') +
      '<option value="bre">' + t('تقرير استلام الفروع') + '</option>' +
      '</select>';
    tabs.parentNode.insertBefore(wrap, tabs);
    try { ensureWorkVolumeOption(); } catch (e) { }
    /* العنوان كان «التقارير الأربعة» وبقوا خمسة في قايمة واحدة */
    try {
      var h2 = document.querySelector('#screen-reports .report-heading h2');
      if (h2 && h2.textContent.trim() !== t('التقارير')) h2.textContent = t('التقارير');
    } catch (e) { }
    var sel = wrap.querySelector('select');
    sel.addEventListener('change', guard(function () {
      var v = String(sel.value || '');
      if (v === 'bre') {
        var bt = document.getElementById('breReportTab');
        if (bt) bt.click();
        return;
      }
      var b = document.querySelector('#screen-reports [data-report="' + v + '"]');
      if (b) b.click();
    }));
    return true;
  }

  /* v213 — خيار «حجم عمل الفروع» بيتضاف أو بيتشال حسب صلاحية المستخدم،
     وبيتأكد في كل مرة الشاشة تتفتح. القايمة بتتبني أول مرة قبل ما البرنامج
     يخلص تحميل المستخدم، فالتأكيد مرة واحدة كان بيخلي الخيار يغيب للمدير. */
  function ensureWorkVolumeOption() {
    var sel = document.getElementById('breReportSelect');
    if (!sel) return;
    var allowed = (typeof window.alfaWorkVolumeAllowed === 'function') && window.alfaWorkVolumeAllowed();
    var opt = sel.querySelector('option[value="r_workvolume"]');
    if (allowed && !opt) {
      var o = document.createElement('option');
      o.value = 'r_workvolume';
      o.textContent = t('حجم عمل الفروع');
      var breOpt = sel.querySelector('option[value="bre"]');
      if (breOpt) sel.insertBefore(o, breOpt); else sel.appendChild(o);
    } else if (!allowed && opt) {
      if (sel.value === 'r_workvolume') sel.value = 'r_barcode';
      if (opt.parentNode) opt.parentNode.removeChild(opt);
    }
  }
  window.alfaEnsureWorkVolumeOption = ensureWorkVolumeOption;

  function syncReportSelect() {
    var sel = document.getElementById('breReportSelect');
    if (!sel) return;
    ensureWorkVolumeOption();
    var want = RPT.active ? 'bre' : 'r_barcode';
    if (!RPT.active) {
      var activeBtn = document.querySelector('#screen-reports .tab-btn.active[data-report]');
      if (activeBtn) want = activeBtn.getAttribute('data-report');
    }
    if (sel.value !== want) sel.value = want;
  }

  function ensureReportTab() {
    var tabs = document.querySelector('#screen-reports .report-tabs');
    if (!tabs) return false;
    var existing = document.getElementById('breReportTab');
    if (existing) return true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.id = 'breReportTab';
    btn.setAttribute('data-bre-tab', '1');
    btn.textContent = t('تقرير استلام الفروع');
    btn.addEventListener('click', guard(function () {
      RPT.active = true;
      Array.prototype.forEach.call(document.querySelectorAll('#screen-reports .report-tabs .tab-btn'), function (b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      syncReportSelect();
      renderBreReport();
    }));
    /* أي تاب تاني في الشاشة يشيل التحديد من تابتنا (تابتنا مش من تابات البرنامج) */
    tabs.addEventListener('click', guard(function (ev) {
      if (ev.target === btn) return;
      RPT.active = false;
      btn.classList.remove('active');
    }), true);
    tabs.appendChild(btn);
    return true;
  }

  function breReportDay() {
    if (!RPT.day) RPT.day = todayISO();
    return RPT.day;
  }

  async function loadReportDay(day) {
    RPT.loading = true;
    RPT.error = '';
    renderBreReport();
    var sbx = db();
    if (!sbx) {
      RPT.error = 'مفيش اتصال بقاعدة البيانات';
      RPT.loading = false;
      renderBreReport();
      return;
    }
    try {
      var r = await sbx.from(T_RECEIPTS).select('*').eq('receipt_day', day);
      if (r && r.error) throw r.error;
      var s2 = await sbx.from(T_SCANS).select('*').eq('receipt_day', day);
      if (s2 && s2.error) throw s2.error;
      RPT.rows = (r && r.data) || [];
      RPT.scans = (s2 && s2.data) || [];
    } catch (e) {
      RPT.error = dbErrorText(e);
      RPT.rows = [];
      RPT.scans = [];
    }
    RPT.loading = false;
    renderBreReport();
  }

  /* v244 — تقرير فترة (من / إلى): مين استلم في الفترة كلها ومين ناقص أيام.
     الأيام اللي مفيش فيها أي استلام خالص (عطلة) مش بتتحسب ناقصة. */
  async function loadReportRange(fromDay, toDay) {
    var rg = RPT.range;
    rg.loading = true;
    rg.error = '';
    renderBreReport();
    var sbx = db();
    if (!sbx) {
      rg.error = 'مفيش اتصال بقاعدة البيانات';
      rg.loading = false;
      renderBreReport();
      return;
    }
    try {
      var r = await sbx.from(T_RECEIPTS).select('*').gte('receipt_day', fromDay).lte('receipt_day', toDay);
      if (r && r.error) throw r.error;
      var s2 = await sbx.from(T_SCANS).select('*').gte('receipt_day', fromDay).lte('receipt_day', toDay);
      if (s2 && s2.error) throw s2.error;
      rg.rows = (r && r.data) || [];
      rg.scans = (s2 && s2.data) || [];
    } catch (e) {
      rg.error = dbErrorText(e);
      rg.rows = [];
      rg.scans = [];
    }
    rg.loading = false;
    renderBreReport();
  }

  function rangeCoverage(dept, rows) {
    var cancelled = {};
    (rows || []).forEach(function (r) {
      if (String(r.kind) === KIND_CANCEL && r.ref_id != null) cancelled[String(r.ref_id)] = 1;
    });
    var got = {};
    var activeDays = {};
    (rows || []).forEach(function (r) {
      if (String(r.department) !== dept) return;
      if (String(r.kind) === KIND_CANCEL) return;
      if (cancelled[String(r.id)]) return;
      var day = String(r.receipt_day).slice(0, 10);
      var code = String(r.branch_code);
      if (!got[code]) got[code] = { days: {}, last: '' };
      got[code].days[day] = true;
      if (day > (got[code].last || '')) got[code].last = day;
      activeDays[day] = true;
    });
    var days = Object.keys(activeDays).sort();
    var list = appBranches().map(function (b) {
      var rec = got[b.code] || { days: {}, last: '' };
      var gotDays = Object.keys(rec.days).length;
      var missing = days.filter(function (d) { return !rec.days[d]; });
      return { code: b.code, name: b.name, gotDays: gotDays, missing: missing, last: rec.last };
    });
    return { days: days, list: list };
  }

  function rangeCardHtml() {
    var rg = RPT.range;
    if (!rg.from) rg.from = RPT.day || todayISO();
    if (!rg.to) rg.to = rg.from;
    var h = '<div class="bre-rep" style="margin-bottom:12px;grid-column:1/-1;">' +
      '<div class="bre-rep-head"><span>' + t('تقرير فترة') + '</span><span>' + esc(rg.from) + ' ← ' + esc(rg.to) + '</span></div>' +
      '<div class="bre-bar" style="margin:10px 0;">' +
      '<div class="bre-ctl" style="min-width:170px;"><label for="breRptFrom">' + t('من') + '</label>' +
      '<input type="date" id="breRptFrom" value="' + esc(rg.from) + '" /></div>' +
      '<div class="bre-ctl" style="min-width:170px;"><label for="breRptTo">' + t('إلى') + '</label>' +
      '<input type="date" id="breRptTo" value="' + esc(rg.to) + '" /></div>' +
      '<div class="bre-actions" style="margin:0;"><button type="button" class="btn-primary" data-bre-rpt="range">' + t('عرض الفترة') + '</button></div>' +
      '</div>';
    if (rg.loading) h += '<div class="bre-empty">' + t('بيحمّل') + '…</div>';
    if (rg.error) h += '<div class="bre-msg err">' + esc(rg.error) + '</div>';
    if (rg.rows) h += rangeTableHtml(rg);
    return h + '</div>';
  }

  function rangeTableHtml(rg) {
    var dept = S.dept;
    var cov = rangeCoverage(dept, rg.rows);
    if (!cov.days.length) return '<div class="bre-empty">' + t('مفيش أي استلام في الفترة دي') + '</div>';
    var missingBranches = cov.list.filter(function (x) { return x.missing.length; });
    var full = cov.list.length - missingBranches.length;
    var h = '<div class="bre-note">' + t('قسم') + ' ' + esc(t(dept)) + ' · ' + t('أيام فيها استلام') + ': ' + cov.days.length +
      ' · ' + t('فروع استلمت كل الأيام') + ': ' + full + ' · ' + t('فروع ناقصة') + ': ' + missingBranches.length + '</div>';
    if (!missingBranches.length) return h + '<div class="bre-empty">' + t('كل الفروع استلمت في كل أيام الفترة') + '</div>';
    missingBranches.sort(function (a, b) { return b.missing.length - a.missing.length || Number(a.code) - Number(b.code); });
    h += '<div class="bre-missing">' + missingBranches.map(function (x) {
      var daysTxt = x.missing.slice(0, 6).join(' · ') + (x.missing.length > 6 ? ' …' : '');
      return '<div class="bre-missing-row"><b>' + esc(formatBranch3(x.code)) + '</b><div>' + esc(x.name) +
        ' — ' + t('استلم') + ' ' + x.gotDays + ' / ' + cov.days.length +
        ' · ' + t('ناقص') + ' ' + x.missing.length + ' ' + t('يوم') + ': ' + esc(daysTxt) +
        (x.last ? ' · ' + t('آخر استلام') + ' ' + esc(x.last) : '') + '</div></div>';
    }).join('') + '</div>';
    return h;
  }

  function wireRangeCard() {
    var f = document.getElementById('breRptFrom');
    var tt = document.getElementById('breRptTo');
    if (f) f.addEventListener('change', guard(function () {
      var v = String(f.value || '');
      if (!v) return;
      RPT.range.from = v;
      if (!RPT.range.to || RPT.range.to < v) RPT.range.to = v;
      RPT.range.rows = null;
      loadReportRange(RPT.range.from, RPT.range.to);
    }));
    if (tt) tt.addEventListener('change', guard(function () {
      var v = String(tt.value || '');
      if (!v) return;
      RPT.range.to = v;
      if (RPT.range.from && v < RPT.range.from) RPT.range.from = v;
      RPT.range.rows = null;
      loadReportRange(RPT.range.from, RPT.range.to);
    }));
  }

  function renderBreReport() {
    var box = document.getElementById('reportOutputBox');
    if (!box) return;
    var day = breReportDay();
    if (RPT.rows === null) {
      if (!RPT.loading) { loadReportDay(day); return; }
    }
    var smallList = function (arr, empty) {
      if (!arr.length) return '<div class="bre-empty">' + esc(empty) + '</div>';
      return '<div class="bre-missing">' + arr.map(function (b) {
        return '<div class="bre-missing-row"><b>' + esc(b.code) + '</b><div>' + esc(b.name) + '</div></div>';
      }).join('') + '</div>';
    };
    var html = '<div class="bre-scope">';
    html += '<div class="bre-bar" style="margin-bottom:12px;">' +
      '<div class="bre-ctl" style="min-width:190px;"><label for="breRptDay">' + t('اليومية') + '</label>' +
      '<input type="date" id="breRptDay" value="' + esc(day) + '" /></div>' +
      '<div class="bre-actions" style="margin:0;">' +
      '<button type="button" class="btn-primary" data-bre-rpt="print">' + t('طباعة التقرير') + '</button>' +
      '<button type="button" class="btn-light" data-bre-rpt="today">' + t('اليوم') + '</button>' +
      '<button type="button" class="btn-light" data-bre-rpt="refresh">' + t('تحديث') + '</button>' +
      '</div>' +
      '<div class="bre-day-label" style="margin-inline-start:auto;">' + esc(dayLabel(day)) + '</div>' +
      '</div>';
    html += rangeCardHtml();
    if (RPT.error) html += '<div class="bre-msg err">' + esc(RPT.error) + '</div>';
    if (RPT.loading) html += '<div class="bre-empty">' + t('بيحمّل') + '…</div>';

    if (RPT.rows) {
      var rows = RPT.rows, scans = RPT.scans || [];
      /* v239 — خانتين بس: كود الفرع والتاريخ، والنتيجة سطر واحد */
      html += '<div class="bre-bar" style="margin-bottom:12px;">' +
        '<div class="bre-ctl" style="min-width:170px;"><label for="breRptBranchCode">' + t('كود الفرع') + '</label>' +
        '<input id="breRptBranchCode" type="text" inputmode="numeric" autocomplete="off" value="' + esc(RPT.branchQuery || '') + '" /></div>' +
        '<div class="bre-ctl" style="min-width:170px;"><label for="breRptBranchDay">' + t('التاريخ') + '</label>' +
        '<input type="date" id="breRptBranchDay" value="' + esc(day) + '" /></div>' +
        '<div id="breRptBranchOut" style="flex:1; min-width:240px;">' + branchLookupHtml(day, rows, RPT.branchQuery || '') + '</div>' +
        '</div>';
      html += '<div class="bre-rep-grid">' + DEPTS.map(function (d) {
        var st = stats(day, d, rows, scans);
        var got = receivedList(day, d, rows);
        var body = statRow(t('عدد الفروع'), st.total, '') +
          statRow(t('تم استلامه'), got.length, 'hl') +
          statRow(t('إلغاءات'), st.cancels, '') +
          '<div class="bre-missing-head"><span>' + t('لم يتم استلامه') + '</span><span>' + st.missing.length + '</span></div>' +
          smallList(st.missing, t('كل الفروع تم استلامها في هذا اليوم'));
        return '<div class="bre-rep"><div class="bre-rep-head"><span>' + t('قسم') + ' ' + esc(t(d)) + '</span>' +
          '<span>' + esc(dayLabel(day)) + '</span></div>' + body + '</div>';
      }).join('') + '</div>';

      var ho = handover(day, rows);
      html += '<div class="bre-rep" style="margin-top:12px;">' +
        '<div class="bre-rep-head"><span>' + t('التسليم للحسابات') + '</span>' +
        '<span>' + t('تم التسليم') + ': ' + ho.delivered.length + ' · ' + t('لسه عند التواصل') + ': ' + ho.pending.length + '</span></div>' +
        '<div class="bre-missing-head"><span>' + t('تم التسليم — استلمه القسمين') + '</span><span>' + ho.delivered.length + '</span></div>' +
        smallList(ho.delivered, t('مفيش فرع استلمه القسمين في اليومية دي')) +
        '<div class="bre-missing-head"><span>' + t('لسه — استلمه التواصل ومستني الحسابات') + '</span><span>' + ho.pending.length + '</span></div>' +
        smallList(ho.pending, t('مفيش فرع مستني الحسابات')) +
        (ho.reverse.length ? '<div class="bre-note">' + t('الحسابات استلمت') + ' ' + ho.reverse.length + ' ' + t('فرع قبل التواصل') + '.</div>' : '') +
        '</div>';
    }
    html += '</div>';
    box.innerHTML = html;

    var bqInp = document.getElementById('breRptBranchCode');
    var bqOut = document.getElementById('breRptBranchOut');
    var bqDay = document.getElementById('breRptBranchDay');
    if (bqInp && bqOut) {
      bqInp.addEventListener('input', guard(function () {
        RPT.branchQuery = bqInp.value;
        bqOut.innerHTML = branchLookupHtml(breReportDay(), RPT.rows || [], bqInp.value);
      }));
    }
    if (bqDay) {
      bqDay.addEventListener('change', guard(function () {
        var v = String(bqDay.value || '');
        if (!v) return;
        RPT.day = v;
        RPT.rows = null;
        loadReportDay(v);
      }));
    }
    var inp = document.getElementById('breRptDay');
    if (inp) {
      inp.addEventListener('change', guard(function () {
        var v = String(inp.value || '');
        if (!v) return;
        RPT.day = v;
        RPT.rows = null;
        loadReportDay(v);
      }));
    }
    wireRangeCard();
    box.querySelectorAll('[data-bre-rpt]').forEach(function (b) {
      b.addEventListener('click', guard(function () {
        var act = b.getAttribute('data-bre-rpt');
        if (act === 'print') {
          if (RPT.rows) printHtml(reportHtml(breReportDay(), RPT.rows, RPT.scans || []));
          return;
        }
        if (act === 'range') { RPT.range.rows = null; loadReportRange(RPT.range.from, RPT.range.to); return; }
        if (act === 'today') { RPT.day = todayISO(); RPT.rows = null; loadReportDay(RPT.day); return; }
        if (act === 'refresh') { RPT.rows = null; loadReportDay(breReportDay()); return; }
      }));
    });
  }

  /* ---------------- التصدير (Excel / CSV) ---------------- */
  var COLS = [
    { title: 'القسم', width: 10 },
    { title: 'تاريخ اليومية', width: 14 },
    { title: 'كود الفرع', width: 11 },
    { title: 'اسم الفرع', width: 34 },
    { title: 'الموظف', width: 20 },
    { title: 'وقت الاستلام', width: 20 },
    { title: 'نوع الحركة', width: 12 },
    { title: 'مرجع السطر الملغي', width: 18 },
    { title: 'ملاحظات', width: 26 }
  ];
  var CSV_HEADER = ['القسم', 'تاريخ اليومية', 'كود الفرع', 'اسم الفرع', 'الموظف', 'وقت الاستلام', 'نوع الحركة', 'مرجع السطر الملغي', 'ملاحظات'];

  function stampText(iso) {
    var d = new Date(iso);
    return ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function serial(y, m, d, hh, mi, ss) {
    return (Date.UTC(y, m - 1, d, hh || 0, mi || 0, ss || 0) - Date.UTC(1899, 11, 30)) / 86400000;
  }
  function daySerial(dayStr) { var p = String(dayStr).split('-').map(Number); return serial(p[0], p[1], p[2], 0, 0, 0); }
  function atSerial(iso) {
    var d = new Date(iso);
    return serial(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  }
  function withRefRows(rows) {
    var rowNo = {};
    rows.forEach(function (r, i) { rowNo[String(r.id)] = i + 2; });
    return rows.map(function (r) {
      var ref = (String(r.kind) === KIND_CANCEL && r.ref_id != null) ? (rowNo[String(r.ref_id)] || '') : '';
      return {
        dept: r.department, day: String(r.receipt_day).slice(0, 10), code: r.branch_code,
        name: r.branch_name, employee: r.employee_name, at: r.received_at,
        type: r.kind, refRow: ref, note: r.note || ''
      };
    });
  }
  function sortedRows(rows) {
    return rows.slice().sort(function (a, b) {
      var x = String(a.receipt_day) + String(a.received_at);
      var y = String(b.receipt_day) + String(b.received_at);
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }
  function buildWorkbook(rows) {
    var data = withRefRows(rows);
    var aoa = [COLS.map(function (c) { return c.title; })];
    data.forEach(function (r) {
      aoa.push([r.dept || '', r.day || '', String(r.code || ''), r.name || '', r.employee || '',
        r.at || '', r.type || '', '', r.note || '']);
    });
    var ws = window.XLSX.utils.aoa_to_sheet(aoa);
    var RTL = { horizontal: 'right', vertical: 'center', readingOrder: 2 };
    var HEAD = {
      font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
      fill: { patternType: 'solid', fgColor: { rgb: '0F2A42' } },
      alignment: { horizontal: 'center', vertical: 'center', readingOrder: 2 }
    };
    data.forEach(function (r, i) {
      var row = i + 1;
      var aDay = window.XLSX.utils.encode_cell({ r: row, c: 1 });
      ws[aDay] = { t: 'n', v: daySerial(r.day), z: 'yyyy-mm-dd', s: { alignment: RTL } };
      var aAt = window.XLSX.utils.encode_cell({ r: row, c: 5 });
      ws[aAt] = { t: 'n', v: atSerial(r.at), z: 'yyyy-mm-dd hh:mm:ss', s: { alignment: RTL } };
      var aRef = window.XLSX.utils.encode_cell({ r: row, c: 7 });
      ws[aRef] = (r.refRow === '' || r.refRow == null)
        ? { t: 's', v: '', s: { alignment: RTL } }
        : { t: 'n', v: Number(r.refRow), z: '0', s: { alignment: RTL } };
      for (var c = 0; c < COLS.length; c++) {
        var addr = window.XLSX.utils.encode_cell({ r: row, c: c });
        if (!ws[addr]) ws[addr] = { t: 's', v: '' };
        if (c !== 1 && c !== 5 && c !== 7) ws[addr].s = { alignment: RTL };
      }
    });
    COLS.forEach(function (c, i) {
      var addr = window.XLSX.utils.encode_cell({ r: 0, c: i });
      if (!ws[addr]) ws[addr] = { t: 's', v: c.title };
      ws[addr].s = HEAD;
    });
    ws['!cols'] = COLS.map(function (c) { return { wch: c.width }; });
    ws['!rows'] = [{ hpt: 26 }];
    ws['!views'] = [{ rightToLeft: true }];
    var wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'السجل');
    wb.Workbook = { Views: [{ RTL: true }] };
    return wb;
  }
  async function exportXlsx(scope) {
    if (!window.XLSX) { toast('مكتبة Excel مش محمّلة'); return; }
    var rows;
    if (scope === 'day') {
      rows = sortedRows(S.rows.filter(function (r) { return String(r.receipt_day) === S.day; }));
      if (!rows.length) { toast('لا يوجد حركة في هذا اليوم'); return; }
      var wb = buildWorkbook(rows);
      var out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      downloadBlob('estlam-' + S.day + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('تم تصدير ' + rows.length + ' حركة إلى Excel');
      return;
    }
    var sbx = db();
    if (!sbx) { toast('مفيش اتصال'); return; }
    try {
      var res = await sbx.from(T_RECEIPTS).select('*');
      if (res.error) throw res.error;
      rows = sortedRows(res.data || []);
      if (!rows.length) { toast('السجل فاضي'); return; }
      var wb2 = buildWorkbook(rows);
      var out2 = window.XLSX.write(wb2, { bookType: 'xlsx', type: 'array' });
      downloadBlob('estlam-kol-alsijil.xlsx', new Blob([out2], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('تم تصدير ' + rows.length + ' حركة إلى Excel');
    } catch (e) { toast('التصدير فشل: ' + dbErrorText(e)); }
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    var rows = sortedRows(S.rows.filter(function (r) { return String(r.receipt_day) === S.day; }));
    if (!rows.length) { toast('لا يوجد حركة في هذا اليوم'); return; }
    var data = withRefRows(rows);
    var lines = [CSV_HEADER.join(',')];
    data.forEach(function (r) {
      lines.push([r.dept, r.day, r.code, r.name, r.employee, stampText(r.at), r.type, r.refRow, r.note]
        .map(csvCell).join(','));
    });
    downloadBlob('estlam-' + S.day + '.csv', new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    toast('تم تصدير ' + rows.length + ' حركة');
  }

  /* ---------------- ربط الشيت (النسخة التجريبية بس) ---------------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function sheetConfig() {
    /* v219 — تكامل Google Sheets متوقف، ومفيش أي قراءة لتوكن أو رابط محفوظ
       من نسخة قديمة. الشاشة بتقول إن التكامل متوقف بدل ما تدوّر على بيانات قديمة. */
    return { url: '', token: '' };
  }
  function sheetConfigured(cfg) { return false; /* External Google Sheets disabled for internal deployment. */ }
  function syncStatus() {
    var cfg = sheetConfig();
    var box = lsGet('bre:outbox', []) || [];
    if (!sheetConfigured(cfg)) return { state: 'off', pending: box.length, text: t('الشيت: مش مربوط') };
    return {
      state: box.length ? 'pending' : 'ok', pending: box.length,
      text: box.length ? (box.length + ' حركة مستنية الإرسال') : t('الشيت: متصل ✓')
    };
  }
  async function sheetPost(cfg, body) {
    throw new Error('External Google Sheets integration is disabled in internal mode');
    var res = await fetch(cfg.url, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), redirect: 'follow'
    });
    var text = '';
    try { text = await res.text(); } catch (e) { }
    var data = null;
    try { data = JSON.parse(text); } catch (e) { }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (!data) throw new Error('رد غير مفهوم من الشيت');
    if (data.ok !== true) throw new Error(data.error || 'الشيت رفض الحركة');
    return data;
  }
  function sheetPayload(r) {
    return {
      id: String(r.id), dept: r.department, day: String(r.receipt_day).slice(0, 10), code: r.branch_code,
      name: r.branch_name, employee: r.employee_name, at: r.received_at, type: r.kind,
      refId: r.ref_id == null ? '' : String(r.ref_id), note: r.note || '', shift: ''
    };
  }
  function sheetEnqueue(row) {
    var box = lsGet('bre:outbox', []) || [];
    if (!box.some(function (x) { return String(x.id) === String(row.id); })) {
      box.push({ id: String(row.id), payload: sheetPayload(row), attempts: 0, lastError: '' });
      lsSet('bre:outbox', box);
    }
  }
  async function sheetFlush() {
    var cfg = sheetConfig();
    var box = lsGet('bre:outbox', []) || [];
    if (!sheetConfigured(cfg)) return { skipped: true, sent: 0, failed: 0, remaining: box.length };
    var sent = 0, failed = 0;
    for (var i = 0; i < box.length; i++) {
      var item = box[i];
      try {
        await sheetPost(cfg, { schema: 1, token: cfg.token, employee: item.payload.employee, row: item.payload });
        box = box.filter(function (x) { return String(x.id) !== String(item.id); });
        lsSet('bre:outbox', box);
        sent++;
      } catch (e) {
        item.attempts = (item.attempts || 0) + 1;
        item.lastError = String((e && e.message) || e);
        lsSet('bre:outbox', box);
        failed++;
      }
    }
    return { sent: sent, failed: failed, remaining: (lsGet('bre:outbox', []) || []).length };
  }
  function sheetSendRow(row) {
    return; /* Do not enqueue or transmit branch receipts to external Sheets. */
    if (MODE !== 'device') return;
    var cfg = sheetConfig();
    if (!sheetConfigured(cfg)) return;
    sheetEnqueue(row);
    sheetFlush().then(function () { if (S.panel === 'sheets') render(); }).catch(function () { });
  }

  /* ---------------- الحركات ---------------- */
  function focusScan() {
    var a = document.activeElement;
    /* ما نسرقش التركيز من خانة تانية في نفس الشاشة */
    if (a && a !== document.body && a.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== 'breScan') return;
    var inp = el('breScan');
    if (inp && a !== inp) { try { inp.focus(); } catch (e) { } }
  }

  async function logScan(kind, code) {
    var u = appUser();
    var row = {
      department: S.dept, receipt_day: S.day, branch_code: String(code || ''),
      kind: kind, employee_id: u.id || null, employee_name: u.name || '',
      at: new Date().toISOString()
    };
    S.scans.push(row);
    var sbx = db();
    if (!sbx) return;
    try { await sbx.from(T_SCANS).insert(row); } catch (e) { /* العدادات مش حرجة */ }
  }

  async function addReceipt(code, branch) {
    var u = appUser();
    var row = {
      department: S.dept, receipt_day: S.day,
      branch_code: String(code), branch_name: branch.name,
      employee_id: u.id || null, employee_name: u.name || '',
      received_at: new Date().toISOString(), kind: KIND_IN
    };
    var sbx = db();
    if (!sbx) return { ok: false, error: 'مفيش اتصال بقاعدة البيانات' };
    try {
      var res = await sbx.from(T_RECEIPTS).insert(row).select('*');
      if (res && res.error) throw res.error;
      var saved = (res && res.data && res.data[0]) || row;
      if (!saved.id) saved.id = uid();
      S.rows.push(saved);
      sheetSendRow(saved);
      return { ok: true, row: saved };
    } catch (e) {
      var txt = dbErrorText(e);
      if (txt === 'مكرر') return { ok: false, duplicate: true };
      return { ok: false, error: txt };
    }
  }

  async function handleScan(raw) {
    var text = String(raw == null ? '' : raw).trim();
    var inp = el('breScan');
    if (inp) inp.value = '';
    if (!text) { focusScan(); return; }
    if (!deptAllowed(S.dept)) {
      toast(t('مش معاك صلاحية الاستلام في قسم') + ' ' + t(S.dept));
      focusScan();
      return;
    }
    var cleaned = text.replace(/\s+/g, '');
    var digits = cleaned.replace(/^0+(?=\d)/, '');
    if (!/^\d+$/.test(digits)) {
      S.last = { kind: 'unknown', code: cleaned, note: 'الكود لازم يكون أرقام بس' };
      render(); focusScan(); return;
    }
    var code = digits;
    var branch = findBranch(code);
    if (!branch) {
      await logScan(SCAN_UNKNOWN, code);
      S.last = { kind: 'unknown', code: code, note: 'راجع قائمة الفروع أو أضِف الفرع من لوحة الأدمن' };
      render(); focusScan(); return;
    }
    var eff = effectiveMap(S.day, S.dept);
    if (eff[code]) {
      await logScan(SCAN_DUP, code);
      S.last = {
        kind: 'dup', code: code, name: branch.name,
        prevTime: hhmm(eff[code].received_at), prevEmployee: eff[code].employee_name || '—'
      };
      render(); focusScan(); return;
    }
    if (!can(PERM_ADD)) { toast('مش معاك صلاحية تسجيل الاستلام'); focusScan(); return; }
    var res = await addReceipt(code, branch);
    if (res.duplicate) {
      await logScan(SCAN_DUP, code);
      S.last = { kind: 'dup', code: code, name: branch.name };
    } else if (!res.ok) {
      S.last = { kind: 'unknown', code: code, note: res.error || 'الحفظ فشل' };
    } else {
      S.last = {
        kind: 'ok', code: code, name: branch.name, dept: S.dept,
        at: res.row.received_at, id: res.row.id, employee: res.row.employee_name,
        canCancel: can(PERM_CANCEL)
      };
    }
    render();
    focusScan();
  }

  async function cancelReceipt(id) {
    var row = null;
    for (var i = 0; i < S.rows.length; i++) if (String(S.rows[i].id) === String(id)) { row = S.rows[i]; break; }
    if (!row) return;
    if ((Date.now() - Date.parse(row.received_at)) > CANCEL_MS) {
      toast('مرّ أكثر من 24 ساعة على استلام الفرع ' + row.branch_code);
      return;
    }
    if (!can(PERM_CANCEL)) { toast('مش معاك صلاحية إلغاء الاستلام'); return; }
    var u = appUser();
    var cancelRow = {
      department: row.department, receipt_day: row.receipt_day,
      branch_code: row.branch_code, branch_name: row.branch_name,
      employee_id: u.id || null, employee_name: u.name || '',
      received_at: new Date().toISOString(), kind: KIND_CANCEL,
      ref_id: row.id, note: ''
    };
    var sbx = db();
    if (!sbx) { toast('مفيش اتصال بقاعدة البيانات'); return; }
    try {
      var res = await sbx.from(T_RECEIPTS).insert(cancelRow).select('*');
      if (res && res.error) throw res.error;
      var saved = (res && res.data && res.data[0]) || cancelRow;
      if (!saved.id) saved.id = uid();
      /* في النسخة التجريبية مفيش تريجر، فبنعلّم السطر الأصلي ملغي هنا.
         على الموقع التريجر هو اللي بيكتب cancelled_at في القاعدة. */
      var cancelledAt = new Date().toISOString();
      if (MODE === 'device') {
        try {
          await sbx.from(T_RECEIPTS).update({ cancelled_at: cancelledAt, cancelled_by: u.id || null }).eq('id', row.id);
        } catch (e) { }
      }
      row.cancelled_at = cancelledAt;
      S.rows.push(saved);
      sheetSendRow(saved);
      S.confirmCancel = null;
      if (S.last && String(S.last.id) === String(row.id)) S.last = null;
      toast('تم إلغاء استلام الفرع ' + row.branch_code);
    } catch (e) {
      toast('الإلغاء فشل: ' + dbErrorText(e));
    }
    render();
    focusScan();
  }

  async function setDay(day) {
    S.day = day;
    S.last = null;
    S.confirmCancel = null;
    await loadDay(day);
    focusScan();
  }
  function changeDay(delta) { setDay(addDays(S.day, delta)); toast(dayLabel(S.day)); }

  function openPanel(name) { S.panel = name; S.last = null; render(); }
  function closePanel() { S.panel = null; render(); focusScan(); }

  function openBranchesAdmin() {
    var nav = document.querySelector('.nav-btn[data-nav="admin"]');
    if (!nav) { toast('لوحة الأدمن مش ظاهرة لك'); return; }
    nav.click();
    setTimeout(function () {
      var tab = document.querySelector('[data-admintab="adm_ui"]');
      if (tab) tab.click();
      setTimeout(function () {
        var sel = el('lookupTypeSelect');
        if (sel) { sel.value = 'branch'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
        var host = el('adm_ui');
        if (host) { try { host.scrollIntoView({ block: 'start' }); } catch (e) { } }
        var inp = el('lookupBranchCodeInput');
        if (inp) { try { inp.focus(); } catch (e) { } }
        toast('أضف الفرع هنا (كود + اسم)، وبعدها ارجع لشاشة استلام الفروع');
      }, 150);
    }, 150);
  }

  async function saveSheet() {
    /* v219 — مفيش ربط شيت ولا حفظ توكن. التكامل متوقف وده الرد الوحيد. */
    toast('الربط بـ Google Sheets متوقف في النسخة دي — مفيش أي بيانات بتتحفظ.');
    render();
  }
  async function sendPending() {
    var r = await sheetFlush();
    if (r.skipped) { toast('مفيش ربط بالشيت'); return; }
    toast(r.failed ? ('اتبعت ' + r.sent + ' وفشل ' + r.failed) : ('اتبعت ' + r.sent + ' حركة ✓'));
    render();
  }
  async function sendDay() {
    var rows = S.rows.filter(function (r) { return String(r.receipt_day) === S.day; });
    if (!rows.length) { toast('مفيش حركة في اليومية دي'); return; }
    rows.forEach(sheetEnqueue);
    var r = await sheetFlush();
    toast('يومية ' + dayLabel(S.day) + ': اتبعت ' + r.sent + ' حركة' + (r.failed ? ('، فشل ' + r.failed) : ''));
    render();
  }

  /* ---------------- الأحداث ---------------- */
  var wired = false;
  function wire() {
    if (wired) return;
    var root = el('breRoot');
    if (!root) return;
    wired = true;

    root.addEventListener('click', guard(function (ev) {
      var b = ev.target.closest('[data-bre-act]');
      if (!b) return;
      var act = b.getAttribute('data-bre-act');
      if (act === 'day-up') { changeDay(1); return; }
      if (act === 'day-down') { changeDay(-1); return; }
      if (act === 'refresh') { loadDay(S.day); return; }
      if (act === 'panel-barcodes') { openPanel('barcodes'); return; }
      if (act === 'panel-reports') { openPanel('reports'); return; }
      if (act === 'panel-sheets') { openPanel('sheets'); return; }
      if (act === 'panel-close') { closePanel(); return; }
      if (act === 'add-branch') { openBranchesAdmin(); return; }
      if (act === 'png') { downloadBarcodePng(b.getAttribute('data-code'), b.getAttribute('data-name')); return; }
      if (act === 'print-label') { printLabel(b.getAttribute('data-code'), b.getAttribute('data-name')); return; }
      if (act === 'print-all') { printAllLabels(); return; }
      if (act === 'xlsx-day') { exportXlsx('day'); return; }
      if (act === 'xlsx-all') { exportXlsx('all'); return; }
      if (act === 'print-report') { printReport(); return; }
      if (act === 'csv-day') { exportCsv(); return; }
      if (act === 'sheet-save') { saveSheet(); return; }
      if (act === 'sheet-send') { sendPending(); return; }
      if (act === 'sheet-day') { sendDay(); return; }
      if (act === 'cancel') {
        var id = b.getAttribute('data-id');
        if (String(S.confirmCancel) === String(id)) { cancelReceipt(id); }
        else { S.confirmCancel = id; render(); }
        return;
      }
      if (act === 'cancel-no') { S.confirmCancel = null; render(); return; }
      if (act === 'refresh-branches') { render(); return; }
    }));

    root.addEventListener('input', guard(function (ev) {
      if (!ev.target || ev.target.id !== 'breBcSearch') return;
      S.bcQuery = ev.target.value || '';
      applyBarcodeFilter();
    }));

    root.addEventListener('change', guard(function (ev) {
      var target = ev.target;
      if (!target) return;
      if (target.id === 'breDept') {
        var next = String(target.value);
        if (DEPTS.indexOf(next) === -1 || !deptAllowed(next)) return;
        S.dept = next;
        S.last = null;
        S.confirmCancel = null;
        render();
        focusScan();
        return;
      }
    }));

    root.addEventListener('keydown', guard(function (ev) {
      if (!ev.target || ev.target.id !== 'breScan') return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        handleScan(ev.target.value);
        return;
      }
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        /* الأسهم في خانة المسح بتغيّر اليومية، والكتابة بتفضل في الخانة */
        if (ev.target.value) return;
        ev.preventDefault();
        changeDay(ev.key === 'ArrowUp' ? 1 : -1);
      }
    }));

    /* تبديل اللغة في البرنامج: الشاشة تتكتب تاني بلغة الواجهة */
    document.addEventListener('alfa:lang', guard(function () {
      try { render(); } catch (e) { }
    }));

    /* v262 — اختيار فرع من خانة البحث: بنحوّله لكود ونسجّله استلام على طول */
    root.addEventListener('change', guard(function (ev) {
      if (!ev.target || ev.target.id !== 'breBranchSearch') return;
      var q = String(ev.target.value || '').trim();
      ev.target.value = '';
      if (!q) return;
      var list = appBranches() || [];
      var hit = list.filter(function (b) { return String(b.name || '').trim() === q; })[0]
        || list.filter(function (b) { return String(b.code) === q; })[0]
        || list.filter(function (b) { return String(b.name || '').indexOf(q) !== -1; })[0];
      if (!hit) { toast('مفيش فرع بالاسم ده'); return; }
      var code = String(hit.code);
      var scan = el('breScan');
      if (scan) scan.value = code;
      handleScan(code);
    }));

    root.addEventListener('input', guard(function (ev) {
      if (!ev.target || ev.target.id !== 'breScan') return;
      var v = ev.target.value.replace(/[^\d]/g, '');
      if (v !== ev.target.value) ev.target.value = v;
    }));
  }

  /* ---------------- الشاشة في البرنامج ---------------- */
  function onScreenChange(active) {
    if (active === 'reports') {
      ensureReportSelect();
      ensureReportTab();
      syncReportSelect();
      if (RPT.active) {
        /* بعد ما البرنامج يرسم تقاريره، نرجع نعرض تقريرنا */
        setTimeout(function () { if (RPT.active) renderBreReport(); }, 0);
      }
      return;
    }
    if (active !== SCREEN_KEY) return;
    ensureSection();
    wire();
    if (S.loaded && Date.now() - S.loadedAt > 60000 && !S.loading) {
      /* الشاشة اتفتحت تاني: نقرأ اليوم من جديد في الخلفية (جهاز تاني ممكن يكون سجل) */
      loadDay(S.day, { silent: true });
      return;
    }
    if (!S.loaded && !S.loading) {
      if (db()) loadDay(S.day);
      else {
        S.error = 'مفيش اتصال بقاعدة البيانات';
        render();
        setTimeout(function () { if (db() && !S.loaded && !S.loading) loadDay(S.day); }, 3000);
      }
    } else focusScan();
  }

  function boot() {
    ensureSection();
    ensureReportSelect();
    ensureReportTab();
    wire();
    render();
    try { if (typeof renderAll === 'function') renderAll(); } catch (e) { }
  }

  window.BRE = {
    onScreenChange: onScreenChange,
    open: function () { S.panel = null; render(); },
    reload: function () { return loadDay(S.day); },
    handleScan: handleScan,
    setDay: setDay,
    state: S,
    stats: stats,
    printLabel: printLabel,
    printAllLabels: printAllLabels,
    barcodeSvg: barcodeSvg,
    barcodePng: barcodePng,
    /* v239 — تقرير الاستلام جوه شاشة التقارير (للمعاينة والاختبار) */
    renderReport: renderBreReport,
    reportState: RPT
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', guard(boot));
  else boot();
})();
