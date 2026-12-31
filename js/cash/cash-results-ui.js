// Rendering of cash matching results and counters, with existing DOM markup.
(function (root) {
  'use strict';
  function create(deps) {
    const cashState = deps.cashState;
    const cashCodesAll = deps.cashCodesAll;
    const cashIsExcluded = deps.cashIsExcluded;
    const cashReviewList = deps.cashReviewList;
    const cashMissingSet = deps.cashMissingSet;
    const cashDecision = deps.cashDecision;
    const cashIssueRows = deps.cashIssueRows;
    const cashRowPushed = deps.cashRowPushed;
    const cashByCode = deps.cashByCode;
    const cashDisplayCode = deps.cashDisplayCode;
    const cashMoney = deps.cashMoney;
    const cashDigits = deps.cashDigits;
    const cashReportBranchOf = deps.cashReportBranchOf;
    const cashSyncPushControls = deps.cashSyncPushControls;
    const cashPaintDoneBanner = deps.cashPaintDoneBanner;
    const cashBindRowRejectInput = deps.cashBindRowRejectInput;
    const cashIsSelected = deps.cashIsSelected;
    const escapeHtml = deps.escapeHtml;
    const cashReviewCurrent = deps.cashReviewCurrent;
    const cashLoadPreview = deps.cashLoadPreview;
    function cashRenderResults() {
      const counters = document.getElementById("cashCounters");
      const note = document.getElementById("cashResultNote");
      const invalidNote = document.getElementById("cashInvalidNote");
      const ajelNote = document.getElementById("cashAjelNote");
      const body = document.getElementById("cashIssuesBody");
      const presentBody = document.getElementById("cashPresentBody");
      const presentPill = document.getElementById("cashPresentPill");
      if (!body || !presentBody) return;
      const r = cashState.report;
      const m = cashState.match;

      if (!r) {
        if (counters) counters.innerHTML = "";
        if (note) note.textContent = "";
        if (invalidNote) invalidNote.textContent = "";
        if (ajelNote) ajelNote.textContent = "";
        body.innerHTML = '<tr><td colspan="6" class="cash-empty">لسه مفيش تقرير.</td></tr>';
        presentBody.innerHTML = '<tr><td colspan="6" class="cash-empty">لسه مفيش مطابقة.</td></tr>';
        if (presentPill) presentPill.textContent = "0";
        /* v239 — مفيش تقرير: لوحة المراجعة واحدة واحدة بتتفضى وتختفي */
        const panel = document.getElementById("cashPreviewPanel");
        if (panel) panel.style.display = "none";
        const pvBody = document.getElementById("cashPreviewBody");
        if (pvBody) pvBody.innerHTML = '<span class="cash-mini">لسه مفيش مطابقة.</span>';
        const pvCode = document.getElementById("cashPreviewCode");
        if (pvCode) pvCode.textContent = "—";
        const pvProg = document.getElementById("cashOneProgress");
        if (pvProg) pvProg.textContent = "0 من 0";
        cashSyncPushControls();
        cashPaintDoneBanner();
        return;
      }

      /* v239 — لوحة المراجعة واحدة واحدة بتظهر بس لما يبقى فيه أكواد ليها مستند */
      const panelShow = document.getElementById("cashPreviewPanel");
      if (panelShow) panelShow.style.display = cashReviewList().length ? "" : "none";

      const excludedCount = cashCodesAll().filter(function (c) { return cashIsExcluded(c); }).length;
      const present = cashReviewList().length;
      const missing = m ? Object.keys(cashMissingSet()).length : 0;
      const rejected = cashReviewList().filter(function (it) {
        const dec = cashDecision(it.code);
        return dec && dec.state === "rejected";
      }).length;
      const okCount = cashReviewList().filter(function (it) {
        const dec = cashDecision(it.code);
        return dec && dec.state === "ok";
      }).length;

      if (counters) {
        counters.innerHTML =
          '<span>موجود: ' + present + "</span>" +
          '<span class="cash-miss">ناقص: ' + missing + "</span>" +
          '<span class="cash-bad">مرفوض: ' + rejected + "</span>" +
          '<span class="cash-ok">صحيح نقدي: ' + okCount + "</span>" +
          (excludedCount ? '<span class="cash-mini">مستثنى: ' + excludedCount + "</span>" : "");
      }
      /* v169 — مفيش سطر شرح تحت العدّادات */
      if (note) note.textContent = "";
      if (invalidNote) {
        const invalid = Number((r.stats || {}).invalidCodeRows || 0);
        invalidNote.textContent = invalid ? ("مش كود صحيح: " + invalid + " صف في التقرير (اتشال من المطابقة)") : "";
        invalidNote.className = invalid ? "cash-note cash-miss" : "cash-note";
      }
      if (ajelNote) {
        const ajel = (r.ajelCodes || []).length;
        ajelNote.innerHTML = ajel
          ? ("آجل: " + ajel + " كود بإجمالي " + cashMoney((r.totals || {}).payer) +
             " — الآجل ملوش مراجعة مستندات هنا، مكانه شاشة استلام التحويلات. " +
             '<button type="button" class="btn-light" style="padding:3px 9px;font-size:11px;" data-onclick="cashOpenReceivingForBranch(\'' +
             escapeHtml(cashReportBranchOf({ report: r }).code) + '\')">افتح شاشة الاستلام على الفرع ده</button>')
          : "";
        ajelNote.className = "cash-note";
      }

      const rows = cashIssueRows();
      body.innerHTML = rows.length
        ? rows.map(function (row) {
          const pushed = cashRowPushed(row);
          const picked = !pushed && cashIsSelected(row.digits);
          const failed = cashState.pushFailed[row.digits];
          /* v133 — خانة الملاحظات فاضية للنواقص، والمرفوض فيها سبب الرفض */
          let noteCell = row.missing
            ? '<td><button type="button" class="btn-light" style="padding:3px 8px;font-size:11px;" data-onclick="cashShowDiagnostics(\'' + escapeHtml(row.digits) + '\')">ليه؟</button></td>'
            : "<td>" + escapeHtml(row.note) + "</td>";
          if (pushed) {
            noteCell = noteCell.replace("</td>",
              ' <span class="badge b-green">اتضاف للأخطاء</span></td>');
          } else if (failed) {
            noteCell = noteCell.replace("</td>",
              ' <span class="badge b-red" title="' + escapeHtml(failed) + '">متحفظش</span></td>');
          }
          return '<tr class="' + (pushed ? "cash-pushed" : "") + '">' +
            '<td class="cash-tick">' + (pushed ? "" :
              '<input type="checkbox" data-cash-pick="' + escapeHtml(row.digits) + '"' +
              (picked ? " checked" : "") + ' aria-label="تحديد ' + escapeHtml(row.code) + '" />') + "</td>" +
            "<td><b>" + escapeHtml(row.branch) + "</b></td>" +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(row.code) + "</td>" +
            "<td>" + escapeHtml(row.name) + "</td>" +
            "<td>" + escapeHtml(row.payer) + "</td>" +
            noteCell +
            "</tr>";
        }).join("")
        : '<tr><td colspan="6" class="cash-empty">مفيش نواقص ولا مرفوض.</td></tr>';

      cashSyncPushControls();

      const list = cashReviewList();
      if (presentPill) presentPill.textContent = String(list.length);
      presentBody.innerHTML = list.length
        ? list.map(function (item, idx) {
          const info = cashByCode(item.code) || {};
          const dec = cashDecision(item.code);
          const badge = !dec
            ? '<span class="badge b-gray">لسه</span>'
            : (dec.state === "ok"
              ? '<span class="badge b-green">مستند صحيح نقدي</span>'
              : '<span class="badge b-red">مرفوض</span>');
          const files = item.files || [];
          const first = files[0] ? files[0].name : "";
          const selDigits = cashDigits(item.code);
          const isSel = cashPreviewIsSelected(selDigits);
          return '<tr class="cash-sel-row' + (isSel ? " is-sel" : "") + '" data-cash-sel="' + escapeHtml(selDigits) + '">' +
            '<td dir="ltr" style="text-align:center;">' + escapeHtml(cashDisplayCode(item.code)) + "</td>" +
            "<td>" + escapeHtml(info.name || "") + "</td>" +
            "<td>" + escapeHtml(info.payer || "") + "</td>" +
            "<td>" + badge + (dec && dec.state === "rejected" && dec.reason ? '<div class="cash-mini">' + escapeHtml(dec.reason) + "</div>" : "") + "</td>" +
            /* v109 — القرار بقى من هنا: قبول أو رفض بسبب، من غير ما نروح لكارت المراجعة */
            '<td class="cash-row-act">' +
              '<button type="button" class="btn-accent cash-mini-btn" data-onclick="cashRowApprove(\'' + escapeHtml(String(item.code).replace(/'/g, "\\'")) + '\')">قبول</button>' +
              '<button type="button" class="btn-danger cash-mini-btn" data-onclick="cashRowRejectOpen(\'' + escapeHtml(String(item.code).replace(/'/g, "\\'")) + '\')">رفض</button>' +
            "</td>" +
            "</tr>" + cashRowRejectRow(item);
        }).join("")
        : '<tr><td colspan="5" class="cash-empty">مفيش أكواد ليها مستند لسه.</td></tr>';

      cashBindRowRejectInput();
      /* v118 — لوحة المعاينة بتترسم مع الجدول، والكود المختار هو اللي بيتعرض */
      cashPreviewPaint();
      cashPaintDoneBanner();
    }

    /* ---------------- ٤) المراجعة ---------------- */

    window.cashOpenReview = function (idx) {
      cashState.reviewIdx = Number(idx) || 0;
      renderCashScreen();
      const card = document.getElementById("cashReviewCard");
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    window.cashPrev = function () {
      const list = cashReviewList();
      if (!list.length) return;
      cashState.reviewIdx = (cashState.reviewIdx - 1 + list.length) % list.length;
      renderCashScreen();
    };

    window.cashNext = function () {
      const list = cashReviewList();
      if (!list.length) return;
      cashState.reviewIdx = (cashState.reviewIdx + 1) % list.length;
      renderCashScreen();
    };

    window.cashApprove = function () {
      const item = cashReviewCurrent();
      if (!item) return;
      cashDecide(item.code, "ok", "");
    };

    window.cashReject = function () {
      const item = cashReviewCurrent();
      if (!item) return;
      const input = document.getElementById("cashRejectReason");
      cashDecide(item.code, "rejected", input ? input.value : "");
    };

    window.cashPickFile = function (name) {
      const item = cashReviewCurrent();
      if (!item) return;
      const file = (item.files || []).find(function (f) { return f.name === name; });
      if (file) cashLoadPreview(file, true);
    };
    return Object.freeze({ renderResults: cashRenderResults });
  }
  root.AlfaCashResultsUI = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
