/* ===== receiving-archive.js =====
   أرشفة الكود وسجلاته: أرشفة/استرجاع الكود كله، سجل الأرشيف التشغيلي، وأسباب الأرشفة

   جزء من receiving-actions.js اللي كان ١٢٧ كيلو — الدوال اتقسمت زي ما هي
   من غير أي تغيير في المنطق، وكل اسم لسه على window زي الأول.
   بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('receiving-archive.js', 'receiving');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const childrenSummary = (...a) => root.childrenSummary(...a);
  const codeChildren = (...a) => root.codeChildren(...a);
  const codeOfRecord = (...a) => root.codeOfRecord(...a);
  const fetchTransferByCode = (...a) => root.fetchTransferByCode(...a);
  const rememberFetchedTransfer = (...a) => root.rememberFetchedTransfer(...a);

/* قواعد الوصول الحالية للأرشفة والإخراج. تُراجع هنا كوحدة واحدة بعد تحديد دور المراجع.
       صلاحيات Supabase وقراءة الصف لا تتغيّر لمجرد تغيير هذه الكتلة. */
    const ARCHIVE_REQUIRES_SAME_DAY = false;

// قرار اليوم مستقل عن شرط ملكية السجل.
    const ARCHIVE_UI_POLICY = Object.freeze({
      transfer: { table: "transfers", collection: "transfers", owner: "receivedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      error: { table: "transfer_errors", collection: "errors", owner: "createdBy", archive: ["archive.add"], restore: ["archive.restore"] },
      dispatch: { table: "branch_dispatches", collection: "dispatches", owner: "dispatchedBy", archive: ["archive.add"], restore: ["archive.restore"] },
      exception: { table: "transfer_exceptions", collection: "exceptions", owner: "approvedBy", archive: ["archive.add"], restore: ["archive.restore"] }
    });

/* v63 — الأرشفة بقت للكود كله: أي زرار أرشفة في أي شاشة بيأرشف التحويل
       مع كل سجلاته (أخطاء، علاقات، استثناءات، إنزال) في عملية واحدة على القاعدة.
       السبب والمستخدم والتاريخ بيتكتبوا على الكود نفسه، وكل سجلاته بتاخد نفس السبب. */
    const CODE_ARCHIVE_RPC = "archive_code_v63";

const ARCHIVE_ENTRY_LABEL = { transfer: "سجل التحويلات", error: "سجل الأخطاء", dispatch: "سجل الإنزال", exception: "سجل الاستثناءات" };

function markCodeArchived(transfer, children, reason, restore) {
      const user = getCurrentUser();
      const now = nowIso();
      const stamp = formatTimestamp(now);
      const apply = function (rec) {
        if (!rec) return;
        rec.archived = !restore;
        rec.archiveReason = restore ? "" : reason;
        rec.unarchiveReason = restore ? reason : "";
        rec.archivedAt = restore ? "" : now;
        rec.archivedAtText = restore ? "" : stamp;
        rec.archivedByName = restore ? "" : user.fullName;
      };
      apply(transfer);
      ["errors", "relations", "exceptions", "dispatches"].forEach(function (key) {
        (children[key] || []).forEach(apply);
      });
    }

function codeArchiveErrorText(error, restore) {
      const code = String((error && error.code) || "");
      if (code === "PGRST202" || code === "42883") {
        return (restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود") +
          " محتاج ترحيل archive-code-v63 على قاعدة البيانات. مفيش أي حاجة اتغيّرت.";
      }
      return writeIssueText(restore ? "إخراج الكود من الأرشيف" : "أرشفة الكود", error);
    }

/* الأرشفة من أي شاشة: بنحدد الكود من السطر، والكتابة بتحصل على الكود كله. */
    async function archiveWholeCode(kind, row) {
      const code = codeOfRecord(kind, row);
      if (!code) {
        showToast("مش لاقي كود للسطر ده. حدّث الصفحة وجرّب تاني.");
        return;
      }
      /* v227 — التحويل بييجي من القاعدة لو مش في الشريحة، والرسالة بقت للحالة
         اللي فعلًا مفيش تحويل بالكود ده في القاعدة. */
      const transfer = await fetchTransferByCode(code);
      if (!transfer) {
        showToast("مفيش تحويل بالكود ده في القاعدة. الأرشفة بقت للكود كله — راجع الكود وجرّب تاني.");
        return;
      }
      if (transfer.archived) { showToast("الكود ده في الأرشيف بالفعل"); return; }
      if (!canArchiveKind("transfer") || !canArchiveRow("transfer", transfer)) {
        showToast("الأرشفة متاحة لسجلاتك فقط، وللكود كله");
        return;
      }
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, false, transfer) +
        " | اتأرشف من " + (ARCHIVE_ENTRY_LABEL[kind] || "شاشة") + " مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: true, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, false)); return; }
        markCodeArchived(transfer, children, reason, false);
        rememberFetchedTransfer(transfer);
        /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف (السبب ومين وامتى)
           + حدث ARCHIVED في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        /* v227 — الأعداد من رد الدالة نفسها (كل سجلات الكود في القاعدة)،
           مش من اللي محمّل في الصفحة. */
        const c = (res && res.data) || null;
        const summary = c
          ? "معاه: أخطاء " + Number(c.errors || 0) + "، ملفات علاقات " + Number(c.relations || 0) +
            "، استثناءات " + Number(c.exceptions || 0) + "، إنزال " + Number(c.dispatches || 0)
          : childrenSummary(children);
        showToast("الكود اتنقل للأرشيف — " + summary);
      } finally { archiveWritesPending.delete(pendingKey); }
    }

