/* ===== v216 — التسليم للفرع وكشف التسليم (طباعة) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1482–1868 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل dispatch. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('dispatch-delivery.js', 'dispatch');

    /* ============================================================
       v208 — التسليم للفرع للمشرف والمدير بس
       مفتاحين: screen.dispatch_delivery (السجل والزرار يبانوا)
                dispatch.deliver (التسليم والطباعة)
       والقاعدة نفسها بتمنع الكتابة في delivered_at/delivered_by من غير
       dispatch.deliver (تريجر trg_enforce_dispatch_delivery)، فالمراجع
       ما يقدرش يسلّم حتى لو نادى الـ API على طول.
       ============================================================ */
    function canSeeDispatchDelivery() { return hasPerm("screen.dispatch_delivery"); }
    function canDeliverToBranch() { return hasPerm("dispatch.deliver"); }

    function applyDispatchDeliveryVisibility() {
      const canScreen = canSeeDispatchDelivery();
      ["btnDeliverDispatches", "btnDispatchDelivered"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.hidden = !canScreen;
        el.style.display = canScreen ? "" : "none";
      });
      const head = document.getElementById("dispTickHead");
      if (head) {
        head.hidden = !canScreen;
        head.style.display = canScreen ? "" : "none";
      }
      if (!canScreen) {
        const panel = document.getElementById("dispatchDeliveredPanel");
        if (panel) panel.hidden = true;
        dispatchDeliveredShown = false;
      }
    }

    function dispatchDeliveredRow(d) {
      return Boolean(d && d.deliveredAt);
    }

    /* ============================================================
       v230 — سطر الإنزال بيختفي لما حالة الكود تتغيّر بعده.

       الإنزال بيسجّل حركة في `branch_dispatches`، وحالة التحويل ممكن تتغيّر
       بعد كده من شاشة الاستلام (معلق علاقات / معلق خطأ / مستلم صحيح / ملغي /
       استثناء) والسطر يفضل في قايمة «الإنزالات» مكتوب عليه حالة قديمة.
       القاعدة: بنقارن وقت الإنزال بوقت آخر تحديث للتحويل. التحويل اللي اتحدّث
       بعد الإنزال (وقبل التسليم) مش شغل حالي، فالسطر بيختفي من قايمة «الإنزالات».
       سجل التسليم مابيتغيّرش: السطر اللي اتسلّم للفرع بيفضل في السجل بتاريخه،
       ولو حالته اتغيّرت بعد التسليم بتتسجل في تاريخ الكود.
       الحالة اللي الإنزال نفسه بيكتبها (`dispatched_to_branch`) مش تغيير حالة.
       التحويل اللي مش في الشريحة المحمّلة مابنخبّيش سطره (زي ما بنعمل في القوايم
       التانية)، والسطور القديمة اللي حالتها ما اتغيّرتش بعد الإنزال بتفضل ظاهرة.
       ============================================================ */
    /* الحالات اللي الكود بيسيبها بيها الإنزال: الحالة اللي الإنزال نفسه بيكتبها،
       والحالات القديمة اللي الإنزال كان بيسيبها زي ما هي (قبل v228). */
    const DISPATCH_HOLDING_STATUSES = ["dispatched_to_branch", "pending_error", "pending_relations", "cancelled"];

    function dispatchRowIsStale(d, linkedTransfer) {
      if (!d) return false;
      const t = linkedTransfer || null;
      if (!t) return false;
      /* حالة الكود خلاص مش حالة إنزال (مستلم صحيح / مقبول كاستثناء): السطر مش شغل
         حالي، حتى لو القاعدة ما حدّثتش `updated_at` في نفس الحركة. */
      if (DISPATCH_HOLDING_STATUSES.indexOf(String(t.status || "")) === -1) return true;
      /* الحالة دي بيكتبها الإنزال نفسه وقت الإنزال — مش تغيير حالة بعده */
      if (String(t.status || "") === "dispatched_to_branch") return false;
      const dispatchedAt = Date.parse(String(d.createdAt || ""));
      const updatedAt = Date.parse(String(t.updatedAt || ""));
      if (!Number.isFinite(dispatchedAt) || !Number.isFinite(updatedAt)) return false;
      /* التحويل اتحدّث بعد الإنزال: حالته اتغيّرت، فالسطر بيخرج من القايمة */
      return updatedAt > dispatchedAt;
    }

    function linkedTransferOfDispatch(d) {
      if (!d) return null;
      return (state.transfers || []).find(function (x) {
        return (d.transferId && sameId(x.id, d.transferId)) || (d.barcode && String(x.barcode) === String(d.barcode));
      }) || null;
    }

    function dispatchRowIsStaleNow(d) {
      return dispatchRowIsStale(d, linkedTransferOfDispatch(d));
    }

    window.toggleDispatchDeliveredPanel = function () {
      if (!canSeeDispatchDelivery()) { showToast("سجل التسليم للمشرف والمدير فقط"); return; }
      dispatchDeliveredShown = !dispatchDeliveredShown;
      renderDispatchDeliveredPanel();
    };

    function renderDispatchDeliveredPanel() {
      const btn = document.getElementById("btnDispatchDelivered");
      const panel = document.getElementById("dispatchDeliveredPanel");
      if (!panel) return;
      if (!canSeeDispatchDelivery()) { panel.hidden = true; dispatchDeliveredShown = false; return; }
      if (btn) btn.setAttribute("aria-expanded", String(dispatchDeliveredShown));
      panel.hidden = !dispatchDeliveredShown;
      if (!dispatchDeliveredShown) return;
      const rows = scopeRows(state.dispatches, "dispatchedBy")
        .filter(dispatchDeliveredRow)
        .sort(function (a, b) { return String(b.deliveredAt || "").localeCompare(String(a.deliveredAt || "")); });
      panel.innerHTML = '<div class="card-title" style="margin-top:14px;">التحويلات اللي اتسلّمت للفرع (' + rows.length + ')</div>' +
        (rows.length ? '<div style="margin-bottom:8px;"><button type="button" class="btn-light" data-onclick="printDeliveredDispatches()">طباعة تقرير التسليم</button></div>' : '') +
        '<div class="table-wrap"><table><thead><tr><th>الكود</th><th>الفرع</th><th>سلّمها</th><th>وقت التسليم</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (d) {
          return '<tr><td><strong>' + escapeHtml(d.barcode) + '</strong></td>' +
            '<td>' + escapeHtml(d.targetBranchName || "-") + '</td>' +
            '<td>' + escapeHtml(d.deliveredByName || "-") + '</td>' +
            '<td>' + escapeHtml(d.deliveredAtText || "-") + '</td></tr>';
        }).join("") : '<tr><td colspan="4" style="text-align:center;color:var(--muted);">مفيش تحويلات اتسلّمت لسه.</td></tr>') +
        '</tbody></table></div>';
    }


    /* ============================================================
       v207 — كشف تسليم للفرع (طباعة)
       الورق بيتبني من نفس السطور اللي الزرار بيعتمد عليها بالظبط،
       فمستحيل الورق يقول حاجة والحالة تقول حاجة تانية.
       الطباعة بنفس مسار كشف أخطاء الفروع: نافذة طباعة + fonts.css.
       والطباعة نفسها بتتسجل في سجل النشاط.
       ============================================================ */
    function handoverRowOf(d) {
      return {
        statusText: dispatchRowStatusText(d),
        barcode: d.barcode || "",
        patientName: d.patientName || "",
        company: d.contractName || "",
        targetBranchName: d.targetBranchName || "",
        dispatchedByName: d.dispatchedByName || ""
      };
    }

    function dispatchRowStatusText(d) {
      const linked = (state.transfers || []).find(function (x) {
        return (d.transferId && sameId(x.id, d.transferId)) || (d.barcode && x.barcode === d.barcode);
      });
      if (!linked) return "-";
      return (STATUS_LABELS[linked.status] || {}).text || linked.status || "-";
    }

    function printDispatchHandover(rows, meta) {
      const list = (rows || []).filter(Boolean);
      if (!list.length) { showToast("مفيش تحويلات في الكشف"); return false; }
      if (!requirePerm("dispatch.deliver", "طباعة كشف التسليم للمشرف والمدير فقط")) return false;
      const at = (meta && meta.at) || nowIso();
      const by = (meta && meta.by) || "-";
      const headers = ["الكود", "اسم المريض", "الشركة", "فرع الإنزال", "المسؤول اللي صرّف"];
      const trs = list.map(function (r) {
        return "<tr>" + [
          r.barcode, r.patientName, r.company, r.targetBranchName, r.dispatchedByName
        ].map(function (c) { return "<td>" + escapeHtml(c || "-") + "</td>"; }).join("") + "</tr>";
      }).join("");

      const printWindow = window.open("", "_blank", "width=980,height=720");
      if (!printWindow) {
        showToast("يرجى السماح بالنوافذ المنبثقة (Pop-ups) للطباعة");
        return false;
      }
      printWindow.document.open();
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8" />
          <title>تقرير تسليم التحويلات للأمن</title>
          <link rel="stylesheet" href="vendor/fonts.css" />
          <style>
            * { box-sizing: border-box; font-family: 'Cairo', sans-serif; }
            body { margin: 16px; color: #0f172a; background: #fff; direction: rtl; }
            .header { border-bottom: 2px solid #0f4c81; padding-bottom: 6px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
            .header h1 { font-size: 16px; color: #0f4c81; margin: 0 0 2px; }
            .meta { font-size: 10.5px; color: #334155; font-weight: 700; line-height: 1.45; }
            @page { size: A4; margin: 10mm; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; table-layout: fixed; }
            th, td { border: 1px solid #cbd5e1; padding: 3px 6px; text-align: right; word-break: break-word; }
            tr { break-inside: avoid; page-break-inside: avoid; }
            col.c-code { width: 18%; } col.c-name { width: 26%; } col.c-company { width: 20%; }
            col.c-branch { width: 18%; } col.c-who { width: 18%; }
            th { background: #f1f5f9; font-weight: 800; color: #0f172a; }
            tbody tr:nth-child(even) td { background: #f8fafc; }
            tfoot td { border: none; padding: 8px 0 0; background: #fff; }
            .sign-box { border: 1.5px solid #0f4c81; border-radius: 6px; padding: 6px 10px 8px; break-inside: avoid; page-break-inside: avoid; }
            .sign-box .lbl { font-size: 12px; font-weight: 800; color: #0f4c81; margin: 0; }
            .sign-box .sign-space { height: 9mm; }
            .sign-box .field { font-size: 11px; font-weight: 700; color: #334155; margin: 0; text-align: right; }
            .sign-box .field span { color: #94a3b8; font-weight: 400; letter-spacing: 1px; }
            @media print { body { margin: 0; } }
            .print-actions { margin-bottom: 14px; }
            .print-btn { background: #0f4c81; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
            @media print { .print-actions { display: none; } body { margin: 10px; } }
          </style>
        </head>
        <body>
          <div class="print-actions"><button class="print-btn" data-onclick="window.print()">طباعة / حفظ PDF</button></div>
          <div class="header">
            <div>
              <h1>تقرير تسليم التحويلات للأمن</h1>
              <div class="meta">${escapeHtml(state.ui.appTitle || "")}</div>
            </div>
            <div class="meta">
              <div>عدد التحويلات: ${list.length}</div>
              <div>التاريخ: ${escapeHtml(formatTimestamp(at))}</div>
              <div>سلّمها: ${escapeHtml(by)}</div>
            </div>
          </div>
          <table>
            <colgroup><col class="c-code" /><col class="c-name" /><col class="c-company" /><col class="c-branch" /><col class="c-who" /></colgroup>
            <thead><tr>${headers.map(function (h) { return "<th>" + h + "</th>"; }).join("")}</tr></thead>
            <tfoot>
              <tr><td colspan="5">
                <div class="sign-box">
                  <p class="lbl">توقيع المستلم</p>
                  <div class="sign-space"></div>
                  <p class="field">التاريخ: <span>....................................</span></p>
                </div>
              </td></tr>
            </tfoot>
            <tbody>${trs}</tbody>
          </table>
        </body>
        </html>
      `);
      printWindow.document.close();
      setTimeout(function () {
        try {
          printWindow.focus();
          printWindow.print();
        } catch (e) {}
      }, 250);

      addAuditLog("الإنزال", "طباعة تقرير تسليم التحويلات للأمن", "-", "عدد: " + list.length);
      saveState();
      return true;
    }

    window.printDispatchHandover = printDispatchHandover;
    /* v239 — «طباعة تقرير التسليم»: بتطبع كل التحويلات المتسلّمة المطابقة من
       القاعدة (مش الشريحة المحمّلة بس)، بسقف ٥٠٠٠ صف. لو القاعدة مش متاحة
       بنطبع المحمّل زي الأول مع تنبيه — مش بنطبع كشف ناقص من غير ما نقول. */
    async function allDeliveredDispatchRows() {
      const fallback = function () {
        return scopeRows(state.dispatches, "dispatchedBy")
          .filter(dispatchDeliveredRow)
          .sort(function (a, b) { return String(b.deliveredAt || "").localeCompare(String(a.deliveredAt || "")); });
      };
      if (!root.sb) return { rows: fallback(), truncated: false, fromDb: false };
      const CEIL = 5000, PAGE = 1000;
      const ownOnly = typeof myDataScope === "function" && myDataScope() !== "all";
      const me = (typeof getCurrentUser === "function" ? getCurrentUser() : null) || {};
      const out = [];
      let total = null, from = 0;
      try {
        while (from < CEIL) {
          const to = Math.min(from + PAGE, CEIL) - 1;
          let q = root.sb.from("branch_dispatches").select("*", { count: "exact" })
            .not("delivered_at", "is", null).eq("is_archived", false);
          if (ownOnly && me.id) q = q.eq("dispatched_by", me.id);
          const res = await q.order("delivered_at", { ascending: false }).range(from, to);
          if (res && res.error) throw res.error;
          const batch = res.data || [];
          if (typeof res.count === "number") total = res.count;
          batch.forEach(function (r) { out.push(r); });
          if (batch.length < PAGE) break;
          from += PAGE;
          if (total !== null && out.length >= total) break;
        }
      } catch (e) {
        return { rows: fallback(), truncated: false, fromDb: false,
          error: (typeof pgErrorText === "function" ? pgErrorText(e) : String(e && e.message || e)) };
      }
      if (total !== null && total > CEIL) return { rows: [], truncated: true, fromDb: true, total: total };
      const nameOf = function (id) { return id ? (root.profileNames || {})[id] || "" : ""; };
      const rows = out.map(function (r) {
        return {
          barcode: r.barcode_full || "",
          patientName: "",
          contractName: "",
          targetBranchName: r.target_branch_name || "-",
          dispatchedByName: nameOf(r.dispatched_by) || "-",
          deliveredAt: r.delivered_at || ""
        };
      });
      return { rows: rows, truncated: false, fromDb: true };
    }

    window.printDeliveredDispatches = async function () {
      const meta = { at: nowIso(), by: (getCurrentUser() || {}).fullName || "-" };
      const res = await allDeliveredDispatchRows();
      if (res.truncated) {
        showToast("المتسلّم أكتر من " + Number(res.total || 0).toLocaleString("en-US") + " — ضيّق الفترة، مفيش كشف اتطبع.");
        return;
      }
      const rows = (res.rows || []).map(handoverRowOf);
      if (!rows.length) { showToast("مفيش تحويلات اتسلّمت لسه."); return; }
      printDispatchHandover(rows, meta);
      if (res.error) showToast("مش قادر أجيب كل المتسلّم من القاعدة، اطبع المحمّل: " + res.error);
    };

    window.deliverSelectedDispatches = async function () {
      if (!requirePerm("dispatch.deliver", "تسليم التحويلات للفرع للمشرف والمدير فقط")) return;
      const user = getCurrentUser();
      if (!user) return;
      const ids = [...document.querySelectorAll("#dispatchTableBody input.disp-tick:checked")].map(function (el) { return el.dataset.id; });
      if (!ids.length) { showToast("اختَر التحويلات اللي اتسلّمت للفرع الأول"); return; }
      const handed = [];
      const now = nowIso();
      let ok = 0;
      const failed = [];
      for (let i = 0; i < ids.length; i++) {
        const d = state.dispatches.find(function (x) { return sameId(x.id, ids[i]); });
        if (!d || dispatchDeliveredRow(d)) continue;
        try {
          await dbUpdate("branch_dispatches", d.id, {
            delivered_at: now,
            delivered_by: user.id || null,
            updated_by: user.id || null,
            updated_at: now
          });
          d.deliveredAt = now;
          d.deliveredAtText = formatTimestamp(now);
          d.deliveredBy = user.id || "";
          d.deliveredByName = user.fullName || "-";
          ok += 1;
          handed.push(handoverRowOf(d));
          try {
            addLifecycleEvent(d.barcode, "DISPATCH_DELIVERED", "تم تسليم التحويل للفرع",
              "الفرع: " + (d.targetBranchName || "-"), d.targetBranchName || "");
            addAuditLog("الإنزال", "تم تسليم التحويل للفرع", d.barcode, d.targetBranchName || "");
          } catch (historyError) { console.warn("[app] تعذر تسجيل حركة التسليم", historyError); }
        } catch (e) {
          failed.push(d.barcode + ": " + pgErrorText(e));
        }
      }
      saveState();
      renderAll();
      renderDispatchDeliveredPanel();
      if (handed.length) printDispatchHandover(handed, { at: now, by: user.fullName || "-" });
      if (ok && !failed.length) showToast("تم تسليم " + ok + " تحويل للفرع — والكشف اتفتح للطباعة");
      else if (ok) showToast("اتسلّم " + ok + " — وفشل " + failed.length + ": " + failed.slice(0, 2).join(" | "));
      else showToast("مفيش حاجة اتسلّمت: " + failed.slice(0, 2).join(" | "));
    };

    function renderDispatchTable() {
      const rows = scopeRows(state.dispatches, "dispatchedBy").filter((d) => !d.archived && !dispatchDeliveredRow(d) && !dispatchRowIsStaleNow(d));
      const branchSelectHtml = (currentCode, id) =>
        `<select data-onchange="updateDispatchBranch('${escapeHtml(id)}', this.value)" style="padding: 4px 6px; font-size: 11px;">` +
        BRANCHES.map((b) => `<option value="${b.code}" ${Number(b.code) === Number(currentCode) ? "selected" : ""}>${formatBranch3(b.code)} - ${escapeHtml(b.name)}</option>`).join("") +
        `</select>`;

      try { renderDispatchDeliveredPanel(); } catch (e) {}
      try { applyDispatchDeliveryVisibility(); } catch (e) {}
      /* v236 — كروت ورسم من الصفوف المعروضة في السجل */
      try {
        if (window.AlfaReportUI && window.AlfaReportUI.kpis) {
          const branches = {}, users = {};
          rows.forEach(function (d) {
            branches[String(d.targetBranchCode || d.targetBranchName || "-")] = true;
            users[String(d.dispatchedBy || "-")] = true;
          });
          let strip = window.AlfaReportUI.kpis([
            { label: "تحويلات قيد الإنزال", value: rows.length.toLocaleString("en-US"), sub: "مش مسلّمة ولا مؤرشفة" },
            { label: "فروع مستهدفة", value: Object.keys(branches).length.toLocaleString("en-US"), sub: "في السجل ده" },
            { label: "المراجعين", value: Object.keys(users).length.toLocaleString("en-US"), sub: "اللي أنزلوا" }
          ], (window.AlfaReportUI.chartToggle) ? window.AlfaReportUI.chartToggle() : "");
          try {
            const C = (window.AlfaReportChart && window.AlfaReportChart.colors) || {};
            const counts = {};
            rows.forEach(function (d) {
              const k = String(d.targetBranchName || d.targetBranchCode || "-");
              counts[k] = (counts[k] || 0) + 1;
            });
            const top = Object.keys(counts).map(function (k) { return { label: k, total: counts[k], parts: [{ value: counts[k], color: C.bar }] }; })
              .sort(function (a, b) { return b.total - a.total; }).slice(0, 6);
            const svg = top.length && window.AlfaReportChart
              ? window.AlfaReportChart.horizontalBars(top, { title: "الإنزال حسب الفرع", labelWidth: 220 })
              : "";
            if (svg && window.AlfaReportUI.chartCard) {
              strip += window.AlfaReportUI.chartCard({
                title: "أعلى 6 فروع — تحويلات قيد الإنزال",
                caption: "على الصفوف المعروضة في السجل بس",
                svg: svg
              });
            }
          } catch (e) {}
          window.AlfaReportUI.mount("dispatchKpis", document.getElementById("dispatchTableBody"), strip);
        }
      } catch (e) { /* الكروت ما تمنعش السجل */ }

      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgDispatch = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("dispatch", rows) : null;
      const pageRows = pgDispatch ? pgDispatch.rows : rows;
      if (pgDispatch) { try { window.AlfaPager.mount("dispatch", document.getElementById("dispatchTableBody"), pgDispatch); } catch (e) {} }
      document.getElementById("dispatchTableBody").innerHTML =
        pageRows
          .map((d) => {
            const sameDayEditable = canEditSameDay(d.createdAt, d.dispatchedBy) && canUpdateDispatchRow();
            const editable = sameDayEditable && canChangeDispatchBranch();
            return `
              <tr>
                ${canSeeDispatchDelivery() ? '<td class="disp-tick"><input type="checkbox" class="disp-tick" checked data-id="' + escapeHtml(d.id) + '" title="اختَر السطر" /></td>' : ''}
                <td><strong>${escapeHtml(d.barcode)}</strong></td>
                <td>${escapeHtml(d.patientName || "-")}</td>
                <td>${escapeHtml(d.contractName || "-")}</td>
                <td>${escapeHtml(d.originalBranchName || "-")}</td>
                <td><strong>${escapeHtml(d.targetBranchName)}</strong></td>
                <td>${editable ? branchSelectHtml(d.targetBranchCode, d.id) : `<span style="font-size:11px; color:var(--muted);">${sameDayEditable ? escapeHtml(d.targetBranchName) : "مغلق بعد اليوم"}</span>`}</td>
                <td>${escapeHtml(d.dispatchedByName)}</td>
                <td>${escapeHtml(d.dispatchedAtText)}</td>
                <td><button type="button" class="btn-warning" style="padding: 4px 8px; font-size: 11px;" data-onclick="archiveRecord('dispatch', '${escapeHtml(d.id)}')" ${canArchiveRow("dispatch", d) ? "" : "disabled"}>أرشفة</button></td>
              </tr>
            `;
          })
          .join("") || `<tr><td colspan="${canSeeDispatchDelivery() ? 10 : 9}" style="text-align:center; color: var(--muted);">مفيش تحويلات مستنية تسليم</td></tr>`;
    }

    window.updateDispatchBranch = function (dispatchId, newBranchCode) {
      const d = state.dispatches.find((x) => sameId(x.id, dispatchId));
      if (!d || !canEditSameDay(d.createdAt, d.dispatchedBy)) {
        showToast("غير مسموح بالتعديل بعد انتهاء نفس اليوم");
        return;
      }
      if (!canUpdateDispatchRow()) {
        showToast("ليست لديك صلاحية تعديل حركة الإنزال");
        return;
      }
      if (String(newBranchCode) !== String(d.originalBranchCode) && !canChangeDispatchBranch()) {
        showToast("تغيير الفرع المستهدف يحتاج صلاحية dispatch.change_branch");
        return;
      }
      const b = BRANCHES.find((x) => Number(x.code) === Number(newBranchCode));
      if (!b) return;
      const user = getCurrentUser();
      d.targetBranchCode = b.code;
      d.targetBranchName = `${b.name} (${formatBranch3(b.code)})`;
      const wasModified = String(d.originalBranchCode) !== String(b.code);
      enqueueWrite("تعديل فرع الإنزال " + d.barcode, () => dbUpdate("branch_dispatches", d.id, {
        target_branch_code: String(b.code),
        target_branch_name: d.targetBranchName,
        branch_was_modified: wasModified,
        updated_by: user.id || null,
        updated_at: nowIso()
      }));
      addLifecycleEvent(d.barcode, "DISPATCH_UPDATED", "تعديل فرع الإنزال", `الفرع الجديد: ${d.targetBranchName}`, d.targetBranchName);
      addAuditLog("الإنزال", "تعديل فرع إنزال التحويل", d.barcode, d.targetBranchName);
      saveState();
      renderAll();
      showToast("تم تحديث فرع الإنزال");
    };

    /* v201 — تاريخ الكود من الدالة المخصصة في القاعدة (get_code_full_history)
       بدل ما يتقرا من اللي محمّل في الصفحة. الدالة بترجّع كل حركات الكود من
       غير سقف، فالكود القديم ما بيفقدش حركاته. لو الدالة مش متاحة (شبكة أو
       صلاحية) بنرجع للسجل المحمّل زي الأول. الأحدث فوق. */
    let lifecycleToken = 0;
    function codeHistoryRow(r) {
      return {
        id: r.id || "",
        barcode: r.barcode_full || r.barcode || "",
        type: r.event_type || "",
        title: r.event_title_ar || r.title || "",
        details: r.event_details || r.details || "",
        fromStatus: r.from_status || "",
        toStatus: r.to_status || "",
        branchName: r.branch_name || "",
        actorName: r.actor_name || "",
        createdAt: r.occurred_at || "",
        at: formatTimestamp(r.occurred_at)
      };
    }
    async function codeEventsFor(code) {
      const fromPage = function () { return state.lifecycle.filter(function (ev) { return ev.barcode === code; }); };
      try {
        if (!sb || typeof sb.rpc !== "function") return fromPage();
        const res = await sb.rpc("get_code_full_history", { p_barcode: code });
        if (res.error) throw res.error;
        const hist = res.data;
        if (!hist || !Array.isArray(hist.timeline)) throw new Error("مفيش قائمة حركات");
        const rows = hist.timeline.map(codeHistoryRow);
        rows.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
        return rows;
      } catch (e) {
        return fromPage();
      }
    }

    /* v239 — الفعلة الواحدة = سطر واحد في تاريخ الكود.
       القاعدة بتسجّل حركتين لنفس الفعلة: حركة «تعديل الحالة» وحركة السجل نفسه
       (خطأ، استثناء، معلق علاقات، إنزال، حل). بنلمّهم سطر واحد بتفاصيل السجل
       + الحالة اللي وصلها الكود. الدمج وقت العرض بس — مفيش أي حاجة بتتغير في
       القاعدة، وبيشتغل على الأكواد القديمة كمان.
       الشرط: نفس الكود (التاريخ لكود واحد) + نفس المستخدم + فرق مش أكتر من
       3 ثواني + واحدة منهم تعديل حالة والتانية سجل. */
    const PAIRED_EVENT_TITLES = {
      ERROR_LOGGED: "تسجيل خطأ وتعليق التحويل"
    };
    function mergePairedEvents(events) {
      const list = (events || []).slice();
      const used = Object.create(null);
      const out = [];
      const timeOf = function (ev) { return Date.parse(String(ev && ev.createdAt || "")) || 0; };
      const isStatus = function (ev) { return String(ev && ev.type || "") === "STATUS_CHANGED"; };
      const statusText = function (ev) {
        const key = String(ev && ev.toStatus || "");
        if (!key) return "";
        const label = (typeof STATUS_LABELS !== "undefined" && STATUS_LABELS[key]) ? STATUS_LABELS[key].text : key;
        return "الحالة: " + label;
      };
      list.forEach(function (ev, i) {
        if (used[i]) return;
        let partner = -1;
        for (let j = 0; j < list.length; j++) {
          if (j === i || used[j]) continue;
          const other = list[j];
          if (isStatus(other) === isStatus(ev)) continue;
          if (String(other.actorName || "") !== String(ev.actorName || "")) continue;
          if (Math.abs(timeOf(other) - timeOf(ev)) > 3000) continue;
          const st = isStatus(ev) ? ev : other;
          const rec = isStatus(ev) ? other : ev;
          const recTo = String(rec.toStatus || "");
          if (recTo && String(st.toStatus || "") && recTo !== String(st.toStatus || "")) continue;
          partner = j; break;
        }
        if (partner === -1) { out.push(ev); return; }
        used[i] = true; used[partner] = true;
        const a = ev, b = list[partner];
        const rec = isStatus(a) ? b : a;
        const st = isStatus(a) ? a : b;
        out.push(Object.assign({}, rec, {
          title: PAIRED_EVENT_TITLES[String(rec.type || "")] || rec.title,
          details: [rec.details, statusText(st)].filter(Boolean).join(" · "),
          at: rec.at || st.at,
          createdAt: rec.createdAt || st.createdAt
        }));
      });
      return out;
    }

    async function renderLifecycle(codeQuery) {
      const code = (codeQuery || "").trim();
      const box = document.getElementById("lifecycleResultBox");
      if (!code) {
        box.innerHTML = "";
        return;
      }

      if (!codeInMyScope(code)) {
        box.innerHTML = `<p style="font-size: 12px; color: var(--muted); margin-top: 8px;">مفيش نتيجة للكود ده.</p>`;
        return;
      }
      const token = ++lifecycleToken;
      const events = mergePairedEvents(await codeEventsFor(code));
      if (token !== lifecycleToken) return;
      const tr = state.transfers.find((t) => t.barcode === code && !t.archived);

      const summaryHtml = tr
        ? `<div class="parsed-box">
             <div><strong>الكود:</strong> ${escapeHtml(tr.barcode)}</div>
             <div><strong>الفرع:</strong> ${escapeHtml(tr.branchName)}</div>
             <div><strong>الحالة الحالية:</strong> ${escapeHtml((STATUS_LABELS[tr.status] || { text: tr.status }).text)}</div>
             <div><strong>السنة / الشهر:</strong> ${escapeHtml(tr.year)} / ${escapeHtml(tr.month)}</div>
           </div>`
        : `<p style="font-size: 12px; color: var(--warning); margin-top: 8px;">لا يوجد سجل استلام نشط لهذا الكود أو أنه سُجل كخطأ/إنزال/مؤرشف.</p>`;

      const timelineHtml = events.length
        ? `<div class="timeline">` +
          events
            .map(
              (ev) => `
                <div class="tl-item">
                  <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                    <strong>${escapeHtml(ev.title)}</strong>
                    <span style="font-size:11px; color:var(--muted);">${escapeHtml(ev.at)} | بواسطة: ${escapeHtml(ev.actorName)}</span>
                  </div>
                  ${ev.details ? `<div style="font-size:12px; margin-top:4px;">${escapeHtml(ev.details)}</div>` : ""}
                </div>
              `
            )
            .join("") +
          `</div>`
        : `<p style="font-size: 12px; color: var(--muted); margin-top: 8px;">لا توجد أحداث مسجلة لهذا الكود.</p>`;

      box.innerHTML = summaryHtml + timelineHtml;
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.renderDispatchTable = renderDispatchTable;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.renderDispatchTable = renderDispatchTable;
  root.renderLifecycle = renderLifecycle;
  root.mergePairedEvents = mergePairedEvents;

    /* v216 — شاشة الإنزال: اتقسمت من bindEvents زي ما هي، بنفس الترتيب. */
    function bindDispatchScreenEvents() {
      const dispatchBarcodeInput = document.getElementById("dispatchBarcodeInput");
      dispatchBarcodeInput.addEventListener("input", guard(handleDispatchCodeDetection));
      dispatchBarcodeInput.addEventListener("change", guard(handleDispatchCodeDetection));
      dispatchBarcodeInput.addEventListener("keydown", guard((e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleDispatchCodeDetection();
          showToast("تم قراءة الكود وإظهار اسم الفرع");
        }
      }));
      document.getElementById("dispatchTargetBranch").addEventListener("change", guard(() => {
        const targetSelect = document.getElementById("dispatchTargetBranch");
        const chosenObj = BRANCHES.find((b) => String(b.code) === String(targetSelect.value));
        const selectedEl = document.getElementById("dispatchSelectedBranch");
        if (selectedEl) selectedEl.textContent = chosenObj ? `${formatBranch3(chosenObj.code)} - ${chosenObj.name}` : "-";
        // مهم: لا يتم تعديل dispatchBranchCodeQuick لأنه يمثل الفرع الأصلي فقط.
      }));
      const dispatchButton = document.getElementById("btnExecuteDispatch");
      let dispatchConfirmedFor = "";
      const openDispatchConfirm = function (code, targetBranchName, notes) {
        const linked = state.transfers.find(function (t) { return t.barcode === code && !t.archived; });
        const statusText = linked ? ((STATUS_LABELS[linked.status] || {}).text || linked.status) : "-";
        const receivedAt = linked ? (formatTimestamp(linked.createdAt) || "-") : "-";
        const who = linked ? String(linked.receivedByName || "").trim() : "";
        document.getElementById("dispatchConfirmBody").innerHTML = [
          "الكود " + code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
          lastMovementText(code),
          "الاستلام السابق: " + statusText + " بتاريخ " + receivedAt + (who ? " بواسطة " + who : "") + ".",
          "هيتنزل للفرع: " + (targetBranchName || "-") + "."
        ].filter(Boolean).map(escapeHtml).join("<br>");
        document.getElementById("dispatchConfirmReason").value = "";
        document.getElementById("dispatchConfirmReason").placeholder = notes ? ("اختياري — ملاحظات الشاشة: " + notes) : "اختياري...";
        document.getElementById("dispatchConfirmModal").classList.add("open");
        dispatchConfirmedFor = code + "|" + String(targetBranchName || "");
      };
      window.confirmDispatchModal = guard(function () {
        const reason = String(document.getElementById("dispatchConfirmReason").value || "").trim();
        if (reason) {
          const field = document.getElementById("dispatchNotesInput");
          const prev = String(field.value || "").trim();
          field.value = prev ? (prev + " | " + reason) : reason;
        }
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        const btn = document.getElementById("btnExecuteDispatch");
        if (btn) btn.click();
      });
      window.cancelDispatchModal = guard(function () {
        document.getElementById("dispatchConfirmModal").classList.remove("open");
        dispatchConfirmedFor = "";
      });
      const dispatchIssue = (message) => {
        const notice = document.getElementById("dispatchWriteIssue");
        notice.textContent = message; notice.hidden = !message;
      };
      dispatchBarcodeInput.addEventListener("input", guard(() => dispatchIssue("")));
      dispatchButton.addEventListener("click", guard(() => {
        if (dispatchButton.disabled) return;
        dispatchIssue("");
        if (!hasPerm("dispatch.create")) { dispatchIssue("ليس لديك صلاحية إنزال التحويلات."); return; }
        const targetCodeRaw = String(document.getElementById("dispatchTargetBranch").value || "");
        const targetObj = BRANCHES.find((b) => String(b.code) === targetCodeRaw);
        const targetCode = targetObj ? targetObj.code : targetCodeRaw;
        const code = document.getElementById("dispatchBarcodeInput").value.trim();
        const patientName = document.getElementById("dispatchPatientName").value.trim();
        const contractName = document.getElementById("dispatchContractName").value.trim();
        const notes = document.getElementById("dispatchNotesInput").value.trim();

        if (!code) {
          showToast("أدخل كود التحويل المراد إنزاله");
          return;
        }

        const parsed = parseCode(code);
        if (!parsed.valid) { showToast(parsed.error || "تعذر قراءة الكود"); return; }
        const originalDisplay = document.getElementById("dispatchBranchCodeQuick");
        const originalBranchCode = String(parsed.branchCode);
        const originalBranchObj = BRANCHES.find(b => String(b.code) === originalBranchCode);
        if (!originalBranchObj) { showToast("الفرع الأصلي المستخرج من الكود غير موجود في قائمة الفروع"); return; }
        if (String(targetCode) !== String(originalBranchCode) && !requirePerm("dispatch.change_branch", "ليس لديك صلاحية تغيير الفرع المستهدف")) { return; }
        const originalBranchName = originalBranchObj.name;
        const user = getCurrentUser();
        const now = nowIso();
        const targetBranchName = targetObj ? `${targetObj.name} (${formatBranch3(targetObj.code)})` : `فرع ${formatBranch3(targetCode)}`;
        const linkedTransfer = state.transfers.find((t) => t.barcode === code && !t.archived) || null;
        if (!linkedTransfer) { dispatchIssue("الإنزال يحتاج تحويل موجود في سجل الاستلام وغير مؤرشف. لم يتم التسجيل."); return; }
        if (!["cancelled","pending_error","pending_relations"].includes(linkedTransfer.status)) {
          dispatchIssue("الإنزال متاح للتحويل الملغي أو معلق الخطأ أو معلق العلاقات فقط. لم يتم تسجيل الإنزال."); return;
        }
        if (!targetObj) { dispatchIssue("اختر الفرع المستهدف قبل الإنزال."); document.getElementById("dispatchTargetBranch").focus(); return; }
        if (dispatchConfirmedFor !== code + "|" + String(targetBranchName || "")) {
          openDispatchConfirm(code, targetBranchName, notes);
          return;
        }
        dispatchConfirmedFor = "";

        const dispatch = {
          id: uuid(),
          barcode: code,
          patientName: patientName || "-",
          contractName: contractName || "-",
          originalBranchCode: originalBranchCode,
          originalBranchName: originalBranchName,
          targetBranchCode: targetCode,
          targetBranchName,
          notes,
          dispatchedBy: user.id,
          dispatchedByName: user.fullName,
          createdAt: now,
          dispatchedAtText: nowFormatted(),
          archived: false,
          transferId: linkedTransfer ? linkedTransfer.id : null
        };
        dispatchButton.disabled = true;
        enqueueWrite("حفظ إنزال التحويل " + code, async () => {
          try {
          /* v146 — نفس الكود لنفس الفرع مايتسجلش مرتين (مثلاً لو الكود اتسجل من
             «تم التحويل» في شاشة الأخطاء وجه هنا جاهز). بنقولها صريحة بدل ما نكرر. */
          const already = await findExistingDispatch(code, String(targetCode));
          if (already) {
            dispatchIssue("الكود " + code + " مسجل إنزاله للفرع ده قبل كده — مفيش سطر جديد اتسجل. السطر القديم في سجل الإنزال تحت.");
            saveState();
            renderAll();
            return;
          }
          const saved = await dbInsert("branch_dispatches", {
          id: dispatch.id,
          transfer_id: dispatch.transferId,
          barcode_full: code,
          original_branch_code: originalBranchCode,
          original_branch_name: originalBranchName,
          target_branch_code: String(targetCode),
          target_branch_name: targetBranchName,
          branch_was_modified: String(targetCode) !== String(originalBranchCode),
          dispatched_by: user.id || null,
          dispatched_at: now,
          notes: notes || null,
          is_archived: false,
          updated_by: user.id || null,
          updated_at: now
          });
          dispatch.id = saved.id;
          state.dispatches.unshift(dispatch);

        addLifecycleEvent(
          code,
          "DISPATCHED_TO_BRANCH",
          "إنزال التحويل إلى الفرع",
          `الفرع: ${targetBranchName}${patientName ? " | المريض: " + patientName : ""}${contractName ? " | الشركة: " + contractName : ""}`,
          targetBranchName
        );
        addAuditLog("الإنزال", "إنزال تحويل لفرع", code, targetBranchName);

        /* v227 — نفس أثر «تم تحويل الحالة» في شيت الأخطاء: الإنزال بيسيب الكود
           بره كل القوايم المفتوحة (سجل الخطأ يتقفل، وملف العلاقات يتقفل).
           قبل كده الشاشة دي كانت بتسجل الإنزال وبس، فالخطأ يفضل مفتوح والكود
           يفضل في شيت الأخطاء وهو متنزل للفرع. */
        /* v228 — الحالة بتبقى «تم الإنزال للفرع» */
        try {
          const marked = await window.markCodeDispatched(code);
          if (marked && marked.ok === false) {
            dispatchIssue("الإنزال اتسجل، لكن الحالة ما اتغيّرتش لـ«تم الإنزال للفرع». " +
              (marked.text || pgErrorText(marked.error)));
          }
        } catch (markError) {
          dispatchIssue("الإنزال اتسجل، لكن الحالة ما اتغيّرتش. " + pgErrorText(markError));
        }
        try {
          const settle = await window.settleCodeAfterStatusChange(code, "none", "أُغلق مع إنزال الكود للفرع");
          const note = window.settleFailureText(settle);
          if (note) dispatchIssue("الإنزال اتسجل، لكن " + note);
        } catch (settleError) {
          dispatchIssue("الإنزال اتسجل، لكن سطور الحالة القديمة ما اتقفلتش. اقفلها من شاشتها. " + pgErrorText(settleError));
        }

        document.getElementById("dispatchBarcodeInput").value = "";
        document.getElementById("dispatchBranchCodeQuick").value = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.code = "";
        document.getElementById("dispatchBranchCodeQuick").dataset.name = "";
        document.getElementById("dispatchTargetBranch").value = "";
        const dispatchScanned = document.getElementById("dispatchScannedBranch"); if (dispatchScanned) dispatchScanned.textContent = "-";
        const dispatchSelected = document.getElementById("dispatchSelectedBranch"); if (dispatchSelected) dispatchSelected.textContent = "-";
        document.getElementById("dispatchPatientName").value = "";
        document.getElementById("dispatchContractName").value = "";
        document.getElementById("dispatchNotesInput").value = "";
        saveState();
        renderAll();
        showToast("تم تسجيل إنزال التحويل للفرع");
          } catch (error) {
            const definitive = error?.code && !/^(?:08|PGRST5)/.test(String(error.code));
            dispatchIssue((definitive ? "لم يتم تسجيل الإنزال. " : "تعذّر تأكيد تسجيل الإنزال؛ حدّث السجل قبل تكرار المحاولة. ") + pgErrorText(error));
          } finally { dispatchButton.disabled = false; }
        });
      }));
    }

  root.bindDispatchScreenEvents = bindDispatchScreenEvents;
  
  /* ===== v216 — أزرار قايمة الإنزال (تحديد الكل والتسليم) =====
     اتنقلت من bindEvents في js/core/05-main-app.js زي ما هي، بنفس الترتيب. */
  function bindDispatchListEvents() {
      const dispAll = document.getElementById("dispSelectAll");
      if (dispAll) dispAll.addEventListener("change", guard(function () {
        document.querySelectorAll("#dispatchTableBody input.disp-tick").forEach(function (el) { el.checked = dispAll.checked; });
      }));
      const btnDeliver = document.getElementById("btnDeliverDispatches");
      if (btnDeliver) btnDeliver.addEventListener("click", guard(function () { window.deliverSelectedDispatches(); }));
      const btnDelivered = document.getElementById("btnDispatchDelivered");
      if (btnDelivered) btnDelivered.addEventListener("click", guard(function () { window.toggleDispatchDeliveredPanel(); }));
  }
  root.bindDispatchListEvents = bindDispatchListEvents;
  root.dispatchRowIsStale = dispatchRowIsStale;
  root.dispatchRowIsStaleNow = dispatchRowIsStaleNow;
  })(window);
