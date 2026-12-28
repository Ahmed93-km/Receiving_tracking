/* ===== admin-archive.js =====
   الأرشيف والحذف: استرجاع المؤرشف، اختيار صفوف، وحذف الكود كله

   جزء من admin-panel.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('admin-archive.js', 'admin');

function canRestoreArchived(entry) {
      const policy = entry && Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      if (!policy || !(isActiveAdmin() || policy.restore.some((key) => hasPerm(key)))) return false;
      const row = state[policy.collection].find((item) => sameId(item.id, entry.rawId));
      return canUseArchiveRow(policy, row, false);
    }

window.restoreArchived = function (idx) { restoreWholeCode(state.archivedItems[idx]); };

function restoreArchiveEntry(entry) {
      restoreWholeCode(entry);
      return;
    }

/* v63 — إخراج سطر واحد: مش مستخدمة بعد قاعدة «الكود كله»، ومحفوظة كمرجع. */
    function restoreSingleRowLegacy(entry) {
      if (!entry) return;
      if (!canRestoreArchived(entry)) { showToast("ليست لديك صلاحية إخراج هذا السجل من الأرشيف"); return; }
      const policy = Object.values(ARCHIVE_UI_POLICY).find((rule) => rule.table === entry.table);
      const item = state[policy.collection].find((x) => sameId(x.id, entry.rawId));
      const pendingKey = entry.table + ":" + entry.rawId;
      if (!item || !item.archived || archiveWritesPending.has(pendingKey)) return;
      if (entry.table === "branch_dispatches" && item.hasRestoreMetadata === false) {
        showToast("إخراج الإنزال يحتاج ترحيل الأرشيف v46 لحفظ السبب. لم يتغيّر السجل.");
        return;
      }
      const kind = Object.keys(ARCHIVE_UI_POLICY).find((key) => ARCHIVE_UI_POLICY[key].table === entry.table) || "";
      const note = archiveNoteInput(true);
      if (note === null) return;
      const reason = composeArchiveReason(kind, item, note, true);
      const user = getCurrentUser();
      const now = nowIso();
      // أعمدة الإخراج على transfer_errors وbranch_dispatches يضيفها سكربت v45 قبل استخدام الواجهة.
      const patch = { is_archived: false, unarchive_reason: reason, unarchived_at: now,
        unarchived_by: user.id || null, updated_by: user.id || null, updated_at: now };
      const screen = activeScreen;
      showWriteIssue(screen, "");
      archiveWritesPending.add(pendingKey);
      enqueueWrite("إخراج السجل من الأرشيف " + entry.ref, async () => {
        try {
          await writeArchiveTransition(policy, entry.rawId, patch);
          item.archived = false;
          item.archiveReason = "";
          item.unarchiveReason = reason;
          item.unarchivedAt = now;
          item.unarchivedByName = user.fullName;
          /* v69 — اتشال سطر المراجعة: أعمدة الإخراج على الصف + حدث UNARCHIVED
             اللي بيكتبه تريجر الجدول نفسه. */
          state.archivedItems = buildArchiveList();
          saveState(); renderAll(); showToast("تم إخراج السجل من الأرشيف");
        } catch (error) { showWriteIssue(screen, writeIssueText("إخراج السجل من الأرشيف",error)); }
        finally { archiveWritesPending.delete(pendingKey); }
      });
    }

/* v66 — حذف كود مؤرشف بقى حذف الكود كله في كتابة واحدة مؤكدة: التحويل وسطوره
       (أخطاء، علاقات، استثناءات، إنزال) وحركات تاريخه. قبل كده كان بيشيل صف التحويل
       لوحده ويسيب باقي السطور معلقة على تحويل مش موجود. */
    const CODE_CHILD_DELETES = [
      ["transfer_errors", "acc_n"],
      ["relations_cases", "barcode_full"],
      ["transfer_exceptions", "barcode_full"],
      ["branch_dispatches", "barcode_full"],
      ["transfer_lifecycle_events", "barcode_full"]
    ];

/* ============================================================
       v233 — حذف نهائي من الأرشيف: تأكيد واحد بس (موافق / إلغاء)، من غير
       كتابة كلمة «حذف» ولا خانة سبب. النافذة موحّدة (js/screens/confirm-dialog.js)
       وبتستخدمها كل مسارات الحذف من الأرشيف، فردي أو متعدد.
       ============================================================ */
    function archiveAsk(options) {
      if (typeof window.alfaConfirm === "function") return window.alfaConfirm(options);
      const text = String((options && options.text) || "");
      return Promise.resolve(typeof window.confirm === "function" ? window.confirm(text) : false);
    }

/* التحديد المتعدد: المفتاح table:rawId مش ترتيب الصف، فمايتأثرش بالترتيب
       ولا بإعادة الرسم، وبيتفضّى لما السجل يختفي من القايمة. */
    const archivePicked = new Set();