async function restoreWholeCode(entry) {
      if (!entry) return;
      const code = String(entry.ref || "").split(" - ")[0];
      /* v227 — نفس القاعدة: الكود بييجي من القاعدة لو مش في الشريحة */
      const transfer = await fetchTransferByCode(code);
      if (!transfer || !transfer.archived) {
        showToast("السطر ده مش مربوط بكود مؤرشف. بيتصحح بسكربت المطابقة، مش من هنا.");
        return;
      }
      if (!canRestoreArchived({ table: "transfers", rawId: transfer.id })) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason("transfer", transfer, note, true, transfer) + " | رجع للسجل مع كل بياناته";
      const children = codeChildren(code);
      const pendingKey = "code:" + code;
      if (archiveWritesPending.has(pendingKey)) return;
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      try {
        const res = await sb.rpc(CODE_ARCHIVE_RPC, { p_barcode: code, p_archive: false, p_reason: reason });
        if (res && res.error) { showWriteIssue(screen, codeArchiveErrorText(res.error, true)); return; }
        markCodeArchived(transfer, children, reason, true);
        rememberFetchedTransfer(transfer);
        /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
           في دورة الحياة + صف transfer_archive_events. */
        state.archivedItems = buildArchiveList();
        saveState(); renderAll();
        showToast("الكود رجع للسجل — " + childrenSummary(children));
      } finally { archiveWritesPending.delete(pendingKey); }
    }

function canArchiveKind(kind) {
      const policy = ARCHIVE_UI_POLICY[kind];
      return !!policy && (isActiveAdmin() || policy.archive.some((key) => hasPerm(key)));
    }

function canUseArchiveRow(policy, row, archive) {
      const user = getCurrentUser();
      if (!policy || !row || !user.active) return false;
      if (isActiveAdmin()) return true;
      if (!sameId(row[policy.owner], user.id) || !user.id) return false;
      return !archive || !ARCHIVE_REQUIRES_SAME_DAY || toCairoDateStr(row.createdAt) === todayCairoStr();
    }

function canArchiveRow(kind, row) {
      return canArchiveKind(kind) && canUseArchiveRow(ARCHIVE_UI_POLICY[kind], row, true);
    }

