/* ===== v216 — عدّاد «مستلم النهاردة» وتنبيه فرع تاني =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 4205–4529 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-today-counter.js', 'cashreview');

    /* ============================================================
       v185 — عدّاد «مستلم النهاردة» + تنبيه إن آخر كود من فرع تاني
       العدّاد التلاتة (متوقع/مستلم/ناقص) بيفضلوا على تقرير الفرع الواقف
       عليه، وده مقصود: كود فرع تاني مش جزء من ناقص الفرع ده.
       اللي اتضاف: عدّاد استلامات النهاردة لكل الفروع (بيتحرك مع أي استلام)،
       وسطر بيقول إن آخر كود استلمته من فرع تاني، مع زرار ينقلك عليه.
       ============================================================ */

    /* استلامات النهاردة (يوم القاهرة) للمستخدم الحالي، مهما كان الفرع */
    function cashTodayReceipts() {
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const day = cashTodayKey();
      return (state.transfers || []).filter(function (t) {
        if (!t || t.archived) return false;
        if (!t.createdAt) return false;
        if (toCairoDateStr(t.createdAt) !== day) return false;
        if (me.id && String(t.receivedBy || "") !== String(me.id)) return false;
        return true;
      });
    }

    function cashLastReceiptToday() {
      const list = cashTodayReceipts();
      let best = null;
      list.forEach(function (t) {
        if (!best || String(t.createdAt || "") > String(best.createdAt || "")) best = t;
      });
      return best;
    }

    window.cashAjelJumpToCodeBranch = function (code) {
      const target = String(code || "");
      if (!target) return;
      /* v185 — الزرار ده نظرة على فرع الكود، مش سيب للفرع الحالي،
         فمش بنطلع تحذير «أكواد آجل لسه ما استلمتش» على التنقل ده. */
      cashState.ajelJump = true;
      try {
        cashSetAjelBranch(target);
      } finally {
        cashState.ajelJump = false;
      }
    };

    /* v145 — آخر فرع اختاره بيده بيتحفظ على الجهاز، فشاشة الاستلام تفتح عليه
       في المرة الجاية بدل ما يعيد اختياره مع كل كود. */
    const RECEIPT_BRANCH_KEY = "alfa_receipt_branch";
    function cashRememberBranch(code) {
      try {
        const v = String(code || "");
        if (v) localStorage.setItem(RECEIPT_BRANCH_KEY, v);
        else localStorage.removeItem(RECEIPT_BRANCH_KEY);
      } catch (e) { /* التخزين مقفول: الاختيار بيفضل للجلسة الحالية بس */ }
    }
    /* مفيش فرع بيتخترع: بنرجّع الفرع المحفوظ بس لو فيه تقرير فعلي للفرع ده */
    function cashApplyRememberedBranch() {
      try {
        const saved = String(localStorage.getItem(RECEIPT_BRANCH_KEY) || "");
        if (!saved) return false;
        if (String(cashState.ajelBranch || "") === saved) return false;
        if (!cashReportForBranch(saved)) return false;
        cashState.ajelBranch = saved;
        return true;
      } catch (e) { return false; }
    }

    function cashSetAjelBranch(code) {
      const next = String(code || "");
      const prev = String(cashState.ajelBranch || "");
      if (prev && prev !== next && !cashState.ajelJump) {
        const pending = cashAjelPending(prev);
        cashState.ajelWarning = pending.length ? { branch: prev, rows: pending } : null;
      }
      cashState.ajelBranch = next;
      cashRememberBranch(next);
      cashState.ajelModal = { open: false, showAll: false };
      renderCashScreen();
    }

    /* ---------------- النافذة ---------------- */

    function cashAjelModalBranch() {
      const m = cashState.ajelModal || {};
      return String(m.branch || cashState.ajelBranch || "");
    }

    function cashAjelModalRows() {
      const stats = cashAjelStats(cashAjelModalBranch());
      return cashState.ajelModal && cashState.ajelModal.showAll ? stats.rows : stats.missing;
    }

    /* ===== v248 — تحديد في قايمة الآجل =====
       مش كل الأكواد الناقصة لازم تتضاف كـ«آجل بدون تحويل». القايمة بقى فيها
       علامة اختيار لكل كود، وكلهم متحددين افتراضيًا، والزرار بياخد المحدد بس. */
    let ajelPick = null;        /* Set بأكواد المحدد، أو null = كل الظاهر */
    let ajelPickKey = "";

    function ajelModalKey() {
      const m = cashState.ajelModal || {};
      return String(m.branch || "") + "|" + (m.showAll ? "all" : "miss");
    }
    /* الصفوف اللي لسه ينفع تتحوّل لأخطاء: مش مستلمة وملهاش قرار */
    function ajelPickableRows() {
      const index = cashReceiptIndex();
      return cashAjelModalRows().filter(function (r) {
        return !index.get(r.code) && !cashAjelDecision(r.code);
      });
    }
    function ajelPickedRows() {
      const rows = ajelPickableRows();
      if (!ajelPick) return rows;
      return rows.filter(function (r) { return ajelPick.has(String(r.code)); });
    }
    function ajelPickPaint() {
      const body = document.getElementById("ajelModalBody");
      const modal = document.getElementById("ajelModal");
      if (!body || !modal) return;
      const boxes = body.querySelectorAll('[data-ajelpick="row"]');
      let on = 0;
      Array.prototype.forEach.call(boxes, function (b) { if (b.checked) on++; });
      const all = body.querySelector('[data-ajelpick="all"]');
      if (all) {
        all.checked = boxes.length > 0 && on === boxes.length;
        all.indeterminate = on > 0 && on < boxes.length;
      }
      const btn = modal.querySelector(".ajel-modal-actions .btn-danger");
      if (btn) {
        const base = "أضِفها في الأخطاء — آجل بدون تحويل";
        btn.textContent = on ? (base + " (" + on + ")") : (base + " — مفيش محدد");
      }
    }
    function ajelPickSync() {
      const body = document.getElementById("ajelModalBody");
      if (!body) return;
      const boxes = body.querySelectorAll('[data-ajelpick="row"]');
      if (!boxes.length) { ajelPick = null; ajelPickPaint(); return; }
      const set = new Set();
      Array.prototype.forEach.call(boxes, function (b) { if (b.checked) set.add(String(b.value)); });
      ajelPick = set;
      ajelPickPaint();
    }
    function ajelPickBind() {
      const body = document.getElementById("ajelModalBody");
      if (!body || body.dataset.ajelPickBound === "1") return;
      body.dataset.ajelPickBound = "1";
      body.addEventListener("change", function (e) {
        const t = e.target;
        if (!t || !t.getAttribute) return;
        const kind = t.getAttribute("data-ajelpick");
        if (kind === "all") {
          const boxes = body.querySelectorAll('[data-ajelpick="row"]');
          Array.prototype.forEach.call(boxes, function (b) { b.checked = Boolean(t.checked); });
        } else if (kind !== "row") {
          return;
        }
        ajelPickSync();
      });
    }

    window.cashAjelOpenModal = guard(function (showAll) {
      cashState.ajelModal = { open: true, showAll: Boolean(showAll), branch: String(cashState.ajelBranch || "") };
      renderAjelPanel();
    });
    /* v161 — «شوف الباقي» في بانر الانتقال بيفتح قايمة الفرع اللي سابه، مش الفرع الجديد */
    window.cashAjelWarnShowAll = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      cashState.ajelModal = { open: true, showAll: false, branch: String(warn.branch || "") };
      renderAjelPanel();
    };

    /* v252 — «اتصرف N» بيفتح قايمة الأكواد اللي اتصرف فيها (اتضافت أخطاء أو اتلغت) */
    function ajelHandledRows() {
      const branchCode = String(cashState.ajelBranch || "");
      if (!branchCode || typeof cashAjelStats !== "function") return [];
      const st = cashAjelStats(branchCode);
      const index = (typeof cashReceiptIndex === "function") ? cashReceiptIndex() : null;
      return (st.rows || []).filter(function (r) {
        return !(index && index.get(r.code)) && Boolean(cashAjelDecision(r.code));
      }).map(function (r) {
        const d = cashAjelDecision(r.code);
        let pushed = false;
        try {
          pushed = (typeof cashRowPushed === "function") && cashRowPushed({ digits: cashDigits(r.code), ajel: true });
        } catch (e) {}
        return {
          code: r.code,
          name: r.name || "",
          label: d === "error"
            ? (pushed ? "اتضاف في الأخطاء" : "مستني الإضافة")
            : (d === "dismissed" ? "اتلغى" : "اتصرف")
        };
      });
    }

    window.cashAjelShowHandled = guard(function () {
      const rows = ajelHandledRows();
      let modal = document.getElementById("ajelHandledModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "ajelHandledModal";
        modal.className = "modal-backdrop";
        modal.innerHTML = '<div class="modal-box" style="max-width:560px;">' +
          '<div id="ajelHandledBody"></div>' +
          '<div style="margin-top:12px;text-align:left;">' +
          '<button type="button" class="btn-primary" data-onclick="cashAjelCloseHandled()">موافق</button></div></div>';
        document.body.appendChild(modal);
      }
      const body = modal.querySelector("#ajelHandledBody");
      body.innerHTML = rows.length
        ? '<h3 style="margin:0 0 10px;">أكواد اتصرف فيها (' + rows.length + ')</h3>' +
          '<table style="width:100%;font-size:12px;"><thead><tr><th>الكود</th><th>الاسم</th><th>التصرف</th></tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr><td>' + escapeHtml(String(r.code)) + '</td><td>' + escapeHtml(r.name) + '</td><td>' + escapeHtml(r.label) + '</td></tr>';
          }).join("") + '</tbody></table>'
        : '<p style="margin:0;">مفيش أكواد اتصرف فيها على الفرع ده.</p>';
      modal.classList.add("open");
      const btn = modal.querySelector("button");
      if (btn) { try { btn.focus(); } catch (e) {} }
    });

    window.cashAjelCloseHandled = guard(function () {
      const modal = document.getElementById("ajelHandledModal");
      if (modal) modal.classList.remove("open");
    });

    document.addEventListener("keydown", function (e) {
      const modal = document.getElementById("ajelHandledModal");
      if (modal && modal.classList.contains("open") && (e.key === "Escape" || e.key === "Enter")) {
        e.preventDefault();
        window.cashAjelCloseHandled();
      }
    });

    window.cashAjelCloseModal = guard(function () {
      cashState.ajelModal = { open: false, showAll: false, branch: "" };
      renderAjelPanel();
    });

    window.cashAjelToggleAll = guard(function () {
      const m = cashState.ajelModal || {};
      cashState.ajelModal = { open: true, showAll: !m.showAll };
      renderAjelPanel();
    });

    /* v264 — «أضفها في الأخطاء» بيضيف فعلًا لشيت أخطاء الفروع، مش بيسجل نية.
       الإضافة بتم عن طريق نفس مسار «أضف إلى أخطاء الفروع» (معاملة واحدة،
       منع التكرار، وقراءة تأكيد) بس من غير ما تفضّي شاشة مراجعة النقدي. */
    function pushAjelNow(codes) {
      try {
        const list = (codes || []).filter(Boolean);
        if (!list.length) return;
        const p = window.cashPushToErrors(list, { keepScreen: true });
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch (e) {}
    }

    window.cashAjelAddToErrors = guard(function () {
      /* v248 — المحدد بس، مش القايمة كلها */
      const rows = ajelPickedRows();
      if (!rows.length) {
        showToast("مفيش أكواد محددة — علّم على اللي عايز تضيفه");
        return;
      }
      const codes = rows.map(function (row) { return row.code; });
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      ajelPick = null;
      ajelPickKey = "";
      renderCashScreen();
      showToast("بيتضاف " + rows.length + " كود آجل لشيت أخطاء الفروع…");
      pushAjelNow(codes);
    });

    window.cashAjelDismiss = guard(function () {
      /* v248 — «إلغاء» بياخد المحدد بس، زي زرار الإضافة */
      const rows = ajelPickedRows();
      if (!rows.length) {
        showToast("مفيش أكواد محددة — علّم على اللي عايز تلغيه");
        return;
      }
      rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      ajelPick = null;
      ajelPickKey = "";
      renderCashScreen();
      showToast("اتلغى " + rows.length + " كود آجل من المتابعة");
    });

    /* نفس القرارين بس لأكواد رسالة الانتقال (فرع تاني) */
    window.cashAjelWarnAdd = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      const codes = warn.rows.map(function (row) { return row.code; });
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "error"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("بيتضاف " + codes.length + " كود آجل لشيت أخطاء الفروع…");
      pushAjelNow(codes);
    };

    window.cashAjelWarnDismiss = function () {
      const warn = cashState.ajelWarning;
      if (!warn) return;
      warn.rows.forEach(function (row) { cashState.ajelDecisions[row.code] = "dismissed"; });
      cashState.ajelWarning = null;
      renderCashScreen();
      showToast("اتلغى " + warn.rows.length + " كود آجل من المتابعة");
    };

    window.cashAjelUndo = function (code) {
      const d = cashDigits(code);
      if (cashState.ajelDecisions) delete cashState.ajelDecisions[d];
      renderAjelPanel();
      cashRenderPlan();
    };

    window.cashOpenReceivingForBranch = function (code) {
      cashState.ajelBranch = String(code || "");
      cashState.ajelWarning = null;
      cashState.ajelModal = { open: false, showAll: false };
      activeScreen = "receiving";
      renderAll();
    };

    function cashBranchNameOf(code) {
      const b = (BRANCHES || []).find(function (x) { return String(x.code) === String(code); });
      return b ? (formatBranch3(b.code) + " - " + b.name) : String(code || "");
    }

    /* ---------------- الرسم ---------------- */

    function renderAjelPanel() {
      const card = document.getElementById("cashAjelCard");
      const sel = document.getElementById("ajelBranchSel");
      const counts = document.getElementById("ajelCounts");
      const missBtn = document.getElementById("ajelMissingBtn");
      const hint = document.getElementById("ajelHint");
      const body = document.getElementById("ajelBody");
      if (!card || !sel || !counts || !body) return;

      if (cashState.ajelBranch === undefined) cashState.ajelBranch = "";
      if (!Array.isArray(cashState.reports)) cashState.reports = [];
      if (!cashState.ajelDecisions) cashState.ajelDecisions = {};
      if (!cashState.ajelModal) cashState.ajelModal = { open: false, showAll: false };

      /* v244 — القايمة بتعرض فروع التقارير المرفوعة بس، مش كل فروع الشركة.
         التقرير الواحد ممكن يكون فيه أكتر من فرع، فبناخد الفروع من الأكواد
         نفسها (زي ما عدّاد الآجل بيفلتر) مش من «فرع التقرير» لوحده. */
      const reportBranchCodes = [];
      (cashState.reports || []).forEach(function (r) {
        const rp = r && r.report;
        if (!rp) return;
        const fallback = (function () {
          try { return String(cashReportBranchOf(r).code || ""); } catch (e) { return ""; }
        })();
        const all = [].concat(rp.codes || [], rp.ajelCodes || []);
        all.forEach(function (c) {
          let cb = "";
          try { cb = String(cashCodeBranchCached(c) || ""); } catch (e) { cb = ""; }
          if (!cb) cb = fallback;
          if (cb && reportBranchCodes.indexOf(cb) === -1) reportBranchCodes.push(cb);
        });
      });
      reportBranchCodes.sort(function (a, b) { return Number(a) - Number(b); });
      const options = ['<option value="">— اختَر الفرع —</option>'];
      reportBranchCodes.forEach(function (code) {
        const b = (BRANCHES || []).find(function (x) { return String(x.code) === code; }) || null;
        const label = b ? (formatBranch3(b.code) + " - " + b.name) : (formatBranch3(code) + " - " + code);
        options.push('<option value="' + escapeHtml(code) + '"' + (code === String(cashState.ajelBranch) ? " selected" : "") + ">" +
          escapeHtml(label) + "</option>");
      });
      sel.innerHTML = options.join("");

      const branchCode = String(cashState.ajelBranch || "");
      const stats = branchCode ? cashAjelStats(branchCode) : null;

      /* v185 — استلامات النهاردة لكل الفروع + آخر كود استلمته */
      const todayCount = cashTodayReceipts().length;
      const lastReceipt = cashLastReceiptToday();
      const lastBranch = lastReceipt ? String(lastReceipt.branchCode || "") : "";
      const lastCode = lastReceipt ? String(lastReceipt.barcode || "") : "";
      const otherBranch = Boolean(branchCode && lastBranch && lastBranch !== branchCode);

      /* سطر الأرقام بس — مفيش أي قايمة على الشاشة */
      const todaySpan = '<span class="ajel-today">مستلم النهاردة ' + todayCount + "</span>";
      if (!branchCode) {
        counts.innerHTML = todaySpan;
      } else if (!stats.report) {
        counts.innerHTML = todaySpan;
      } else {
        /* v251 — الأكواد اللي اتصرف فيها (اتضافت في الأخطاء أو اتلغت) كانت
           بتتشال من «ناقص» من غير ما تبان، فالأرقام مكانتش بتجمع:
           متوقع ١٥ = مستلم ٤ + ناقص ٠. بقى ليها عدّاد لوحده. */
        const handled = Math.max(0, stats.rows.length - stats.received.length - stats.missing.length);
        counts.innerHTML = '<span>أجل متوقع ' + stats.rows.length + "</span>" +
          '<span class="ajel-sep">·</span><span>مستلم ' + stats.received.length + "</span>" +
          (handled ? '<span class="ajel-sep">·</span><button type="button" class="btn-light ajel-handled-btn" data-onclick="cashAjelShowHandled()" title="اعرف الأكواد اللي اتصرف فيها">اتصرف ' + handled + "</button>" : "") +
          '<span class="ajel-sep">·</span><span class="' + (stats.missing.length ? "cash-miss" : "") + '">ناقص ' + stats.missing.length + "</span>" +
          '<span class="ajel-sep">·</span>' + todaySpan;
      }

      /* رسالة تحت الأرقام: اختيار فرع، أو مفيش تقرير، أو آخر كود من فرع تاني */
      let hintHtml = "";
      if (!branchCode) hintHtml = "اختَر الفرع اللي بتستلم منه.";
      else if (!stats.report) hintHtml = "مفيش تقرير مرفوع للفرع ده — ارفعه من شاشة «مراجعة النقدي».";
      if (otherBranch) {
        const msg = "آخر كود استلمته " + escapeHtml(lastCode) + " من فرع " + escapeHtml(formatBranch3(lastBranch)) +
          " — مش في تقرير الفرع اللي واقف عليه (" + escapeHtml(formatBranch3(branchCode)) + ").";
        hintHtml = (hintHtml ? hintHtml + " " : "") + msg +
          ' <button type="button" class="btn-light ajel-jump-btn" data-onclick="cashAjelJumpToCodeBranch(\'' + escapeHtml(lastBranch) + '\')">اقف على فرع الكود</button>';
      }
      /* v244 — سطر تشخيص مؤقت تحت الأرقام: بيتشال بعد ما نعرف سبب العدّاد الواقف على صفر */
      try {
        const dg = window.cashReceiptDiag;
        const rp = stats && stats.report && stats.report.report;
        if (dg && rp) {
          const total = ((rp.codes || []).length + (rp.ajelCodes || []).length);
          const dgTxt = "تشخيص: أكواد التقرير " + total + " · اتسأل " + dg.asked + " · لقى " + dg.found +
            (dg.errors ? " · أخطاء " + dg.errors + " (" + escapeHtml(String(dg.lastError || "").slice(0, 60)) + ")" : "") +
            (dg.reason ? " · " + escapeHtml(dg.reason) : "") +
            (dg.sampleAsked ? " · مثال " + escapeHtml(dg.sampleAsked) + " → " + escapeHtml(dg.sampleFound || "مفيش") : "");
          hintHtml = (hintHtml ? hintHtml + "<br>" : "") + '<span style="font-size:11px;opacity:.75">' + dgTxt + "</span>";
        }
      } catch (e) {}
      if (hint) {
        if (hintHtml) hint.innerHTML = hintHtml;
        else hint.textContent = "";
      }

      if (missBtn) {
        const n = stats ? stats.missing.length : 0;
        missBtn.hidden = !(n > 0);
        missBtn.textContent = "الأكواد الناقصة (" + n + ")";
      }

      /* رسالة الانتقال لفرع تاني — زي ما هي، بس أول 8 صفوف ولو فيه أكتر
         بيفتح النافذة بدل ما يمدد الصفحة */
      const warn = cashState.ajelWarning;
      if (warn) {
        const shown = warn.rows.slice(0, 8);
        const rows = shown.map(function (r) {
          return '<tr><td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td></tr>";
        }).join("");
        const more = warn.rows.length > shown.length
          ? '<button type="button" class="btn-light" style="padding:3px 9px;font-size:11px;" data-onclick="cashAjelWarnShowAll()">شوف الباقي (' + warn.rows.length + ")</button>"
          : "";
        body.innerHTML =
          '<div class="cash-warn-box" style="margin-top:10px;">' +
            "<b>" + escapeHtml("فيه " + warn.rows.length + " كود آجل لسه ما اتستلمش في الفرع اللي سيبته: " + cashBranchNameOf(warn.branch)) + "</b>" +
            '<div class="table-wrap" style="margin-top:8px;"><table><thead><tr>' +
              "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" +
            "</tr></thead><tbody>" + rows + "</tbody></table></div>" +
            '<div class="cash-bar" style="margin-bottom:0;">' +
              '<button type="button" class="btn-danger" data-onclick="cashAjelWarnAdd()">أضِفها في الأخطاء — آجل بدون تحويل</button>' +
              '<button type="button" class="btn-light" data-onclick="cashAjelWarnDismiss()">إلغاء</button>' +
              more +
              '<span class="cash-mini">مفيش أي كتابة قبل ما تختار.</span>' +
            "</div>" +
          "</div>";
      } else {
        body.innerHTML = "";
      }

      /* النافذة */
      const modal = document.getElementById("ajelModal");
      const modalBody = document.getElementById("ajelModalBody");
      const modalBranch = document.getElementById("ajelModalBranch");
      const modalNote = document.getElementById("ajelModalNote");
      const showAllBtn = document.getElementById("ajelModalShowAll");
      if (!modal || !modalBody) return;
      const isOpen = Boolean(cashState.ajelModal.open);
      modal.classList.toggle("open", isOpen);
      if (!isOpen) { modalBody.innerHTML = ""; return; }

      const modalBranchCode = cashAjelModalBranch();
      const modalStats = modalBranchCode === branchCode ? stats : cashAjelStats(modalBranchCode);
      if (modalBranch) modalBranch.textContent = cashBranchNameOf(modalBranchCode);
      const showAll = Boolean(cashState.ajelModal.showAll);
      const list = cashAjelModalRows();
      if (showAllBtn) {
        showAllBtn.textContent = showAll
          ? ("الأكواد الناقصة بس (" + (modalStats ? modalStats.missing.length : 0) + ")")
          : ("عرض الكل (" + (modalStats ? modalStats.rows.length : 0) + " متوقع)");
      }
      if (modalNote) {
        modalNote.textContent = (modalBranchCode && modalBranchCode !== branchCode
          ? "القايمة دي للفرع " + cashBranchNameOf(modalBranchCode) + " — " : "") +
          (showAll
            ? "كل أكواد الآجل المتوقعة للفرع من التقرير، وحالتها. الاختيارين تحت بياخدوا الناقص بس."
            : "الأكواد دي في تقرير الفرع ومفيش لها استلام في البرنامج. اختَر تضيفها في الأخطاء «آجل بدون تحويل» أو تلغيها.");
      }
      const index = cashReceiptIndex();
      /* v248 — قايمة الاختيار: مفتاح جديد (فرع/وضع عرض) = كلهم متحددين من الأول */
      const key = ajelModalKey();
      if (key !== ajelPickKey) { ajelPickKey = key; ajelPick = null; }
      const head = '<th style="width:34px;"><input type="checkbox" data-ajelpick="all" checked title="تحديد الكل" aria-label="تحديد كل الأكواد" /></th>' +
        "<th>الكود</th><th>الاسم</th><th>الشركة</th><th>المبلغ</th>" + (showAll ? "<th>الحالة</th>" : "");
      const rowsHtml = list.length
        ? list.map(function (r) {
          const t = index.get(r.code);
          const dec = cashAjelDecision(r.code);
          let state = "";
          if (t) state = '<span class="badge b-green">مستلم</span>';
          else if (dec === "error") state = '<span class="badge b-red">هيتضاف للأخطاء</span>';
          else if (dec === "dismissed") state = '<span class="badge b-gray">متلغى</span>';
          else state = '<span class="cash-miss">ناقص</span>';
          const undo = (!t && dec)
            ? ' <button type="button" class="btn-light" style="padding:2px 7px;font-size:10px;" data-onclick="cashAjelUndo(\'' + escapeHtml(r.code) + '\')">تراجع</button>'
            : "";
          const pickable = !t && !dec;
          const checked = pickable && (!ajelPick || ajelPick.has(String(r.code)));
          const pickCell = pickable
            ? '<td style="text-align:center;"><input type="checkbox" data-ajelpick="row" value="' + escapeHtml(r.code) + '"' + (checked ? " checked" : "") + ' aria-label="تحديد ' + escapeHtml(r.display) + '" /></td>'
            : '<td style="text-align:center;color:var(--muted);">—</td>';
          return "<tr>" + pickCell +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(r.display) + "</td>" +
            "<td>" + escapeHtml(r.name) + "</td>" +
            "<td>" + escapeHtml(r.payer) + "</td>" +
            '<td dir="ltr">' + cashMoney(r.amount) + "</td>" +
            (showAll ? "<td>" + state + undo + "</td>" : "") +
            "</tr>";
        }).join("")
        : '<tr><td colspan="' + (showAll ? 6 : 5) + '" class="cash-empty">مفيش أكواد ناقصة.</td></tr>';
      modalBody.innerHTML = '<div class="table-wrap" style="max-height:44vh;overflow:auto;"><table><thead><tr>' +
        head + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div>";
      ajelPickBind();
      ajelPickPaint();
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.cashApplyRememberedBranch = cashApplyRememberedBranch;
  root.cashBranchNameOf = cashBranchNameOf;
  root.cashSetAjelBranch = cashSetAjelBranch;
  root.renderAjelPanel = renderAjelPanel;

})(window);