function archiveKeyOf(entry) {
      const table = String((entry && entry.table) || "");
      const id = (entry && entry.rawId == null) ? "" : String(entry.rawId);
      return table + ":" + id;
    }

function archiveCanDelete(entry) {
      /* v233 — السطور المؤرشفة لوحدها (orphan) بقت تتحذف كمان، بكودها وبزرار
         حذف نهائي. اللي ماينفعش يتحدد هو السجل اللي مالوش معرّف في القاعدة. */
      if (!entry || entry.rawId == null) return false;
      return Boolean(isActiveAdmin() || hasPerm("archive.delete"));
    }

function archivePickPrune() {
      const live = new Set((state.archivedItems || []).map(archiveKeyOf));
      Array.from(archivePicked).forEach(function (k) { if (!live.has(k)) archivePicked.delete(k); });
    }

function archivePickedEntries() {
      archivePickPrune();
      return (state.archivedItems || []).filter(function (a) { return archivePicked.has(archiveKeyOf(a)); });
    }

function archiveSyncPickBar() {
      archivePickPrune();
      const n = archivePicked.size;
      const btn = document.getElementById("btnArchiveDeleteSelected");
      if (btn) {
        btn.textContent = "حذف المحدد (" + n + ")";
        btn.disabled = n === 0;
      }
      const all = document.getElementById("archivePickAll");
      if (all) {
        const list = (state.archivedItems || []).filter(archiveCanDelete);
        const picked = list.filter(function (a) { return archivePicked.has(archiveKeyOf(a)); }).length;
        all.checked = list.length > 0 && picked === list.length;
        all.indeterminate = picked > 0 && picked < list.length;
        all.disabled = list.length === 0;
      }
    }

root.archivePickedKeys = function () { return Array.from(archivePicked); };

root.archiveIsPicked = function (key) { return archivePicked.has(String(key || "")); };

root.archiveClearPicked = function () { archivePicked.clear(); archiveSyncPickBar(); };

window.archiveTogglePick = function (el) {
      if (!el) return;
      const key = String(el.dataset.archiveKey || "");
      if (!key) return;
      if (el.checked) archivePicked.add(key); else archivePicked.delete(key);
      archiveSyncPickBar();
    };

window.archiveToggleAll = function (el) {
      const list = (state.archivedItems || []).filter(archiveCanDelete);
      if (el && el.checked) list.forEach(function (a) { archivePicked.add(archiveKeyOf(a)); });
      else list.forEach(function (a) { archivePicked.delete(archiveKeyOf(a)); });
      try { renderAdminPanels(); } catch (e) { archiveSyncPickBar(); }
    };

async function deleteArchivedCodeWork(entry) {
      const code = String(entry.ref || "");
      const transferId = entry.rawId;
      if (!code || transferId == null) throw new Error("الكود غير معروف — مفيش حذف");
      for (const pair of CODE_CHILD_DELETES) {
        await dbDeleteWhere(pair[0], pair[1], [code]);
      }
      await dbDeleteIds("transfers", [transferId]);
      stateStore.update("archive.transferDeleted", function () {
        state.transfers = state.transfers.filter(x => !sameId(x.id, transferId));
        state.errors = state.errors.filter(x => String(x.accN || "") !== code);
        state.relationsCases = state.relationsCases.filter(x => String(x.barcode || "") !== code);
        state.exceptions = state.exceptions.filter(x => String(x.barcode || "") !== code);
        state.dispatches = state.dispatches.filter(x => String(x.barcode || "") !== code);
        state.lifecycle = state.lifecycle.filter(x => String(x.barcode || "") !== code);
      });
      addAuditLog("الأرشيف", "حذف نهائي من الأرشيف", code, "-");
    }

async function deleteArchivedRowWork(entry) {
      const id = entry.rawId;
      if (id == null) throw new Error("السجل غير معروف — مفيش حذف");
      await dbDeleteIds(entry.table, [id]);
      if (entry.table === "transfer_errors") state.errors = state.errors.filter(x => !sameId(x.id, id));
      else if (entry.table === "relations_cases") state.relationsCases = state.relationsCases.filter(x => !sameId(x.id, id));
      else if (entry.table === "transfer_exceptions") state.exceptions = state.exceptions.filter(x => !sameId(x.id, id));
      else if (entry.table === "branch_dispatches") state.dispatches = state.dispatches.filter(x => !sameId(x.id, id));
      addAuditLog("الأرشيف", "حذف نهائي من الأرشيف", entry.ref, "-");
    }

