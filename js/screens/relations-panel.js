/* ===== relations-panel.js =====
   لوحة العلاقات: جدول العلاقات، الاستثناءات المقبولة، العلاقات المستلمة، وصلاحيات الإنزال

   جزء من errors-status-edit.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('relations-panel.js', 'errors');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const exceptionRowIsOpenNow = (...a) => root.exceptionRowIsOpenNow(...a);

function export6ColSheetCsv() {
      const { rows, branchFilter } = getFilteredErrorsForSelectedBranch();
      const shape = errorSheetShape(rows);
      const headers = shape.headers;
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          errorSheetCells(r, shape.hasAnyName, "")
            .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
            .join(",")
        )
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = branchFilter ? `branch_${formatBranch3(branchFilter)}` : "all_branches";
      a.download = `branch_errors_6cols_${suffix}_${todayCairoStr()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      addAuditLog("الأخطاء", "تصدير شيت أخطاء الفروع", "-", suffix);
      saveState();
      showToast("تم تصدير شيت الأخطاء");
    }

function relationPatientName(r) {
      /* معلق العلاقات مالوش عمود اسم مريض، فالاسم بييجي من التحويل المرتبط بيه */
      const t = state.transfers.find((x) => (r.transferId && x.id === r.transferId) || (r.barcode && x.barcode === r.barcode));
      return t ? String(t.patientName || "") : "";
    }

