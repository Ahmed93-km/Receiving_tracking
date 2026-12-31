/* ===== app.js part 9 (from inline <script> #10) ===== */
/* كل كود مااتقبلش بيتسجل في سجل الاستلام بنفس أعمدة سجل الموقع + سبب الرفض الحقيقي */
(function () {
  /* v216 — حارس الأخطاء: أي فشل في مدخل تنفيذ بيتسجل بالملف والدالة والسطر */
  const guard = window.AlfaBoundary.scope('09-receipt-attempts.js', function () { try { return (typeof activeScreen !== 'undefined') ? activeScreen : ''; } catch (e) { return ''; } }, function () {
    var a = document.activeElement;
    return { focus: a ? (a.id || a.tagName || '') : '' };
  });
  var KEY = "alfa_receipt_attempts";
  var lastSig = "";
  var lastAction = "";

  document.addEventListener("click", guard(function (ev) {
    var el = ev.target;
    for (var i = 0; i < 4 && el; i++) {
      if (el.tagName === "BUTTON") {
        var t = String(el.textContent || "").trim();
        if (/تحويل صحيح|قبول كاستثناء|كاشاتك|علاقات|خطأ/.test(t) && t.length < 60) { lastAction = t; return; }
      }
      el = el.parentElement;
    }
  }), true);

  function digitsOf(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }
  /* v145 — الكود الواحد = سطر واحد في سجل الاستلام. النسخ القديمة اللي اتكتبت
     لنفس الكود بتتدمج في الأحدث، والخانات الفاضية بتتملي من الأقدم. */
  // Minimal local record: no patient, payer, contract, amount, branch or reviewer data.
  function compactAttempt(a) {
    if (!a || typeof a !== "object") return null;
    var code = digitsOf(a.code);
    if (!code) return null;
    return {
      id: String(a.id || "").slice(0, 80),
      code: code,
      status: String(a.status || "").slice(0, 80),
      note: String(a.note || "").slice(0, 240),
      at: String(a.at || "").slice(0, 60)
    };
  }
  // Migrate old browser records once, including records that are no longer shown.
  function minimizeExistingStorage() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw === null) return;
      var old = JSON.parse(raw);
      if (!Array.isArray(old)) return;
      var clean = old.map(compactAttempt).filter(Boolean).slice(-60);
      var encoded = JSON.stringify(clean);
      if (raw !== encoded) localStorage.setItem(KEY, encoded);
    } catch (e) { console.warn('[ALFA_ATTEMPT_MINIMIZE_FAILED]'); }
  }
  minimizeExistingStorage();
  function load() {
    var list;
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { list = []; }
    if (!Array.isArray(list)) return [];
    var by = Object.create(null), order = [], loose = [];
    list.forEach(function (a) {
      var d = digitsOf(a && a.code);
      if (!d) { loose.push(a); return; }
      if (!by[d]) { by[d] = a; order.push(d); return; }
      var keep = by[d];
      ["name", "payer", "contract", "amount", "type", "branch"].forEach(function (f) {
        if (!String(keep[f] || "").trim() && String(a[f] || "").trim()) keep[f] = a[f];
      });
      keep.status = a.status || keep.status;
      keep.note = a.note || keep.note;
      keep.at = a.at || keep.at;
      keep.id = a.id || keep.id;
    });
    var out = order.map(function (d) { return by[d]; }).concat(loose);
    /* السطور القديمة اللي اتكتبت قبل كده من غير اسم: بتتعرض باسم اللي على الجهاز */
    out.forEach(function (a) { if (!String(a.by || "").trim()) a.by = reviewer(); });
    return out;
  }
  /* الكود اللي بقى له سطر تحويل حقيقي في السجل مش محتاج سطر محاولة جانبه */
  /* v145 — اسم المراجع اللي على الجهاز: بيتكتب في عمود «المراجع» في سطر المحاولة */
  function reviewer() {
    try {
      var st = (typeof state !== "undefined" && state) ? state : null;
      var u = st && st.currentUser;
      return u ? String(u.fullName || "") : "";
    } catch (e) { return ""; }
  }
  function appState() {
    try { return (typeof state !== "undefined" && state) ? state : null; } catch (e) { return null; }
  }
  function hasTransferRow(code) {
    try {
      var st = appState();
      if (!st || !Array.isArray(st.transfers)) return false;
      var d = digitsOf(code);
      if (!d) return false;
      return st.transfers.some(function (t) { return !t.archived && digitsOf(t.barcode) === d; });
    } catch (e) { return false; }
  }
  /* v160 — سجل الاستلام بيرسم آخر 40 سطر وبيسيب أي كود له تحويل حقيقي،
     فمفيش لازمة نحتفظ بـ500. بنحتفظ بآخر 60 من السطور اللي لسه بتظهر. */
  function save(l) {
    try {
      var keep = l.filter(function (a) { return a && !hasTransferRow(a.code); })
        .map(compactAttempt).filter(Boolean).slice(-60);
      localStorage.setItem(KEY, JSON.stringify(keep));
    } catch (e) {}
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function nowText() {
    /* v149 — نفس صيغة باقي السطور (نفس الدالة اللي البرنامج بيرسم بيها) */
    try {
      if (typeof formatTimestamp === "function") {
        var t = formatTimestamp(new Date().toISOString());
        if (t) return t;
      }
    } catch (e) {}
    var d = new Date();
    var h = d.getHours(), suffix = h < 12 ? "ص" : "م", h12 = h % 12; if (h12 === 0) h12 = 12;
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() + " " + h12 + ":" + pad(d.getMinutes()) + " " + suffix;
  }
  function reviewer() {
    try {
      if (typeof state !== "undefined" && state && state.currentUser && state.currentUser.fullName) return String(state.currentUser.fullName);
    } catch (e) {}
    return "";   /* مش معروف: نسيب الخانة فاضية بدل ما نكتب حاجة غلط */
  }
  function periodOf(code) {
    try {
      if (typeof cashPartsOf === "function") {
        var q = cashPartsOf(String(code).replace(/\D/g, "")) || {};
        if (q.year && q.month) return String(q.year) + " / " + String(q.month).padStart(2, "0");
      }
    } catch (e) {}
    try {
      var info = (window.cashByCode ? cashByCode(String(code).replace(/\D/g, "")) : null) || {};
      var p = String(info.formatted || "").split("-");
      if (p.length === 4) return (p[1].length === 2 ? "20" + p[1] : p[1]) + " / " + p[2];
    } catch (e) {}
    return "";
  }
  function currentCode() {
    var i = document.getElementById("barcodeInput");
    return i ? String(i.value || "").trim() : "";
  }
  function infoOf(code) {
    var out = { name: "", payer: "", contract: "", amount: "", type: "", branch: "" };
    try {
      var digits = String(code).replace(/\D/g, "");
      var info = (window.cashByCode ? cashByCode(digits) : null) || {};
      var row = (window.cashRowOf ? cashRowOf(digits) : null) || {};
      out.name = String(info.name || "");
      out.payer = String(info.payer || "");
      out.contract = String(info.contract || "");
      out.branch = String(info.branchName || (info.formatted ? String(info.formatted).split("-")[0] : "") || "");
      var c = Number(row.cash || 0), a = Number(row.payer || 0);
      out.amount = (c + a) ? (c + a).toFixed(2) : "";
      out.type = a > 0 && c > 0 ? "نقدي وآجل" : (a > 0 ? "آجل" : (c > 0 ? "نقدي" : ""));
    } catch (e) {}
    return out;
  }

  function add(code, reason) {
    code = String(code || "").trim();
    if (!code) return;
    /* v149 — الكود اللي له سطر في السجل مش محتاج سطر محاولة (سطر واحد للكود) */
    if (hasTransferRow(code)) return;
    /* v149 — سطر المحاولة مكتوب بالكود والفرع والمراجع بس. كود مش حقيقي
       (زي «8») أو فرع مش معروف أو مفيش مراجع = مفيش سطر خالص. */
    var parsed = null;
    try { parsed = (typeof parseCode === "function") ? parseCode(code) : null; } catch (e) { parsed = null; }
    if (!parsed || !parsed.valid) return;
    if (!String(reviewer() || "").trim()) return;
    var sig = code + "|" + reason;
    if (sig === lastSig) return;
    lastSig = sig;
    var inf = infoOf(code);
    if (!String(inf.branch || "").trim()) inf.branch = String(parsed.branchName || "");
    if (!String(inf.branch || "").trim()) return;
    var list = load();
    var d = digitsOf(code);
    var existing = null;
    for (var i = 0; i < list.length; i++) { if (digitsOf(list[i].code) === d) { existing = list[i]; break; } }
    if (existing) {
      /* نفس الكود تاني: السطر بيتحدّث مكانه، مش بيتكرر */
      existing.status = lastAction || existing.status;
      existing.note = String(reason || "") || existing.note;
      existing.at = nowText();
      if (!String(existing.name || "").trim()) existing.name = inf.name;
      if (!String(existing.payer || "").trim()) existing.payer = inf.payer;
      if (!String(existing.contract || "").trim()) existing.contract = inf.contract;
      if (!String(existing.amount || "").trim()) { existing.amount = inf.amount; existing.type = inf.type; }
      if (!String(existing.branch || "").trim()) existing.branch = inf.branch;
      if (!String(existing.by || "").trim()) existing.by = reviewer();
    } else {
      list.push({
        id: "att-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        code: code, name: inf.name, payer: inf.payer, contract: inf.contract,
        amount: inf.amount, type: inf.type, branch: inf.branch,
        at: nowText(), by: reviewer(), status: lastAction, note: String(reason || "")
      });
    }
    save(list);
    paint();
  }

  function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function statusOf() {
    /* v149 — السطر ده معناه إن الكتابة ما تمتش، فحالته «لم يتسجل» مش «مستلم صحيح» */
    return { text: "لم يتسجل — مرفوض", cls: "b-red" };
  }
  function tbody() { return document.querySelector("#screen-receiving table tbody"); }

  function paint() {
    var tb = tbody();
    if (!tb) return;
    /* v257 — المحاولات المرفوضة بقت مخفية من سجل التحويلات المستلمة (طلب
       أحمد 31/12). التسجيل في localStorage لسه شغال زي ما هو، فمفيش حاجة
       بتضيع، والسطر مش بيبوّظ السجل. */
    var list = [];
    var have = {};
    tb.querySelectorAll("tr[data-attempt]").forEach(function (tr) { have[tr.getAttribute("data-attempt")] = 1; });
    list.slice(-40).forEach(function (a) {
      if (have[a.id]) return;
      /* v145 — الكود اللي له سطر في السجل مايتكررش هنا */
      if (hasTransferRow(a.code)) return;
      var tr = document.createElement("tr");
      tr.setAttribute("data-attempt", a.id);
      tr.style.background = "#fff7ed";
      var extra = [a.name, a.payer, a.contract, a.amount ? a.amount + " · " + a.type : ""].filter(Boolean).join(" — ");
      /* الخلايا بتتملي حسب عنوان العمود نفسه، مش بالترتيب */
      var heads = [...document.querySelectorAll("#screen-receiving table thead th")].map(function (th) { return String(th.textContent || "").trim(); });
      var st = statusOf(a.status);
      var cells = heads.map(function (h) {
        if (/^الكود/.test(h)) return '<td><strong>' + esc(a.code) + "</strong></td>";
        if (/مريض/.test(h)) return "<td>" + esc(a.name || "") + "</td>";
        if (/الشركة|شركه/.test(h)) return "<td>" + esc(a.payer || "") + "</td>";
        if (/^الفرع/.test(h)) return "<td>" + esc(a.branch || "-") + "</td>";
        if (/سنة|شهر|السنة/.test(h)) return "<td>" + esc(periodOf(a.code)) + "</td>";
        if (/^الحالة/.test(h)) {
          return '<td><span class="badge ' + st.cls + '">' + esc(st.text) + "</span>" +
            (a.note ? '<div style="font-size:10px;color:var(--muted);margin-top:3px;">' + esc(a.note) + "</div>" : "") + "</td>";
        }
        if (/^المراجع/.test(h)) return "<td>" + esc(a.by || "") + "</td>";
        if (/تاريخ|وقت/.test(h)) return "<td>" + esc(a.at) + "</td>";
        if (/إجراء|ملاحظ/.test(h)) {
          return '<td><button type="button" class="btn-light" style="padding:4px 8px;font-size:11px;" disabled title="متاح لسجل التحويل المستلم">تعديل</button> ' +
            '<button type="button" class="btn-warning" style="padding:4px 8px;font-size:11px;" disabled title="متاح لسجل التحويل المستلم">أرشفة</button></td>';
        }
        return "<td></td>";
      });
      tr.innerHTML = cells.length ? cells.join("") : '<td><strong>' + esc(a.code) + "</strong></td>";
      tb.appendChild(tr);
    });
  }

  /* مصدر السبب الحقيقي: بانر مشكلة الكتابة + الملاحظة تحت خانة الباركود */
  function hookWriteIssue() {
    if (typeof window.showWriteIssue !== "function" || window.showWriteIssue.__att) return;
    var orig = window.showWriteIssue;
    var wrapped = function (screen, msg) {
      try { if (msg && String(msg).trim()) add(currentCode(), String(msg).trim()); } catch (e) {}
      return orig.apply(this, arguments);
    };
    wrapped.__att = true;
    window.showWriteIssue = wrapped;
  }
  function watchNote() {
    var issue = document.getElementById("barcodeInputIssue");
    var input = document.getElementById("barcodeInput");
    if (!issue || !input) return;
    var last = "";
    setInterval(function () {
      var txt = issue.hidden ? "" : String(issue.textContent || "").trim();
      if (txt && txt !== last) { last = txt; add(input.value, txt); }
      if (!txt) last = "";
    }, 350);
  }

  var n = 0;
  var iv = setInterval(function () {
    hookWriteIssue(); watchNote(); paint();
    if (++n > 60) clearInterval(iv);
  }, 500);
  setInterval(paint, 1200);
})();
;
