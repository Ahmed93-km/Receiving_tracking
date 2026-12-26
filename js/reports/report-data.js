// Shared report table model for screen, CSV, PDF and Excel.
(function (root) {
  'use strict';
    function prepare(reportKey, stage, deps) {
      const {transferDisplayProfile, STATUS_LABELS, formatTimestamp, workVolumeAggregate, branchFilter} = deps;
      const stats = stage.stats;
      const rows = stage.rows;

      if (reportKey === "r_barcode") {
        return {
          title: "1) تقرير حالة كل باركود",
          /* v163 — اسم المريض والشركة جنب الكود، بنفس تعبئة العرض اللي في السجل */
          headers: ["الكود", "اسم المريض", "الشركة", "الفرع", "السنة", "الشهر", "الحالة", "المراجع", "التاريخ والوقت"],
          rows: rows.map((t) => {
            const prof = transferDisplayProfile(t);
            return [
              t.barcode,
              prof.patientName || "-",
              prof.contract || "-",
              t.branchName || "-",
              t.year,
              t.month,
              (STATUS_LABELS[t.status] || { text: t.status }).text,
              t.receivedByName,
              t.createdAtText
            ];
          }),
          rawItems: rows,
          stats: stats
        };
      }

      if (reportKey === "r_errors") {
        const byBranch = Object.create(null);
        rows.forEach((e) => {
          const g = byBranch[e.branch] || (byBranch[e.branch] = { total: 0, open: 0, resolved: 0 });
          g.total += 1;
          if (e.resolved) g.resolved += 1; else g.open += 1;
        });
        const ranked = Object.entries(byBranch).sort((a, b) => b[1].total - a[1].total);
        return {
          title: "2) تقرير أخطاء الفروع وتحليل الأداء",
          headers: ["الترتيب", "الفرع", "عدد الأخطاء", "معلق", "تم الحل"],
          rows: ranked.map(([br, g], idx) => [String(idx + 1), br, String(g.total), String(g.open), String(g.resolved)]),
          rawItems: ranked,
          details: rows,
          /* v78 — تفاصيل الأخطاء بقت جزء من بيانات التقرير نفسه، مش الجدول اللي
             تحت على الشاشة بس. الصفوف دي هي نفس الصفوف اللي الملخص بيتحسب منها
             (rows)، فالأرقام والتفاصيل ما يقدروش يختلفوا في أي تصدير. */
          /* v239 — الحالات نفسها بعمود الفرع أولًا (زي ما المستخدم طلب):
             كل سطر حالة، والفرع والمراجع ظاهرين في السطر. */
          detailsSection: {
            title: "الحالات — كل الأكواد المطابقة (بعمود الفرع)",
            headers: ["الفرع", "الكود", "المريض", "الشركة", "نوع الخطأ", "نوع العمل", "الحالة", "وقت التسجيل", "المراجع"],
            rows: rows.map((e) => [
              e.branch || "-",
              e.accN,
              e.patientName || "-",
              e.contract || "-",
              e.mistake || "-",
              e.workType === "cash" ? "نقدي" : e.workType === "ajel" ? "آجل" : "غير محدد",
              e.resolved ? "تم الحل" : "معلق",
              e.createdAtText || "-",
              e.createdByName || "-"
            ])
          },
          stats: stats
        };
      }

      if (reportKey === "r_relations") {
        return {
          title: "3) تقرير تحويلات العلاقات العامة",
          headers: ["الكود", "الفرع", "مسؤول العلاقات", "الشروط / الملاحظات", "الحالة", "وقت الفتح", "وقت الاستلام للفرز"],
          rows: rows.map((r) => [
            r.barcode,
            r.branchName || "-",
            r.repName,
            r.notes || "-",
            r.status === "received_for_sorting" ? "تم الاستلام / الفرز" : "معلق علاقات",
            r.openedAtText,
            r.receivedAtText || "-"
          ]),
          rawItems: rows,
          stats: stats
        };
      }

      if (reportKey === "r_workvolume") {
        const selectedBranch = String(branchFilter || "");
        const scoped = selectedBranch ? rows.filter((r) => r.branchCode === selectedBranch) : rows;
        const agg = workVolumeAggregate(scoped);
        const daySet = Object.create(null);
        scoped.forEach(function (r) { if (r.day) daySet[r.day] = true; });
        const totals = agg.reduce(function (acc, g) {
          acc.branches += 1;
          acc.cash += g.cash;
          acc.ajel += g.ajel;
          acc.total += g.total;
          return acc;
        }, { branches: 0, cash: 0, ajel: 0, total: 0 });
        totals.days = Object.keys(daySet).length;
        totals.avg = totals.days ? Math.round((totals.total / totals.days) * 10) / 10 : 0;
        const bodyRows = agg.map(function (g, idx) {
          return [idx + 1, g.branchName, g.branchCode, g.reportMonthText || "—", g.uploadDayText || "—", g.cash, g.ajel, g.total, g.days, g.avg];
        });
        return {
          title: "5) تقرير حجم عمل الفروع (نقدي / آجل من ملفات Work amount)",
          headers: ["الترتيب", "الفرع", "كود الفرع", "تاريخ التقرير", "تاريخ الرفع", "عدد النقدي", "عدد الآجل", "الإجمالي", "أيام العمل", "متوسط اليوم"],
          rows: bodyRows.concat(bodyRows.length ? [["", "الإجمالي", totals.branches + " فرع", "", "", totals.cash, totals.ajel, totals.total, totals.days, totals.avg]] : []),
          rawItems: agg,
          totals: totals,
          stats: stats
        };
      }

      return {
        title: "4) تقرير الاستثناءات والمسؤولين",
        headers: ["الكود", "الفرع", "مانح الاستثناء", "الشروط / الملاحظات", "المراجع", "التاريخ"],
        rows: rows.map((x) => [
          x.barcode,
          x.branchName || "-",
          x.grantedBy,
          x.notes || "-",
          x.approvedByName,
          x.approvedAtText
        ]),
        rawItems: rows,
        stats: stats
      };
    }

    function sections(dataset) {
      const list = [{ title: dataset.title, headers: dataset.headers, rows: dataset.rows }];
      if (dataset.detailsSection && dataset.detailsSection.rows.length) list.push(dataset.detailsSection);
      return list;
    }
    root.AlfaReportData = Object.freeze({ prepare, sections });
})(typeof window !== 'undefined' ? window : globalThis);
