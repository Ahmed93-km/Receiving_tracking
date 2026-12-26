/* ===== v216 — سبب التعليق وتأكيد استلام المعلق =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 1025–1274 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل receiving. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('suspend-confirm.js', 'receiving');

    /* ============================================================
       v56 — شرح سبب التعليق على شاشة الاستلام، وتأكيد استلام المعلق
       كتحويل صحيح. التعليق بيتقفل (سجل العلاقات / سجل الخطأ) والرحلة
       بتفضل مسجلة في transfer_lifecycle_events، ومفيش كتابة قبل التأكيد.

       قرار الإسناد (سؤال مفتوح للمستخدم) في سطر واحد صريح:
       "colleague" = التحويل يفضل باسم اللي استلمه أصلاً، والمراجع
                     يتسجل في delivered_to_sorting_by وسجل الحركة.
       "reviewer"  = التحويل يتحول باسم المراجع، وده محتاج تعديل
                     transfers.received_by لغير المستلم الأصلي، والقاعدة
                     الحالية بترفضه بعد نفس اليوم إلا بصلاحية
                     records.edit_anytime_override أو تعديل trigger.
       ============================================================ */
    const RECEIPT_ON_BEHALF_ATTRIBUTION = "colleague";
    let currentReceiptHold = null;
    async function profileNameById(id) {
      if (!id) return "";
      try {
        const res = await sb.from("profiles").select("id,full_name,username").eq("id", id).limit(1);
        if (!res.error && res.data && res.data[0]) return res.data[0].full_name || res.data[0].username || "";
      } catch (_) {}
      return profileNames[id] || "";
    }
    async function readOpenHold(code, status) {
      if (status === "pending_relations") {
        const res = await sb.from("relations_cases")
          .select("id,transfer_id,rep_name,follow_up_notes,case_status,opened_by,opened_at")
          .eq("barcode_full", code).order("opened_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return r.case_status !== "received_for_sorting"; });
        if (!row) return null;
        return { kind: "relations", id: row.id, transferId: row.transfer_id, repName: row.rep_name || "",
          notes: row.follow_up_notes || "", openedAt: row.opened_at, openedByName: await profileNameById(row.opened_by) };
      }
      if (status === "pending_error") {
        const res = await sb.from("transfer_errors")
          .select("id,transfer_id,acc_n,mistake,notes,created_by,created_at,is_resolved,is_archived")
          .eq("acc_n", code).order("created_at", { ascending: false }).limit(5);
        if (res.error) throw res.error;
        const row = (res.data || []).find(function (r) { return !r.is_resolved && !r.is_archived; });
        if (!row) return null;
        return { kind: "error", id: row.id, transferId: row.transfer_id, mistake: row.mistake || "",
          notes: row.notes || "", createdAt: row.created_at, createdByName: await profileNameById(row.created_by) };
      }
      return null;
    }
    function receiptHoldLines(hold) {
      if (!hold) return [];
      if (hold.kind === "relations") {
        return [
          "مسؤول العلاقات: " + (hold.repName || "غير محدد"),
          "الشروط / الملاحظات: " + (hold.notes || "لا توجد ملاحظات مسجلة"),
          "فُتح الملف: " + (formatTimestamp(hold.openedAt) || "-") + (hold.openedByName ? " — بواسطة " + hold.openedByName : "")
        ];
      }
      return [
        "نوع الخطأ: " + (hold.mistake || "غير محدد"),
        "المطلوب لحله: " + (hold.notes || "لا يوجد مطلوب مسجل"),
        "سُجل الخطأ: " + (formatTimestamp(hold.createdAt) || "-") + (hold.createdByName ? " — بواسطة " + hold.createdByName : "")
      ];
    }
    function renderReceiptHold(hold) {
      currentReceiptHold = hold || null;
      const box = document.getElementById("receiptHoldBox");
      if (!box) return;
      box.hidden = !hold;
      if (!hold) { document.getElementById("receiptHoldLines").innerHTML = ""; document.getElementById("receiptHoldTitle").textContent = ""; return; }
      document.getElementById("receiptHoldTitle").textContent =
        hold.kind === "relations" ? "التحويل ده معلق علاقات، مش مستلم صحيح" : "التحويل ده معلق خطأ، مش مستلم صحيح";
      document.getElementById("receiptHoldLines").innerHTML = receiptHoldLines(hold)
        .map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("");
    }
    async function refreshTransferStatusFromDb(transferId, code) {
      const linked = state.transfers.find(function (t) { return (transferId && sameId(t.id, transferId)) || t.barcode === code; });
      if (!linked) return;
      try {
        const res = await sb.from("transfers").select("id,status,received_by,received_at,updated_at").eq("id", realIdOf(linked.id)).limit(1);
        if (!res.error && res.data && res.data[0]) {
          linked.status = res.data[0].status;
          linked.updatedAt = res.data[0].updated_at || "";
        }
      } catch (_) {}
    }
    window.openReceiveOnBehalf = function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold || !code) { showToast("امسح كود التحويل المعلق الأول"); return; }
      if (!isActiveAdmin() && !hasPerm("transfer.resolve_pending")) {
        receiptIssues({ barcodeInput: "محتاج صلاحية تحويل المعلق إلى مستلم صحيح." });
        return;
      }
      const who = hold.kind === "relations" ? (hold.repName || "مسؤول غير محدد") : (hold.createdByName || "غير محدد");
      document.getElementById("receiveOnBehalfWho").textContent = code;
      const attribution = RECEIPT_ON_BEHALF_ATTRIBUTION === "colleague"
        ? "هيتسجل إنك أنت اللي قفلت التعليق وسلّمت للفرز، والتحويل بيفضل باسم اللي استلمه أصلاً."
        : "التحويل هيتحول باسمك أنت.";
      document.getElementById("receiveOnBehalfBody").innerHTML =
        "<p style=\"margin:0 0 6px; font-weight:800;\">" +
          escapeHtml(hold.kind === "relations" ? "معلق علاقات عند " + who : "معلق خطأ: " + (hold.mistake || "نوع غير محدد")) +
        "</p><ul class=\"receipt-hold-lines\">" +
          receiptHoldLines(hold).map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("") +
        "</ul><p style=\"margin:0; color:var(--muted);\">" +
          escapeHtml(attribution) + " التعليق هيتقفل مش هيتشال، ورحلة الكود هتفضل مسجلة في سجل الحركة." +
        "</p>";
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      document.getElementById("btnConfirmReceiveOnBehalf").disabled = false;
      document.getElementById("receiveOnBehalfModal").classList.add("open");
    };
    window.closeReceiveOnBehalf = function () {
      document.getElementById("receiveOnBehalfModal").classList.remove("open");
    };
    window.confirmReceiveOnBehalf = async function () {
      const hold = currentReceiptHold;
      const code = document.getElementById("barcodeInput").value.trim();
      if (!hold) { window.closeReceiveOnBehalf(); return; }
      const button = document.getElementById("btnConfirmReceiveOnBehalf");
      if (button.disabled) return;
      const issue = document.getElementById("receiveOnBehalfIssue");
      issue.textContent = ""; issue.hidden = true;
      button.disabled = true;
      const user = getCurrentUser();
      const now = nowIso();
      const fail = function (error, label) { issue.textContent = writeIssueText(label, error); issue.hidden = false; };
      try {
        if (hold.kind === "relations") {
          /* كتابة واحدة: القاعدة نفسها بتحدّث التحويل وتكتب حدث الحركة */
          await dbUpdate("relations_cases", hold.id, { case_status: "received_for_sorting", received_at: now, updated_by: user.id || null, updated_at: now });
          const rel = state.relationsCases.find(function (r) { return sameId(r.id, hold.id); });
          if (rel) { rel.status = "received_for_sorting"; rel.receivedAtText = nowFormatted(); rel.receivedByName = user.fullName; rel.receivedBy = user.id || ""; }
          await refreshTransferStatusFromDb(hold.transferId, code);
          /* v149 — بعد القفل بنقرا الحالة الحقيقية من المخزن، عشان الشاشة
             والحركة يبانوا فورًا، ومش بنقول «تم» إلا لو التحويل بقى مستلم صحيح */
          await loadEverything();
        } else {
          const linked=state.transfers.find(t=>(hold.transferId&&sameId(t.id,hold.transferId))||t.barcode===code);
          if(!linked||linked.status!=='pending_error')throw new Error('التحويل المعلق غير موجود');
          await resolvePendingErrorAtomic(linked.id);
        }
        /* v69 — اتشال سطر المراجعة: نفس الحركة متسجلة في مكانين تانيين —
           سطر العلاقات/الخطأ نفسه (مين استلمه وامتى) وحدث دورة الحياة اللي
           بيكتبه التريجر (DELIVERED_TO_SORTING أو ERROR_RESOLVED). */
        saveState(); renderAll();
        renderReceiptHold(null);
        const field = document.getElementById("barcodeInput");
        if (field.value.trim() === code) { field.value = ""; updateParsedPreview(); }
        window.closeReceiveOnBehalf();
        /* v149 — مفيش نجاح من غير دليل: بنتأكد من حالة التحويل بعد القفل */
        const afterRow = state.transfers.find(function (t) {
          return (hold.transferId && sameId(t.id, hold.transferId)) || t.barcode === code;
        });
        const becameReceived = Boolean(afterRow && afterRow.status === "delivered_to_sorting");
        if (becameReceived) {
          showWriteIssue("receiving", "");
          showToast("تم استلام الكود كتحويل صحيح وقفل التعليق");
        } else {
          const nowLabel = (STATUS_LABELS[(afterRow && afterRow.status) || ""] || {}).text || (afterRow && afterRow.status) || "غير معروف";
          const msg = "اتقفل ملف التعليق، لكن التحويل لسه «" + nowLabel + "» مش مستلم صحيح. راجع سجل الاستلام قبل التكرار.";
          showWriteIssue("receiving", msg);
          showToast(msg);
        }
      } catch (error) {
        fail(error, hold.kind === "relations" ? "استلام معلق العلاقات" : "استلام معلق الخطأ");
      } finally { button.disabled = false; }
    };

    async function readExistingReceipt(code) {
      const res = await sb.from("transfers").select("id,status,received_by,received_at,is_archived")
        .eq("barcode_full", code).order("received_at", { ascending: false }).limit(5);
      if (res.error) throw res.error;
      const row = (res.data || []).find(function (r) { return !r.is_archived; }) || null;
      if (!row) return { found: false };
      let name = "";
      if (row.received_by) {
        const person = await sb.from("profiles").select("id,full_name,username").eq("id", row.received_by).limit(1);
        if (!person.error && person.data && person.data[0]) name = person.data[0].full_name || person.data[0].username || "";
        if (!name) name = profileNames[row.received_by] || "";
      }
      return { found: true, id: row.id, status: row.status, receivedAt: row.received_at, receivedBy: row.received_by, name: name };
    }
    async function refreshReceiptExisting(code) {
      const token = ++receiptExistingToken;
      if (!code) { showReceiptExisting(null); renderReceiptHold(null); return; }
      let info = null, hold = null;
      try { info = await readExistingReceipt(code); } catch (_) { info = null; }
      if (info && info.found && (info.status === "pending_relations" || info.status === "pending_error")) {
        hold = await readOpenHold(code, info.status).catch(function () { return null; });
      }
      if (token !== receiptExistingToken) return;  // a newer code replaced this read
      renderReceiptHold(hold);
      showReceiptExisting(info && info.found && !hold ? info : null);
    }

    function updateParsedPreview() {
      const p = parseCode(document.getElementById("barcodeInput").value);
      document.getElementById("parsedBranch").textContent = p.branchName;
      document.getElementById("parsedYear").textContent = p.year;
      document.getElementById("parsedMonth").textContent = p.month;
      document.getElementById("parsedSeq").textContent = p.seq;
      const raw = document.getElementById("barcodeInput").value.trim();
      if (receiptExistingTimer) clearTimeout(receiptExistingTimer);
      if (!p.valid) { receiptExistingToken++; showReceiptExisting(null); return p; }
      receiptExistingTimer = setTimeout(function () { refreshReceiptExisting(raw); }, 350);
      return p;
    }

    const RECEIPT_FIELDS = ["barcodeInput", "reAddReason", "excGrantedBy", "excNotes", "relRepSelect",
      "modalNewStatus", "modalRelRep", "modalExcGrantedBy", "modalExcNotes", "modalCancelReason"];
    function receiptIssue(id, message) {
      const field = document.getElementById(id), issue = document.getElementById(id + "Issue");
      if (!field || !issue) return;
      issue.textContent = message || "";
      issue.hidden = !message;
      if (message) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
    }
    function receiptIssues(issues, fallbackId) {
      Object.entries(issues).forEach(([id,msg]) => receiptIssue(id,msg));
      const id = Object.keys(issues)[0] || fallbackId;
      if (id) document.getElementById(id)?.focus();
      return !Object.keys(issues).length;
    }
    function receiptCodeIssue(raw) {
      if (!raw) return "اكتب كود التحويل.";
      const code = parseCode(raw);
      return code.valid ? "" : (/تعذر قراءة الكود/.test(code.error) ? "راجع كود الفرع وشهر الكود وتسلسله." : code.error);
    }
    function receiptRule(error, modal, values = {}) {
      const msg = String(error?.message || "").trim();
      const target = modal ? "modalNewStatus" : "barcodeInput";
      const make = (id,text) => ({[id]:text});
      if (msg.includes("يجب إدخال اسم من أعطى الاستثناء والملاحظات")) {
        const g = modal ? "modalExcGrantedBy" : "excGrantedBy", n = modal ? "modalExcNotes" : "excNotes";
        const fields = {};
        if (!values.exceptionGrantedBy) fields[g] = "اكتب اسم مانح الاستثناء.";
        if (!values.exceptionNotes) fields[n] = "اكتب ملاحظات الاستثناء.";
        return Object.keys(fields).length ? fields : make(n,"راجع اسم مانح الاستثناء والملاحظات؛ قاعدة البيانات لم تقبل البيانات.");
      }
      if (msg.includes("يجب إدخال اسم مسؤول العلاقات العامة")) return make(modal ? "modalRelRep" : "relRepSelect","اكتب أو اختر مسؤول العلاقات العامة.");
      if (msg.includes("يجب كتابة سبب الإلغاء")) return make("modalCancelReason","اكتب سبب الإلغاء.");
      if (msg.includes("transfers_code_year_check") || msg.includes("transfers_code_month_check")) return make(target,"سنة أو شهر الكود مش مقبول في قاعدة البيانات. راجع السنة والشهر الظاهرين قبل الحفظ.");
      if (error?.code === "23505") return make(target,"السجل موجود بالفعل. راجع سجل الاستلام.");
      if (error?.code === "42501" || error?.code === "PGRST301") return make(target,"الحساب لا يسمح بحفظ الإجراء ده. راجع الصلاحية أو سجّل الدخول تاني.");
      if (/^(?:لا يمكن تسجيل التحويل باسم مستخدم آخر|يجب تسجيل الدخول بحساب نشط|ليست لديك صلاحية تحويل المعلق إلى مستلم صحيح|ليست لديك صلاحية إلغاء التحويل|لا يمكن تعديل هذه الحالة إلا بواسطة المستلم وفي نفس اليوم|غير مسموح بتعديل السجل بعد نهاية اليوم أو لغير المستلم|التحويل موجود في الأرشيف|صلاحية الأرشفة أو الإخراج لا تسمح)/.test(msg)) return make(target,msg);
      if (error?.code === "23502" || error?.code === "23514" || error?.code === "23503" || error?.code === "P0001") return make(target,"قاعدة البيانات رفضت الحفظ: " + (msg || "راجع البيانات المطلوبة"));
      return null;
    }

    let pendingErrorDraft = null;
    async function resolvePendingErrorAtomic(id) {
      const res=await sb.rpc('alfa_resolve_pending_error',{p_transfer_id:Number(realIdOf(id))});
      if(res.error)throw res.error;
      await loadEverything();renderAll();
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.RECEIPT_FIELDS = RECEIPT_FIELDS;
  root.pendingErrorDraft = pendingErrorDraft;
  root.receiptCodeIssue = receiptCodeIssue;
  root.receiptIssue = receiptIssue;
  root.receiptIssues = receiptIssues;
  root.receiptRule = receiptRule;
  root.renderReceiptHold = renderReceiptHold;
  root.updateParsedPreview = updateParsedPreview;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.readOpenHold = readOpenHold;
  root.renderReceiptHold = renderReceiptHold;
  root.readExistingReceipt = readExistingReceipt;
  root.updateParsedPreview = updateParsedPreview;
  root.RECEIPT_FIELDS = RECEIPT_FIELDS;
  root.receiptIssue = receiptIssue;
  root.receiptIssues = receiptIssues;
  root.receiptCodeIssue = receiptCodeIssue;
  root.receiptRule = receiptRule;
  root.pendingErrorDraft = pendingErrorDraft;
  root.resolvePendingErrorAtomic = resolvePendingErrorAtomic;
})(window);