function renderRelationsTable() {
      /* v64 — الشيت بيعرض الملفات اللي لسه مفتوحة بس. اللي اتسلّم للفرز مكانه
         لوحة «إظهار المستلَم» تحت، زي الأخطاء المحلولة والاستثناءات المكتملة. */
      const all = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status !== "received_for_sorting");
      const receivedCount = screenRelations(state.relationsCases, "relations")
        .filter((r) => !r.archived && r.status === "received_for_sorting").length;
      const receivedBtn = document.getElementById("btnRelationsReceived");
      if (receivedBtn) {
        receivedBtn.textContent = "إظهار المستلَم (" + receivedCount + ")";
        receivedBtn.setAttribute("aria-expanded", String(relationsReceivedShown));
      }
      const rawQ = String(document.getElementById("searchRelationsInput")?.value || "").trim();
      const q = rawQ.toLowerCase();
      let rows = !q ? all : all.filter((r) => {
        const hay = [r.barcode, r.branchName, r.repName, r.notes, relationPatientName(r)]
          .map((v) => String(v || ""))
          .join(" ")
          .toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      const countEl = document.getElementById("relationsMatchCount");
      if (countEl) countEl.textContent = q ? `مطابق: ${rows.length} من ${all.length}` : `المعلقات: ${all.length}`;
      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgRelations = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("relations", rows) : null;
      if (pgRelations) {
        rows = pgRelations.rows;
        try { window.AlfaPager.mount("relations", document.getElementById("relationsTableBody"), pgRelations); } catch (e) {}
      }
      const emptyRow = q
        ? `<tr><td colspan="9" style="text-align:center; color: var(--muted);">مفيش أي نتيجة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="9" style="text-align:center; color: var(--muted);">لا توجد تحويلات معلقة علاقات</td></tr>`;
      document.getElementById("relationsTableBody").innerHTML =
        rows
          .map((r) => {
            /* v60 — الشيت ما يصدّقش سطره لوحده: لو التحويل نفسه اتقفل، ده بيبان فورًا */
            const linked = state.transfers.find(function (t) {
              return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
            });
            const settledElsewhere = Boolean(linked) && linked.status === "delivered_to_sorting" && r.status !== "received_for_sorting";
            const statusBadge = r.status === "received_for_sorting"
              ? '<span class="badge b-green">تم الاستلام / الفرز</span>'
              : settledElsewhere
                ? '<span class="badge b-green">مستلم صحيح</span> <span class="badge b-amber">ملف العلاقات لسه مفتوح</span>'
                : '<span class="badge b-amber">معلق علاقات</span>';
            return `
            <tr>
              <td><strong>${escapeHtml(r.barcode)}</strong></td>
              <td>${escapeHtml(r.branchName || "-")}</td>
              <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
              <td>${escapeHtml((linked && linked.contract) || "-")}</td>
              <td>${escapeHtml(r.repName)}</td>
              <td>${escapeHtml(r.notes || "-")}</td>
              <td>${statusBadge}</td>
              <td>${escapeHtml(r.openedAtText)}</td>
              <td>
                ${
                  r.status !== "received_for_sorting"
                    ? `<button type="button" class="btn-accent" style="padding: 4px 10px; font-size: 11px;" data-onclick="receiveRelationCase('${escapeHtml(r.id)}')">${settledElsewhere ? "قفل ملف العلاقات" : "استلام وتسليم للفرز"}</button>`
                    : `<span style="font-size: 11px; color: var(--muted);">تم التسليم</span>`
                }
              </td>
            </tr>
          `;
          })
          .join("") || emptyRow;
    }

root.relationReceiptsPending = new Set();

/* تحديث branch_dispatches تقبله RLS عبر screen.dispatch أو archive.add أو archive.restore،
       وتغيير الفرع المستهدف نفسه يحتاج dispatch.change_branch. */
    function canUpdateDispatchRow() {
      return isActiveAdmin() || hasPerm("screen.dispatch") || hasPerm("archive.add") || hasPerm("archive.restore");
    }

function canChangeDispatchBranch() {
      return isActiveAdmin() || hasPerm("dispatch.change_branch");
    }

let exceptionsCompletedShown = false;

let relationsReceivedShown = false;

function renderExceptionsCompleted() {
      const panel = document.getElementById("exceptionsCompletedPanel");
      if (!panel) return;
      panel.style.display = exceptionsCompletedShown ? "" : "none";
      if (!exceptionsCompletedShown) return;
      const body = document.getElementById("exceptionsCompletedBody");
      /* v227 — اللوحة دي بقت «كل استثناء مش حالة الكود خلوقتي»: الكود اتسلم مستلم
         صحيح، أو رجع معلق خطأ/علاقات، أو اتنزل للفرع. السطر بيفضل محفوظ كتاريخ
         ومش بيعدّي كشغل مفتوح في قايمة الاستثناءات. */
      const rows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter(function (x) {
        return !exceptionRowIsOpenNow(x);
      });
      body.innerHTML = rows.length ? rows.map(function (x) {
        const linked = state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        });
        const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : { text: "التحويل مش في الصفحة", cls: "b-gray" };
        const delivered = Boolean(linked) && linked.status === "delivered_to_sorting";
        return "<tr><td>" + escapeHtml(x.approvedAtText || "-") + "</td>" +
          "<td><strong>" + escapeHtml(x.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(x.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(x.grantedBy || "-") + "</td>" +
          "<td><span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span> <span class=\"badge b-amber\">" +
          (delivered ? "الاستثناء مكتمل" : "الاستثناء مش حالة الكود") + "</span></td>" +
          "<td>" + escapeHtml(x.notes || "-") + "</td>" +
          "<td>" + (delivered
            ? "<button type=\"button\" class=\"btn-warning\" style=\"padding:4px 9px;font-size:11px;\" onclick=\"archiveRecord('exception','" + escapeHtml(x.id) + "')\">أرشفة الكود</button>"
            : "<span style=\"font-size:11px;color:var(--muted);\">مقفول</span>") + "</td></tr>";
      }).join("") : '<tr><td colspan="7" style="text-align:center;color:var(--muted);">مفيش استثناءات مكتملة في نطاقك.</td></tr>';
    }

function renderRelationsReceived() {
      const panel = document.getElementById("relationsReceivedPanel");
      if (!panel) return;
      panel.style.display = relationsReceivedShown ? "" : "none";
      if (!relationsReceivedShown) return;
      const body = document.getElementById("relationsReceivedBody");
      const rows = screenRelations(state.relationsCases || [], "relations").filter(function (r) {
        return !r.archived && r.status === "received_for_sorting";
      });
      body.innerHTML = rows.length ? rows.map(function (r) {
        const linked = state.transfers.find(function (t) {
          return (r.transferId && sameId(t.id, r.transferId)) || (r.barcode && t.barcode === r.barcode);
        });
        const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
        return "<tr><td><strong>" + escapeHtml(r.barcode || "-") + "</strong></td>" +
          "<td>" + escapeHtml(r.branchName || "-") + "</td>" +
          "<td>" + escapeHtml(r.repName || "-") + "</td>" +
          "<td><span class=\"badge b-green\">اتسلّم للفرز</span>" + (st ? " <span class=\"badge " + st.cls + "\">" + escapeHtml(st.text) + "</span>" : "") + "</td>" +
          "<td>" + escapeHtml(r.openedAtText || "-") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">مفيش ملفات علاقات مستلمة في نطاقك.</td></tr>';
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.export6ColSheetCsv = export6ColSheetCsv;
  root.relationPatientName = relationPatientName;
  root.renderRelationsTable = renderRelationsTable;
  root.relationReceiptsPending = relationReceiptsPending;
  root.canUpdateDispatchRow = canUpdateDispatchRow;
  root.canChangeDispatchBranch = canChangeDispatchBranch;
  root.exceptionsCompletedShown = exceptionsCompletedShown;
  root.relationsReceivedShown = relationsReceivedShown;
  root.renderExceptionsCompleted = renderExceptionsCompleted;
  root.renderRelationsReceived = renderRelationsReceived;
})(window);