function cleanArchiveReason(reason) {
      const clean = String(reason ?? "").replace(/^[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+|[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]+$/g, "");
      return !clean || clean.replace(/[\s\u0085\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069]/g, "") === "بدونسبب" ? "" : clean;
    }

/* v62 — سبب الأرشفة يتكتب من حالة السجل الحقيقية وقت العملية،
       + المستخدم + الوقت. المستخدم يقدر يضيف ملاحظة، لكنه ما يقدرش يستبدل الحقيقة. */
    function archiveKindLabel(kind) {
      return { transfer: "تحويل", error: "سجل خطأ", dispatch: "حركة إنزال", exception: "سجل استثناء" }[kind] || "سجل";
    }

function linkedTransferOf(kind, row) {
      const code = kind === "error" ? row.accN : row.barcode;
      return state.transfers.find(function (t) {
        return (row.transferId && sameId(t.id, row.transferId)) || (code && t.barcode === code);
      }) || null;
    }

function archiveFactLine(kind, row, linkedOverride) {
      const linked = linkedOverride || linkedTransferOf(kind, row);
      const statusText = linked
        ? ((STATUS_LABELS[linked.status] || {}).text || linked.status)
        : "التحويل غير موجود في القاعدة";
      const parts = ["حالة التحويل: " + statusText];
      if (kind === "error") {
        parts.push("حالة الخطأ: " + (row.resolved ? "تم التسليم" : "معلق"));
        parts.push("الخطأ: " + (row.mistake || "-"));
      }
      if (kind === "dispatch") parts.push("الفرع المستهدف: " + (row.targetBranchName || "-"));
      if (kind === "transfer") parts.push("الفرع: " + (row.branchName || "-"));
      if (kind === "exception") parts.push("مانح الاستثناء: " + (row.grantedBy || "-"));
      return archiveKindLabel(kind) + " — " + parts.join(" — ");
    }

function composeArchiveReason(kind, row, note, restore, linkedOverride) {
      const user = getCurrentUser();
      const head = restore ? "إخراج من الأرشيف" : "أرشفة";
      const fact = archiveFactLine(kind, row, linkedOverride) + " — " + head + " بواسطة " + (user.fullName || "-") + " في " + nowFormatted();
      const clean = String(note == null ? "" : note).trim();
      return clean ? fact + " | ملاحظة: " + clean : fact;
    }

/* الملاحظة اختيارية. لو رجّع null يبقى المستخدم ألغى العملية. */
    function archiveNoteInput(restore) {
      const head = restore ? "إخراج السجل من الأرشيف" : "أرشفة السجل";
      const note = prompt(head + ": ملاحظة إضافية (اختياري). السبب الحقيقي — حالة السجل والمستخدم والوقت — بيتكتب تلقائيًا.", "");
      return note === null ? null : String(note).trim();
    }

function archiveReasonInput(restore) {
      const reason = prompt(restore ? "اكتب سبب إخراج السجل من الأرشيف:" : "اكتب سبب الأرشفة (بديل الحذف):");
      if (reason === null) return null;
      const clean = cleanArchiveReason(reason);
      if (!clean) {
        showToast(restore ? "يجب كتابة سبب إخراج السجل من الأرشيف" : "يجب كتابة سبب الأرشفة");
        return null;
      }
      return clean;
    }

const archiveWritesPending = new Set();

async function writeArchiveTransition(policy, id, patch) {
      if (policy.table !== "transfer_errors") return dbUpdate(policy.table, id, patch);
      const { data, error } = await sb.rpc("set_own_record_archive_v46", {
        p_kind: "error", p_id: realIdOf(id), p_archive: patch.is_archived,
        p_reason: patch.is_archived ? patch.archive_reason : patch.unarchive_reason
      });
      if (error && (error.code === "PGRST202" || error.code === "42883")) {
        throw new Error("أرشفة وإخراج الأخطاء محتاجين ترحيل الأرشيف v46 على قاعدة البيانات.");
      }
      if (error) throw error;
      return data;
    }

const operationalArchiveShown = new Set();

function bindOpenListSwitches() {
      const excBtn = document.getElementById("btnExceptionsCompleted");
      if (excBtn && !excBtn.dataset.bound) {
        excBtn.dataset.bound = "1";
        excBtn.addEventListener("click", guard(function () {
          exceptionsCompletedShown = !exceptionsCompletedShown;
          renderExceptionsTable();
        }));
      }
      const relBtn = document.getElementById("btnRelationsReceived");
      if (relBtn && !relBtn.dataset.bound) {
        relBtn.dataset.bound = "1";
        relBtn.addEventListener("click", guard(function () {
          relationsReceivedShown = !relationsReceivedShown;
          renderRelationsTable();
          renderRelationsReceived();
        }));
      }
    }

function renderOperationalArchives() {
      document.querySelectorAll("[data-archive-view]").forEach((btn) => {
        const kind = btn.dataset.archiveView;
        const policy = ARCHIVE_UI_POLICY[kind];
        const panel = document.getElementById("operationalArchive-" + kind);
        const visible = operationalArchiveShown.has(kind);
        btn.setAttribute("aria-expanded", String(visible));
        panel.hidden = !visible;
        if (!visible) return;
        /* v89 — لوحة أرشيف الأخطاء جوه شاشة الأخطاء، فنفس القاعدة: سطورك إنت بس. */
        const sourceRows = kind === "error"
          ? screenRows(state[policy.collection], policy.owner, "errors")
          : scopeRows(state[policy.collection], policy.owner);
        const rows = sourceRows.filter((row) => row.archived || (kind === "error" && row.resolved));
        panel.innerHTML = `<div class="card-title" style="margin-top:14px;">${kind === "error" ? "الأخطاء المحلولة والمؤرشفة" : "السجلات المؤرشفة"}</div><div class="table-wrap"><table>
          <thead><tr><th>الكود</th><th>الحالة</th><th>سبب الأرشفة</th><th>الإجراء</th></tr></thead>
          <tbody>${rows.map((row) => {
            const entry = {table: policy.table, rawId: row.id};
            const label = kind === "error" ? (row.resolved ? "تم الحل" : "معلق") : kind === "transfer" ? (STATUS_LABELS[row.status]?.text || "-") : "تم الإنزال";
            return `<tr><td><strong>${escapeHtml(row.accN || row.barcode)}</strong></td><td>${escapeHtml(label)}</td>
              <td>${escapeHtml(row.archiveReason || "-")}</td><td>${row.archived
              ? `<button type="button" class="btn-accent" data-restore-id="${escapeHtml(row.id)}" ${canRestoreArchived(entry) ? "" : "disabled"}>إخراج من الأرشيف</button>`
              : `<button type="button" class="btn-warning" data-archive-id="${escapeHtml(row.id)}" ${canArchiveRow(kind, row) ? "" : "disabled"}>أرشفة</button>`}</td></tr>`;
          }).join("") || '<tr><td colspan="4">مفيش سجلات مؤرشفة في نطاقك.</td></tr>'}</tbody></table></div>`;
        panel.querySelectorAll("[data-archive-id]").forEach(b => b.addEventListener("click", guard(() => archiveRecord(kind, b.dataset.archiveId))));
        panel.querySelectorAll("[data-restore-id]").forEach(b => b.addEventListener("click", guard(() => {
          const entry = buildArchiveList().find(x => x.table === policy.table && sameId(x.rawId, b.dataset.restoreId));
          restoreArchiveEntry(entry);
        })));
      });
    }

function archiveRecord(kind, id) {
      const policy = ARCHIVE_UI_POLICY[kind];
      if (!policy) { showToast("نوع السجل غير معروف"); return; }
      const row = state[policy.collection].find((x) => sameId(x.id, id));
      if (!row) { showToast("مش لاقي السجل ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      if (!canArchiveRow(kind, row)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      archiveWholeCode(kind, row);
    }

/* v63 — أرشفة سطر واحد: مش مستخدمة في التطبيق بعد قاعدة «الكود كله».
       موجودة كمرجع للسلوك القديم لو احتاجنا نرجع له. */
    function archiveSingleRowLegacy(kind, id) {
      if (!canArchiveKind(kind)) { showToast("ليس لديك صلاحية أرشفة هذا النوع من السجلات"); return; }
      const policy = ARCHIVE_UI_POLICY[kind];
      const item = state[policy.collection].find((x) => sameId(x.id, id));
      if (!canArchiveRow(kind, item)) { showToast(ARCHIVE_REQUIRES_SAME_DAY ? "الأرشفة متاحة لسجلاتك في نفس يوم التسجيل فقط" : "الأرشفة متاحة لسجلاتك فقط"); return; }
      const pendingKey = policy.table + ":" + item.id;
      if (item.archived || archiveWritesPending.has(pendingKey)) return;
      const note = archiveNoteInput(false);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, false);
      const user = getCurrentUser();
      const now = nowIso();
      const barcode = kind === "error" ? item.accN : item.barcode;
      const branch = kind === "error" ? item.branch : (kind === "dispatch" ? item.targetBranchName : item.branchName);
      const action = kind === "error" ? "أرشفة سجل خطأ" : (kind === "dispatch" ? "أرشفة حركة إنزال" : (kind === "exception" ? "أرشفة استثناء مكتمل" : "أرشفة التحويل"));
      const patch = { is_archived: true, archive_reason: reason, archived_at: now, archived_by: user.id || null,
        updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite(action + " " + barcode, async () => {
        try {
          await writeArchiveTransition(policy, item.id, patch);
          item.archived = true;
          item.archiveReason = reason;
          item.archivedAt = now;
          item.archivedAtText = formatTimestamp(now);
          item.archivedByName = user.fullName;
          item.unarchiveReason = "";
          /* v69 — اتشال سطر المراجعة: أعمدة الأرشفة على الصف + حدث ARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم نقل السجل إلى الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("أرشفة السجل",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.ARCHIVE_REQUIRES_SAME_DAY = ARCHIVE_REQUIRES_SAME_DAY;
  root.ARCHIVE_UI_POLICY = ARCHIVE_UI_POLICY;
  root.CODE_ARCHIVE_RPC = CODE_ARCHIVE_RPC;
  root.ARCHIVE_ENTRY_LABEL = ARCHIVE_ENTRY_LABEL;
  root.markCodeArchived = markCodeArchived;
  root.codeArchiveErrorText = codeArchiveErrorText;
  root.archiveWholeCode = archiveWholeCode;
  root.restoreWholeCode = restoreWholeCode;
  root.canArchiveKind = canArchiveKind;
  root.canUseArchiveRow = canUseArchiveRow;
  root.canArchiveRow = canArchiveRow;
  root.cleanArchiveReason = cleanArchiveReason;
  root.archiveKindLabel = archiveKindLabel;
  root.linkedTransferOf = linkedTransferOf;
  root.archiveFactLine = archiveFactLine;
  root.composeArchiveReason = composeArchiveReason;
  root.archiveNoteInput = archiveNoteInput;
  root.archiveReasonInput = archiveReasonInput;
  root.archiveWritesPending = archiveWritesPending;
  root.writeArchiveTransition = writeArchiveTransition;
  root.operationalArchiveShown = operationalArchiveShown;
  root.bindOpenListSwitches = bindOpenListSwitches;
  root.renderOperationalArchives = renderOperationalArchives;
  root.archiveRecord = archiveRecord;
  root.archiveSingleRowLegacy = archiveSingleRowLegacy;
})(window);
