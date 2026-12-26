/* ===== v216 — التقارير: البحث والعرض الفاضي =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1484–1625 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل reports. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('report-search.js', 'reports');

    /* ============================================================
       v43 — التقارير: بحث، «اعرض المؤرشف»، ونص بيشرح ليه التقرير فاضي.
       كل تقرير بيمشي بنفس الترتيب: النطاق (صاحب السجل) ← المؤرشف ← الفترة ← البحث،
       وكل مرحلة بتتعد، عشان رسالة الفراغ تقول الأرقام الحقيقية.
       ============================================================ */
    function reportSearchText() {
      return String(document.getElementById("reportSearchInput")?.value || "").trim();
    }

    function reportShowArchived() {
      return Boolean(document.getElementById("reportShowArchived")?.checked);
    }

    const REPORT_STATUS_OPTIONS = {
      r_barcode: ["delivered_to_sorting", "accepted_exception", "pending_error", "pending_relations", "dispatched_to_branch", "cancelled"],
      r_errors: ["open", "resolved"],
      r_relations: ["pending", "received"],
      r_exceptions: []
    };

    function reportStatusKey(reportKey, r) {
      if (reportKey === "r_barcode") return r.status;
      if (reportKey === "r_errors") return r.resolved ? "resolved" : "open";
      if (reportKey === "r_relations") return r.status === "received_for_sorting" ? "received" : "pending";
      return "";
    }

    function reportStatusLabel(reportKey, key) {
      if (reportKey === "r_barcode") return (STATUS_LABELS[key] || { text: key }).text;
      if (reportKey === "r_errors") return key === "resolved" ? "تم الحل" : "معلق";
      if (reportKey === "r_relations") return key === "received" ? "تم الاستلام / الفرز" : "معلق علاقات";
      return key;
    }

    let reportStatusTab = null;
    function syncReportStatusOptions() {
      const sel = document.getElementById("reportStatusFilter");
      const field = document.getElementById("reportStatusField");
      if (!sel) return;
      const keys = REPORT_STATUS_OPTIONS[activeReportTab] || [];
      if (field) field.style.display = keys.length ? "" : "none";
      if (reportStatusTab !== activeReportTab) {
        reportStatusTab = activeReportTab;
        sel.innerHTML = '<option value="">كل الحالات</option>' +
          keys.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(reportStatusLabel(activeReportTab, k))}</option>`).join("");
        sel.value = "";
      }
    }

    /* v221 — فلتر الفرع لتقرير الأخطاء بس. باقي التقارير بتخفي الخانة وتتجاهل قيمتها. */
    let reportBranchTab = null;
    function reportBranchValue() {
      if (activeReportTab !== "r_errors") return "";
      const el = document.getElementById("reportBranchFilter");
      return el ? String(el.value || "") : "";
    }
    function syncReportBranchOptions() {
      const field = document.getElementById("reportBranchField");
      const sel = document.getElementById("reportBranchFilter");
      if (!field || !sel) return;
      const show = activeReportTab === "r_errors";
      field.style.display = show ? "" : "none";
      if (!show) return;
      if (reportBranchTab !== activeReportTab) {
        reportBranchTab = activeReportTab;
        const list = (typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) ? BRANCHES : [];
        const opts = list
          .filter(function (b) { return b && b.code != null && b.name; })
          .map(function (b) { return `<option value="${escapeHtml(String(b.code))}">${escapeHtml(String(b.name))} (${escapeHtml(String(b.code))})</option>`; })
          .join("");
        sel.innerHTML = '<option value="">كل الفروع</option>' + opts;
        sel.value = "";
      }
    }
    function reportStatusFilterValue(reportKey) {
      if (reportKey !== activeReportTab) return "";
      return String(document.getElementById("reportStatusFilter")?.value || "");
    }


    /* v218 — الأربع تقارير بتقرا من القاعدة. لو الوحدة لسه ما جابتش نتيجة
       (أول رسم أو الاستعلام فشل)، بنرجع للشريحة المحمّلة عشان الشاشة تفضل شغالة. */
    function dbSource(key) {
      if (!window.AlfaReportDb || !window.AlfaReportDb.isDbReport(key)) return null;
      const all = window.AlfaReportDb.allRowsFor(key);
      if (all) return all;                     /* v218.1 — وقت التصدير: كل الصفوف المطابقة */
      const meta = window.AlfaReportDb.metaFor(key);
      if (!meta) { try { window.AlfaReportDb.ensure(key); } catch (e) {} return null; }
      return meta.error ? [] : meta.rows;
    }

    function reportSpec(reportKey) {
      if (reportKey === "r_workvolume") {
        return {
          source: workVolumeReportRows(),
          haystack: (r) => [r.branchName, r.branchCode, r.day, r.reportMonth, r.uploadDay]
        };
      }
      if (reportKey === "r_barcode") {
        return {
          source: dbSource("r_barcode") || scopeRows(state.transfers, "receivedBy"),
          haystack: (t) => [t.barcode, t.branchName, t.patientName, t.receivedByName, (STATUS_LABELS[t.status] || {}).text, t.status]
        };
      }
      if (reportKey === "r_errors") {
        return {
          source: dbSource("r_errors") || scopeRows(state.errors, "createdBy"),
          haystack: (e) => [e.accN, e.branch, e.patientName, e.contract, e.mistake, e.notes, e.createdByName]
        };
      }
      if (reportKey === "r_relations") {
        return {
          source: dbSource("r_relations") || scopeRelations(state.relationsCases),
          haystack: (r) => [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
        };
      }
      return {
        source: dbSource("r_exceptions") || scopeRows(state.exceptions, "approvedBy"),
        haystack: (x) => [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
      };
    }

    const NO_REPORT_CODE_MONTH = window.AlfaReportCodeMonth.MISSING;
    const reportRowCodeMonth = window.AlfaReportCodeMonth.rowCodeMonth;
    const reportCodeMonthLabel = window.AlfaReportCodeMonth.label;

    function reportCodeMonthValue() {
      return document.getElementById("reportCodeMonth")?.value || "";
    }

    function updateReportCodeMonths() {
      const select = document.getElementById("reportCodeMonth");
      if (!select) return;
      const selected = select.value;
      const eligible = reportSpec(activeReportTab).source.filter(row => reportShowArchived() || !row.archived);
      const available = new Set(eligible.map(reportRowCodeMonth));
      const known = [...available].filter(k => k !== NO_REPORT_CODE_MONTH).sort().reverse();
      if (available.has(NO_REPORT_CODE_MONTH)) known.push(NO_REPORT_CODE_MONTH);
      // Preserve an explicit selection across tabs or archive toggles. It can be cleared, but cannot be picked anew where it has no rows.
      if (selected && !available.has(selected)) known.unshift(selected);
      select.replaceChildren(new Option("كل شهور الكود", ""), ...known.map(k => {
        const option = new Option(reportCodeMonthLabel(k) + (!available.has(k) ? " (مفيش سجلات في التبويب ده)" : ""), k);
        option.disabled = !available.has(k);
        return option;
      }));
      select.value = selected;
    }

    function reportDateAndCodeMonthText() {
      const key = reportCodeMonthValue();
      return getPeriodLabelText() + (key ? " | شهر الكود: " + reportCodeMonthLabel(key) : "");
    }

    function reportStages(reportKey) {
      return window.AlfaReportFilters.filter({
        reportKey: reportKey,
        spec: reportSpec(reportKey),
        showArchived: reportShowArchived(),
        searchText: reportSearchText(),
        codeMonthValue: reportCodeMonthValue(),
        statusValue: reportStatusFilterValue(reportKey),
        withinPeriod: isWithinReportPeriod,
        statusKey: reportStatusKey,
        statusLabel: reportStatusLabel,
        rowCodeMonth: reportRowCodeMonth,
        missingMonth: NO_REPORT_CODE_MONTH,
        ownOnly: myDataScope() !== "all"
      });
    }

    function getFilteredReportData(reportKey) {
      return window.AlfaReportData.prepare(reportKey, reportStages(reportKey), {
        transferDisplayProfile: transferDisplayProfile,
        STATUS_LABELS: STATUS_LABELS,
        formatTimestamp: formatTimestamp,
        workVolumeAggregate: workVolumeAggregate,
        branchFilter: workVolumeState.branchFilter
      });
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.NO_REPORT_CODE_MONTH = NO_REPORT_CODE_MONTH;
  root.getFilteredReportData = getFilteredReportData;
  root.reportCodeMonthLabel = reportCodeMonthLabel;
  root.reportDateAndCodeMonthText = reportDateAndCodeMonthText;
  root.reportRowCodeMonth = reportRowCodeMonth;
  root.reportShowArchived = reportShowArchived;
  root.syncReportStatusOptions = syncReportStatusOptions;
  root.updateReportCodeMonths = updateReportCodeMonths;
  root.syncReportBranchOptions = syncReportBranchOptions;
  root.reportBranchValue = reportBranchValue;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.reportShowArchived = reportShowArchived;
  root.syncReportStatusOptions = syncReportStatusOptions;
  root.NO_REPORT_CODE_MONTH = NO_REPORT_CODE_MONTH;
  root.reportRowCodeMonth = reportRowCodeMonth;
  root.reportCodeMonthLabel = reportCodeMonthLabel;
  root.updateReportCodeMonths = updateReportCodeMonths;
  root.syncReportBranchOptions = syncReportBranchOptions;
  root.reportBranchValue = reportBranchValue;
  root.reportDateAndCodeMonthText = reportDateAndCodeMonthText;
  root.getFilteredReportData = getFilteredReportData;
})(window);
