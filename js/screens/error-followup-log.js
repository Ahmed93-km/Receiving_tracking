/* ===== v216 — سجل متابعة الأخطاء (قراءة فقط) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 3781–4005 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل errors. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('error-followup-log.js', 'errors');

    /* ============================================================
       v38 — سجل متابعة الأخطاء: قراءة فقط.
       المصدر الأساسي: أحداث دورة الحياة اللي البرنامج بيكتبها أصلاً
       (ERROR_LOGGED / ERROR_UPDATED / ERROR_RESOLVED_DELIVERED وأرشفة
       سجل الخطأ) وكلها شايلة الكود والحركة والمسؤول والوقت.
       السجلات القديمة اللي اتسجلت قبل ما الأحداث دي تتكتب مالهاش أحداث،
       فبيتملي التاريخ بتاعها من أعمدة السجل نفسه: created_at/created_by
       للتسجيل، و resolved_at/archived_by للحل — ومكتوب جنبها إنها من السجل.
       ============================================================ */
    const ERROR_LOG_TYPES = {
      ERROR_LOGGED: "تسجيل خطأ",
      ERROR_UPDATED: "تعديل بيانات الخطأ",
      ERROR_RESOLVED: "تم الحل والتحويل لمستلم صحيح",
      /* أحداث قديمة اتكتبت قبل v39 لو القيد كان سمح بيها */
      ERROR_RESOLVED_DELIVERED: "تم الحل والتحويل لمستلم صحيح"
    };

    function errorLogFallbackRows(err) {
      const base = {
        accN: err.accN || "",
        patientName: err.patientName || "",
        branch: err.branch || "-",
        fromRecord: true
      };
      const rows = [
        Object.assign({}, base, {
          key: "rec-open-" + err.id,
          at: err.createdAt || "",
          atText: err.createdAtText || formatTimestamp(err.createdAt),
          action: "تسجيل خطأ",
          actor: err.createdByName || "-",
          details: [err.mistake, err.notes].filter(Boolean).join(" | ")
        })
      ];
      if (err.resolved) {
        rows.push(Object.assign({}, base, {
          key: "rec-res-" + err.id,
          at: err.resolvedAt || err.archivedAt || "",
          atText: formatTimestamp(err.resolvedAt || err.archivedAt),
          action: "تم الحل والتحويل لمستلم صحيح",
          actor: err.archivedByName || "-",
          details: err.archiveReason || ""
        }));
      }
      return rows;
    }

    function buildErrorLogRows() {
      /* v39 — النطاق بصاحب الخطأ (created_by) مش بمنفذ الحركة، فتعديل أو حل من حد تاني
         على خطأ بتاعي بيظهر في تاريخه.
         v89 — السجل ده بقى لسطورك إنت بس، حتى للأدمن والمشرف. */
      const myErrors = screenRows(state.errors, "createdBy", "errorlog");
      const myCodes = {};
      myErrors.forEach(function (e) { if (e.accN) myCodes[String(e.accN)] = true; });
      const scoped = scopeChoice("errorlog") === "all";
      const errByCode = {};
      myErrors.forEach(function (e) {
        const c = String(e.accN || "");
        if (c && !errByCode[c]) errByCode[c] = e;
      });

      const codesWithEvents = {};
      const codesWithResolve = {};
      const rows = [];

      state.lifecycle.forEach(function (ev) {
        const code = String(ev.barcode || "");
        if (!code) return;
        if (!scoped && !myCodes[code]) return;
        const isErrorEvent = Boolean(ERROR_LOG_TYPES[ev.type]) ||
          (ev.type === "ARCHIVED" && String(ev.title || "").indexOf("سجل خطأ") !== -1);
        if (!isErrorEvent) return;
        const err = errByCode[code];
        codesWithEvents[code] = true;
        if (ev.type === "ERROR_RESOLVED" || ev.type === "ERROR_RESOLVED_DELIVERED") codesWithResolve[code] = true;
        rows.push({
          key: "ev-" + ev.id,
          at: ev.createdAt || "",
          atText: formatTimestamp(ev.createdAt) || ev.at || "",
          accN: code,
          patientName: err ? (err.patientName || "") : "",
          branch: ev.branchName || (err ? err.branch : "") || "-",
          action: ERROR_LOG_TYPES[ev.type] || ev.title || ev.type,
          actor: ev.actorName || "-",
          details: ev.details || "",
          fromRecord: false
        });
      });

      myErrors.forEach(function (err) {
        const code = String(err.accN || "");
        const fallback = errorLogFallbackRows(err);
        if (!codesWithEvents[code]) {
          rows.push.apply(rows, fallback);
          return;
        }
        /* فيه أحداث، بس السجل متحل من غير حدث حل مسجل — نكمّل الحل من السجل */
        if (err.resolved && !codesWithResolve[code] && fallback[1]) rows.push(fallback[1]);
      });

      rows.sort(function (a, b) { return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
      return rows;
    }

    const ERROR_LOG_RENDER_CAP = 500;

    function renderErrorLogTable() {
      const body = document.getElementById("errorLogTableBody");
      if (!body) return;
      const input = document.getElementById("searchErrorLogInput");
      const rawQ = String(input ? input.value : "").trim();
      const q = rawQ.toLowerCase();
      const all = buildErrorLogRows();
      const matched = !q ? all : all.filter(function (r) {
        return [r.accN, r.patientName, r.branch, r.action, r.actor, r.details]
          .map(function (v) { return String(v || ""); })
          .join(" ")
          .toLowerCase()
          .indexOf(q) !== -1;
      });
      const shown = matched.slice(0, ERROR_LOG_RENDER_CAP);

      /* v93 — نفس قاعدة شيت الأخطاء على سجل المتابعة: عمود اسم المريض
         يختفي لو كل السطور الظاهرة مفيهاش اسم. */
      const logHasName = shown.some(function (r) { return String(r.patientName || "").trim() !== ""; });
      const logCols = logHasName ? 7 : 6;
      const logTableEl = document.getElementById("errorLogTable");
      if (logTableEl) logTableEl.classList.toggle("no-patient", !logHasName);

      const countEl = document.getElementById("errorLogCount");
      if (countEl) countEl.textContent = String(matched.length);
      const hintEl = document.getElementById("errorLogHint");
      if (hintEl) {
        const parts = [];
        if (q) parts.push("من إجمالي " + all.length + " حركة");
        if (matched.length > shown.length) parts.push("بيتم عرض أول " + shown.length + " حركة، استخدم البحث لتضييق النتائج");
        hintEl.textContent = parts.join(" — ");
      }

      const emptyRow = q
        ? `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مطابقة لـ «${escapeHtml(rawQ)}»</td></tr>`
        : `<tr><td colspan="${logCols}" style="text-align:center;color:var(--muted);">مفيش أي حركة مسجلة على الأخطاء لسه</td></tr>`;

      body.innerHTML = shown.length
        ? shown.map(function (r) {
            return `<tr>
            <td>${escapeHtml(r.atText || "-")}</td>
            <td><strong>${escapeHtml(r.accN || "-")}</strong></td>
            <td>${escapeHtml(r.patientName || "-")}</td>
            <td>${escapeHtml(r.branch || "-")}</td>
            <td>${escapeHtml(r.action || "-")}${r.fromRecord ? ` <span style="font-size:10px;color:var(--muted);">(من بيانات السجل)</span>` : ""}</td>
            <td>${escapeHtml(r.actor || "-")}</td>
            <td>${escapeHtml(r.details || "-")}</td>
          </tr>`;
          }).join("")
        : emptyRow;
    }
    window.renderErrorLogTable = guard(renderErrorLogTable); /* v216: مدخل من index.html */

    function renderExceptionsTable() {
      const body = document.getElementById("exceptionsTableBody");
      if (!body) return;
      /* v237 — الشهر الحالي افتراضيًا في اختيار الشهر */
      const monthEl = document.getElementById("exceptionsMonth");
      if (monthEl && !monthEl.value && typeof firstDayOfCairoMonthStr === "function") {
        monthEl.value = String(firstDayOfCairoMonthStr() || "").slice(0, 7);
      }
      const input = document.getElementById("exceptionsSearchInput");
      const q = String(input ? input.value : "").trim().toLowerCase();
      /* v64 — الجدول بيعرض المفتوح بس: سطر تحويله اتسجل مستلم صحيح بقى «مكتمل»،
         ومكانه لوحة «إظهار المكتمل» تحت. مفيش سطر مكتمل بيعدّي كأنه شغل مفتوح. */
      /* v227 — «مفتوح» معناه الكود حالته «مقبول كاستثناء» ولسه ما اتنزلش للفرع.
         قبل كده كان الشرط الوحيد «مش مستلم صحيح»، فكود اتحول لمعلق خطأ أو اتنزل
         للفرع كان سطر الاستثناء بتاعه يفضل في القايمة ومكتوب عليه «معلق خطأ».
         الصف مش بيتشال ولا بيتأرشف: بيظهر في «إظهار المكتمل» والتقارير. */
      const allRows = screenRows(state.exceptions || [], "approvedBy", "exceptions").filter((x) => !x.archived);
      const isOpen = function (x) { return window.exceptionRowIsOpenNow ? window.exceptionRowIsOpenNow(x) : !x.archived; };
      const linkedOf = function (x) {
        return state.transfers.find(function (t) {
          return (x.transferId && sameId(t.id, x.transferId)) || (x.barcode && t.barcode === x.barcode);
        }) || null;
      };
      const completedRows = allRows.filter(function (x) { return !isOpen(x); });
      const openRows = allRows.filter(isOpen);
      const completedBtn = document.getElementById("btnExceptionsCompleted");
      if (completedBtn) {
        completedBtn.textContent = "إظهار المكتمل (" + completedRows.length + ")";
        completedBtn.setAttribute("aria-expanded", String(exceptionsCompletedShown));
      }
      const rows = openRows
        .filter((x) => {
          if (!q) return true;
          return [x.barcode, x.branchName, x.grantedBy, x.internalResp, x.notes, x.approvedByName]
            .some((v) => String(v || "").toLowerCase().includes(q));
        });
      const countEl = document.getElementById("exceptionsCount");
      if (countEl) countEl.textContent = rows.length;
      renderExceptionsCompleted();
      /* v238 — ترقيم: ٢٠ صف في الصفحة افتراضيًا (٢٠/٥٠/١٠٠) */
      const pgExceptions = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("exceptions", rows) : null;
      const pageRows = pgExceptions ? pgExceptions.rows : rows;
      if (pgExceptions) { try { window.AlfaPager.mount("exceptions", body, pgExceptions); } catch (e) {} }
      body.innerHTML = pageRows.length
        ? pageRows.map((x) => {
            /* v61 — السجل ما يصدّقش سطره لوحده: بيعرض حالة التحويل الحقيقية،
               والاستثناء اللي تحويله اتقفل بيتقفل بزرار أرشفة صريح (كتابة حقيقية بسبب). */
            const linked = linkedOf(x);
            const st = linked ? (STATUS_LABELS[linked.status] || { text: linked.status, cls: "b-gray" }) : null;
            const settled = Boolean(linked) && linked.status === "delivered_to_sorting";
            const statusCell = st
              ? `<span class="badge ${st.cls}">${escapeHtml(st.text)}</span>` + (settled ? ` <span class="badge b-amber">الاستثناء مكتمل</span>` : "")
              : '<span style="font-size:11px;color:var(--muted);">التحويل غير موجود في الصفحة</span>';
            const canClose = settled && canArchiveRow("exception", x);
            const actionCell = settled
              ? `<button type="button" class="btn-warning" style="padding:4px 9px;font-size:11px;" ${canClose ? "" : "disabled"} title="${canClose ? "أرشفة الكود كله مع بياناته" : "الأرشفة متاحة لسجلاتك أو حسب صلاحية الأرشفة"}" data-onclick="archiveRecord('exception','${escapeHtml(x.id)}')">أرشفة الكود</button>`
              : '<span style="font-size:11px;color:var(--muted);">مفتوح</span>';
            return `<tr>
            <td>${escapeHtml(x.approvedAtText || x.createdAt || "-")}</td>
            <td>${escapeHtml(x.barcode || "-")}</td>
            <td>${escapeHtml(x.branchName || "-")}</td>
            <td>${escapeHtml((linked && linked.patientName) || "-")}</td>
            <td>${escapeHtml((linked && linked.contract) || "-")}</td>
            <td>${escapeHtml(x.grantedBy || "-")}</td>
            <td>${escapeHtml(x.notes || "-")}</td>
            <td>${escapeHtml(x.approvedByName || "-")}</td>
            <td>${statusCell}</td>
            <td>${actionCell}</td>
          </tr>`;
          }).join("")
        : `<tr><td colspan="10" style="text-align:center;color:var(--muted);">لا توجد استثناءات مسجلة</td></tr>`;
    }
    /* v237 — الاستثناءات شهر بشهر: الشهر الحالي افتراضيًا، وتقدر تنقّل
       لأي شهر. كل شهر قراءة واحدة محدودة (٥٠٠ صف) وقت الطلب. */
    async function loadExceptionsMonth(ym) {
      const month = String(ym || "").slice(0, 7);
      const range = window.cairoMonthRangeIso ? window.cairoMonthRangeIso(month) : null;
      if (!range || typeof sb === "undefined" || !sb) return;
      const pill = document.getElementById("exceptionsCount");
      try {
        if (pill) pill.textContent = "بيتحمّل…";
        const res = await sb.from("transfer_exceptions").select("*")
          .gte("approved_at", range.start)
          .lt("approved_at", range.end)
          .order("approved_at", { ascending: false })
          .limit(500);
        if (res && res.error) throw res.error;
        const mapped = ((res && res.data) || []).map(function (r) {
          return window.mapExceptionRow ? window.mapExceptionRow(r) : null;
        }).filter(Boolean);
        const inMonth = function (x) {
          const d = String((x && x.createdAt) || "");
          return d >= range.start && d < range.end;
        };
        state.exceptions = (state.exceptions || []).filter(function (x) { return !inMonth(x); }).concat(mapped);
        renderExceptionsTable();
      } catch (e) {
        if (pill) pill.textContent = "تعذر تحميل الشهر";
        console.warn("exceptions month load", e);
      }
    }
    root.loadExceptionsMonth = loadExceptionsMonth;

    window.renderExceptionsTable = guard(renderExceptionsTable); /* v216: مدخل من index.html */

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.renderErrorLogTable = renderErrorLogTable;
  root.renderExceptionsTable = renderExceptionsTable;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.renderErrorLogTable = renderErrorLogTable;
  root.renderExceptionsTable = renderExceptionsTable;
})(window);
