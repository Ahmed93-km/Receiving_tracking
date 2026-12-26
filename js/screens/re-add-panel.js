/* ===== v216 — إضافة تانية لنفس الكود (لوحة إعادة الإضافة) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1023–1154 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('re-add-panel.js', 'receiving');

    /* ============================================================
       v84 — إضافة تانية لنفس الكود.
       الكود اللي اتسجل قبل كده (مستلم صحيح) ليه سطر واحد في transfers،
       والقاعدة بترفض سطر تاني لنفس الباركود، فالإضافة التانية بتتسجل على
       نفس السطر: الاستلام بيتجدد بتاريخ النهارده وباسم اللي بيستلم، والسبب
       الإجباري بيتحفظ في receipt_notes وفي حدث الاستلام. الاستلام القديم
       بيفضل في تاريخ الكود، ومفيش حاجة من بياناته بتتمسح.
       ============================================================ */
    let reAddTarget = null;
    /* v151 — «آخر حركة على الكود» بنفس الصيغة في كل نوافذ التأكيد */
    function lastMovementText(code) {
      const evs = (state.lifecycle || []).filter(function (e) { return e.barcode === code; });
      const last = evs.slice().sort(function (a, b) {
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      })[0];
      if (!last) return "";
      return "آخر حركة على الكود: «" + (last.title || last.type || "حركة") + "»" +
        (last.actorName ? " بواسطة " + last.actorName : "") +
        (last.at ? " بتاريخ " + last.at : "") + ".";
    }

    function openReAddPanel(info) {
      if (!info || !info.code) return;
      if (!isPositiveDbInteger(realIdOf(info.id))) {
        receiptIssues({ barcodeInput: receiptExistingMessage(info) });
        return;
      }
      reAddTarget = { id: info.id, code: info.code, status: info.status, receivedAt: info.receivedAt, name: info.name };
      document.getElementById("panelRelations").classList.remove("open");
      document.getElementById("panelException").classList.remove("open");
      document.getElementById("panelReAdd").classList.add("open");
      const statusText = (STATUS_LABELS[info.status] || {}).text || info.status || "-";
      const when = formatTimestamp(info.receivedAt) || "-";
      const who = String(info.name || "").trim();
      /* v151 — آخر حركة على الكود (إيه، مين، إمتى) جنب الحالة الحالية، عشان
         يشوف بعينه إنه كان متسلم/متعمله إنزال قبل ما يأكد الاستلام التاني. */
      document.getElementById("reAddSummary").innerHTML = [
        "الكود " + info.code + " استلمته قبل كده — الحالة الحالية: " + statusText + ".",
        lastMovementText(info.code),
        "الاستلام السابق: " + statusText + " بتاريخ " + when + (who ? " بواسطة " + who : "") + ".",
        "لو عايز تستلمه تاني: أكد الاستلام تاني واكتب السبب — السبب بيتسجل في الحركة، " +
        "والاستلام القديم بيفضل في تاريخ الكود، وسطر التحويل بيتحدّث لاستلام النهارده."
      ].filter(Boolean).map(escapeHtml).join("<br>");
      document.getElementById("reAddReason").value = "";
      receiptIssue("reAddReason", "");
      document.getElementById("reAddReason").focus();
    }
    function closeReAddPanel() {
      reAddTarget = null;
      const panel = document.getElementById("panelReAdd");
      if (panel) panel.classList.remove("open");
      const field = document.getElementById("reAddReason");
      if (field) field.value = "";
      receiptIssue("reAddReason", "");
    }
    function submitReAdd() {
      if (!reAddTarget) return;
      const reasonField = document.getElementById("reAddReason");
      const reason = String(reasonField.value || "").trim().slice(0, 200);
      if (!reason) {
        receiptIssue("reAddReason", "لازم تكتب سبب الاستلام التاني — مفيش حفظ من غير سبب.");
        reasonField.focus();
        return;
      }
      const target = reAddTarget;
      const code = target.code;
      if (receivingInProgress.has(code)) { showToast("الكود ده بيتحفظ، استنى تأكيد الحفظ"); return; }
      receivingInProgress.add(code);
      updateReceiptProgress();
      const user = getCurrentUser();
      const now = nowIso();
      const previous = {
        status: (STATUS_LABELS[target.status] || {}).text || target.status || "-",
        at: formatTimestamp(target.receivedAt) || "-",
        who: String(target.name || "").trim() || "غير محدد"
      };
      const patch = {
        status: "delivered_to_sorting",
        received_by: user.id || null,
        received_at: now,
        delivered_to_sorting_at: now,
        delivered_to_sorting_by: user.id || null,
        updated_by: user.id || null,
        updated_at: now
      };
      if (!receiptNotesUnsupported) patch.receipt_notes = reason;
      const button = document.getElementById("btnConfirmReAdd");
      if (button) button.disabled = true;
      enqueueWrite("تسجيل إضافة تانية للكود " + code, async () => {
        try {
          try {
            await dbUpdate("transfers", target.id, patch);
          } catch (notesError) {
            if (patch.receipt_notes && isMissingReceiptNotesColumn(notesError)) {
              receiptNotesUnsupported = true;
              delete patch.receipt_notes;
              showWriteIssue("receiving", "الاستلام التاني اتسجل، لكن السبب مش هيتحفظ في عمود receipt_notes لأنه مش موجود في قاعدة البيانات. السبب محفوظ في تاريخ الكود.");
              await dbUpdate("transfers", target.id, patch);
            } else throw notesError;
          }
          const row = state.transfers.find((t) => sameId(t.id, target.id));
          if (row) {
            row.status = "delivered_to_sorting";
            row.receivedBy = user.id || "";
            row.receivedByName = user.fullName || row.receivedByName;
            row.createdAt = now;
            row.createdAtText = formatTimestamp(now);
            row.deliveredAtText = formatTimestamp(now);
            row.receiptNotes = reason;
            row.updatedAt = now;
          }
          addLifecycleEvent(code, "RECEIVED_VALID", "استلام تاني لنفس الكود",
            "السبب: " + reason + " | الاستلام السابق: " + previous.status + " بتاريخ " + previous.at + " بواسطة " + previous.who,
            row ? row.branchName : "", { force: true });
          addAuditLog("الاستلام", "استلام تاني لنفس الكود — السبب: " + reason, code, row ? row.branchName : "");
          closeReAddPanel();
          saveState();
          renderAll();
          /* v145 — نفس القاعدة: الخانة تتفضى بعد تأكيد الحفظ بس */
          const reAddField = document.getElementById("barcodeInput");
          if (reAddField && String(reAddField.value || "").trim() === code) { reAddField.value = ""; updateParsedPreview(); }
          focusBarcodeField(true);
          showToast("تم تسجيل استلام تاني للكود " + code);
        } catch (error) {
          showWriteIssue("receiving", "الاستلام التاني ما اتسجلش: " + pgErrorText(error));
          receiptIssue("reAddReason", "الاستلام التاني ما اتسجلش. السبب اللي كتبته لسه موجود، جرّب تاني.");
        } finally {
          receivingInProgress.delete(code);
          updateReceiptProgress();
          if (button) button.disabled = false;
        }
      });
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.closeReAddPanel = closeReAddPanel;
  root.lastMovementText = lastMovementText;
  root.openReAddPanel = openReAddPanel;
  root.reAddTarget = reAddTarget;
  root.submitReAdd = submitReAdd;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.lastMovementText = lastMovementText;
  root.openReAddPanel = openReAddPanel;
  root.closeReAddPanel = closeReAddPanel;
  root.submitReAdd = submitReAdd;
})(window);
