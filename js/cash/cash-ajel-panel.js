/* ===== v250 — لوحة الآجل في شاشة الاستلام =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 3163–3304 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-ajel-panel.js', 'cashreview');

    /* ============================================================
       v102b — الآجل: بيتراجع في شاشة استلام التحويلات.

       الشكل الجديد (بناءً على ملاحظة أحمد 11:03م): مفيش أي قايمة على
       الشاشة. شريط واحد بس فيه الفرع وسطر أرقام:
         «أجل متوقع 94 · مستلم 94 · ناقص 0»
       والقايمة مش بتظهر غير لما يكون فيه ناقص، وجوه نافذة بتتفتح
       بزرار «الأكواد الناقصة (N)».

       رسالة الانتقال لفرع تاني فضلت زي ما هي: بتظهر بس لما يكون فيه
       أكواد آجل من الفرع القديم لسه ما اتستلمتش.
       مفيش أي كتابة في قاعدة البيانات في النسخة دي.
       ============================================================ */
    const CASH_AJEL_MISTAKE = "آجل بدون تحويل";
    const CASH_AJEL_NOTE = "آجل بدون تحويل";
    /* v156 — الكود النقدي اللي في تقرير الفرع ومفيش له مستند: نوع خطأ واضح،
       مش نوع فاضي (كان بيترفع لشاشة الأخطاء من غير «ايه الخطأ»). */
    const CASH_MISSING_MISTAKE = "نقدي بدون مستند";
    const CASH_REJECTED_FALLBACK_MISTAKE = "مرفوض من المراجعة";

    function cashReports() {
      return Array.isArray(cashState.reports) ? cashState.reports : [];
    }

    function cashReportBranchOf(rep) {
      const r = rep && rep.report;
      if (!r) return { code: "", name: "" };
      const first = (r.rows && r.rows.length) ? r.rows[0] : null;
      let code = (first && first.formatted && String(first.formatted).indexOf("-") !== -1) ? String(first.formatted).split("-")[0] : "";
      /* v161 — لو التقرير مش حاطط الشكل الكامل في أول سطر، الفرع بيتقرا من
         كود السطر نفسه، وبعده من اسم الفرع في جدول الفروع. قبل كده كان
         التقرير مايتطابقش مع أي فرع، فعدّادات الآجل تفضل فاضية. */
      if (!code && first) code = String(cashBranchFromDigits(String(first.accNo || first.code || "")) || "");
      if (!code && r.codes && r.codes.length) code = String(cashBranchFromDigits(String(r.codes[0] || "")) || "");
      if (!code && r.ajelCodes && r.ajelCodes.length) code = String(cashBranchFromDigits(String(r.ajelCodes[0] || "")) || "");
      if (!code && r.branch && typeof BRANCHES !== "undefined" && Array.isArray(BRANCHES)) {
        const hit = BRANCHES.find(function (b) { return String(b.name || "").trim() === String(r.branch || "").trim(); });
        if (hit) code = String(hit.code);
      }
      return { code: code, name: r.branch || "" };
    }

    function cashReportForBranch(branchCode) {
      const want = String(branchCode || "");
      if (!want) return null;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        if (cashReportBranchOf(list[i]).code === want) return list[i];
      }
      const branch = (BRANCHES || []).find(function (b) { return String(b.code) === want; });
      if (branch && window.AlfaCore) {
        const target = window.AlfaCore.normalizeArabic(branch.name);
        for (let i = list.length - 1; i >= 0; i--) {
          const nm = window.AlfaCore.normalizeArabic(cashReportBranchOf(list[i]).name);
          if (nm && (nm === target || nm.indexOf(target) !== -1 || target.indexOf(nm) !== -1)) return list[i];
        }
      }
      /* v250 — ملف Work amount واحد ممكن يكون فيه أكواد فروع كتير (زي ملف ٣٣ فرع)،
         وفرع التقرير بيتقرا من أول سطر بس. فلو الفرع المطلوب مش مطابق، بنعتبر
         التقرير تابع للفرع لو فيه كود واحد منه — عشان عدّاد الآجل ورسالة
         «مفيش تقرير مرفوع» يبقوا صح لكل فروع الملف. */
      const branchOfCode = (typeof cashCodeBranchCached === "function")
        ? function (c) { return String(cashCodeBranchCached(c) || ""); }
        : function (c) { return String((typeof cashBranchFromDigits === "function" ? cashBranchFromDigits(String(c)) : "") || ""); };
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i] && list[i].report;
        if (!r) continue;
        const allCodes = [].concat(r.codes || [], r.ajelCodes || []);
        for (let k = 0; k < allCodes.length; k++) {
          if (branchOfCode(allCodes[k]) === want) return list[i];
        }
      }
      return null;
    }

    function cashAjelRowsOf(rep, branchCode) {
      const r = rep && rep.report;
      if (!r) return [];
      /* v161 — الفرع بيتحدد من اللي بيطلب القايمة (أو فرع التقرير نفسه)،
         مش من الفرع المفتوح على شاشة النقدي. قبل كده نافذة الآجل كانت
         بتتفلتر بفرع تاني، فالعدد والقايمة ما يتغيروش مع اختيار الفرع. */
      const own = (typeof cashReportBranchOf === "function") ? String(cashReportBranchOf(rep).code || "") : "";
      const active = String(branchCode || own || "");
      return (r.ajelCodes || []).filter(function (code) {
        /* v136 — الكود المستثنى مايظهرش في قايمة الآجل ولا في عدّاداته */
        if (cashIsExcluded(code)) return false;
        if (!active) return true;
        const cb = String(cashCodeBranchCached(code) || "");
        return !cb || cb === active;
      }).map(function (code) {
        const info = (r.byCode && r.byCode[code]) || {};
        const row = (r.rows || []).find(function (x) { return x.accNo === code; }) || {};
        return {
          code: code,
          display: code,
          name: info.name || "",
          payer: info.payer || "",
          contract: info.contract || "",
          amount: Number(row.payer || 0)
        };
      });
    }

    function cashAjelInfo(code, branchCode) {
      const list = cashReports();
      /* v161 — تقرير الفرع المطلوب الأول، وبعده أي تقرير فيه الكود */
      const want = String(branchCode || "");
      if (want) {
        const own = cashReportForBranch(want);
        if (own) {
          const rows = cashAjelRowsOf(own, want);
          for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
        }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const rows = cashAjelRowsOf(list[i], want || null);
        for (let j = 0; j < rows.length; j++) if (rows[j].code === code) return rows[j];
      }
      return null;
    }

    /* v161 — فرع كود آجل: من أرقامه، ولو مش معروف من التقرير اللي فيه الكود */
    function cashAjelBranchOf(code) {
      const direct = String(cashCodeBranchCached(code) || "");
      if (direct) return direct;
      const list = cashReports();
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i] && list[i].report;
        if (r && (r.ajelCodes || []).indexOf(code) !== -1) return String(cashReportBranchOf(list[i]).code || "");
      }
      return "";
    }

    function cashAjelDecision(code) {
      return (cashState.ajelDecisions || {})[cashDigits(code)] || "";
    }

    function cashAjelPending(branchCode) {
      const rep = cashReportForBranch(branchCode);
      if (!rep) return [];
      const index = cashReceiptIndex();
      return cashAjelRowsOf(rep, branchCode).filter(function (row) {
        if (index.get(row.code)) return false;
        return !cashAjelDecision(row.code);
      });
    }

    function cashAjelStats(branchCode) {
      const rep = cashReportForBranch(branchCode);
      const rows = rep ? cashAjelRowsOf(rep, branchCode) : [];
      const index = cashReceiptIndex();
      const received = rows.filter(function (r) { return Boolean(index.get(r.code)); });
      const missing = rows.filter(function (r) {
        return !index.get(r.code) && !cashAjelDecision(r.code);
      });
      return { report: rep, rows: rows, received: received, missing: missing };
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.CASH_AJEL_MISTAKE = CASH_AJEL_MISTAKE;
  root.CASH_AJEL_NOTE = CASH_AJEL_NOTE;
  root.CASH_MISSING_MISTAKE = CASH_MISSING_MISTAKE;
  root.CASH_REJECTED_FALLBACK_MISTAKE = CASH_REJECTED_FALLBACK_MISTAKE;
  root.cashAjelBranchOf = cashAjelBranchOf;
  root.cashAjelDecision = cashAjelDecision;
  root.cashAjelInfo = cashAjelInfo;
  root.cashAjelPending = cashAjelPending;
  root.cashAjelStats = cashAjelStats;
  root.cashReportBranchOf = cashReportBranchOf;
  root.cashReportForBranch = cashReportForBranch;
  root.cashReports = cashReports;

})(window);