/* الحذف بيمشي في طابور الكتابة زي باقي البرنامج، وبيرجع true لو نجح.
       أخطاء القاعدة بتتعرض من الطابور نفسه (showWriteIssue + تقرير الأعطال). */
    function deleteArchivedEntry(entry) {
      return new Promise(function (resolve) {
        let ok = false;
        enqueueWrite("حذف نهائي من الأرشيف " + (entry.ref || ""), async function () {
          try {
            if (entry.table === "transfers") await deleteArchivedCodeWork(entry);
            else await deleteArchivedRowWork(entry);
            ok = true;
          } finally {
            resolve(ok);
          }
        });
      });
    }

async function archiveDeleteAfterConfirm(entries) {
      let done = 0;
      for (const entry of entries) {
        const ok = await deleteArchivedEntry(entry);
        if (ok) done += 1;
      }
      state.archivedItems = buildArchiveList();
      entries.forEach(function (e) { archivePicked.delete(archiveKeyOf(e)); });
      saveState(); renderAll();
      archiveSyncPickBar();
      if (done === entries.length) {
        showToast(entries.length === 1 ? "اتحذف نهائي من الأرشيف" : ("اتحذف " + done + " سجل من الأرشيف"));
      } else if (done) {
        showToast("اتحذف " + done + " من " + entries.length + " — الباقي فشل، راجع رسالة الخطأ");
      } else {
        showToast("مفيش حاجة اتحذفت — راجع رسالة الخطأ");
      }
      return done;
    }

function archiveConfirmText(entries) {
      const codes = entries.map(function (e) { return String(e.ref || "-"); });
      const head = entries.length === 1
        ? ("هيتم حذف «" + codes[0] + "» نهائي من الأرشيف")
        : ("هيتم حذف " + entries.length + " سجل نهائي من الأرشيف:\n" + codes.slice(0, 8).join(" · ") + (codes.length > 8 ? " … وغيرهم" : ""));
      const extra = (entries.length === 1 && entries[0].withRows) ? ("\nمع سطوره المرتبطة: " + entries[0].withRows) : "";
      return head + extra + "\nالحذف نهائي ومش هينفع يترجع.";
    }

window.deleteArchived = async function (idx) {
      if (!isActiveAdmin() && !hasPerm("archive.delete")) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const entry = state.archivedItems[idx];
      if (!entry) return;
      if (!archiveCanDelete(entry)) { showToast("السجل ده مالوش معرّف في القاعدة — مفيش حذف"); return; }
      const ok = await archiveAsk({
        title: "حذف نهائي من الأرشيف",
        badge: String(entry.ref || ""),
        text: archiveConfirmText([entry]),
        okText: "موافق — احذف"
      });
      if (!ok) return;
      await archiveDeleteAfterConfirm([entry]);
    };

window.archiveDeleteSelected = async function () {
      if (!isActiveAdmin() && !hasPerm("archive.delete")) { showToast("الحذف من الأرشيف متاح لمدير النظام أو صاحب الصلاحية فقط"); return; }
      const picked = archivePickedEntries();
      if (!picked.length) { showToast("مفيش سجلات محددة"); return; }
      /* كلهم أو مفيش: لو سجل واحد مش مسموح، العملية كلها بتتلغي وبنسمّيه */
      const blocked = picked.filter(function (a) { return !archiveCanDelete(a); });
      if (blocked.length) {
        const names = blocked.slice(0, 5).map(function (a) { return String(a.ref || "-"); }).join(" · ");
        showToast("مش هينفع تحذف: " + names + (blocked.length > 5 ? " وغيرهم" : "") + " — العملية اتلغت كلها، شيلهم من التحديد وجرّب تاني");
        return;
      }
      const ok = await archiveAsk({
        title: "حذف نهائي من الأرشيف",
        badge: picked.length + " سجل",
        text: archiveConfirmText(picked),
        okText: "موافق — احذف " + picked.length
      });
      if (!ok) return;
      await archiveDeleteAfterConfirm(picked);
    };

  /* الأسماء اللي بره الملف بينادي عليها */
  root.canRestoreArchived = canRestoreArchived;
  root.restoreArchiveEntry = restoreArchiveEntry;
  root.restoreSingleRowLegacy = restoreSingleRowLegacy;
  root.CODE_CHILD_DELETES = CODE_CHILD_DELETES;
  root.archiveAsk = archiveAsk;
  root.archivePicked = archivePicked;
  root.archiveKeyOf = archiveKeyOf;
  root.archiveCanDelete = archiveCanDelete;
  root.archivePickPrune = archivePickPrune;
  root.archivePickedEntries = archivePickedEntries;
  root.archiveSyncPickBar = archiveSyncPickBar;
  root.deleteArchivedCodeWork = deleteArchivedCodeWork;
  root.deleteArchivedRowWork = deleteArchivedRowWork;
  root.deleteArchivedEntry = deleteArchivedEntry;
  root.archiveDeleteAfterConfirm = archiveDeleteAfterConfirm;
  root.archiveConfirmText = archiveConfirmText;
})(window);
