/* ===== admin-lookups.js =====
   القوايم المرجعية: قراءة وكتابة القوايم المحفوظة (الفروع والشركات وغيرها)

   جزء من admin-panel.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('admin-lookups.js', 'admin');

function syncBranchLookupFields(){
      const isBranch=document.getElementById("lookupTypeSelect").value==="branch";
      document.getElementById("branchCodeField").style.display=isBranch?"flex":"none";
      document.getElementById("lookupValueInput").placeholder=isBranch?"اكتب اسم الفرع...":"اكتب الاسم أو نوع الخطأ...";
      document.querySelectorAll(".lookup-template-link").forEach(a => a.style.display = a.dataset.templateType === document.getElementById("lookupImportType").value ? "inline-flex" : "none");
    }

function normalizeHeader(v){return String(v||"").trim().toLowerCase().replace(/\s+/g,"_");}

function lookupSpec(type, value) {
      const id = uuid();
      if (type === "mistake") return { table: "error_catalog", row: { id, mistake_title: value, is_active: true }, idMap: "mistakes" };
      if (type === "relations_rep") return { table: "relations_reps", row: { id, rep_name: value, is_active: true }, idMap: "relationsReps" };
      if (type === "contract") return { table: "contracts", row: { id, contract_name: value, is_active: true }, idMap: "contracts" };
      if (type === "authority") return { table: "exception_authorities", row: { id, person_name: value, is_active: true }, idMap: "authorities" };
      return null;
    }

/* كتابة القوائم المرجعية: error_catalog تقبل errors.manage_types أو المدير،
       أما branches / contracts / relations_reps / exception_authorities فلا تقبل
       إلا is_active_admin() لأن lookups.manage غير موجود في جدول permissions. */
    function canWriteLookup(type) {
      if (isActiveAdmin()) return true;
      if (type === "mistake") return hasPerm("errors.manage_types");
      return false;
    }

function publishSavedLookup(spec, saved) {
      if (spec.table === "branches") {
        /* v155 — نفس الكود ما يتكررش: لو موجود (زي القايمة المضمنة) بيتحدّث اسمه */
        const at = BRANCHES.findIndex(function (b) { return String(b.code) === String(spec.row.branch_code); });
        const entry = { code: spec.row.branch_code, name: spec.row.branch_name, id: saved.id };
        if (at >= 0) BRANCHES[at] = entry; else BRANCHES.push(entry);
        stateStore.update("admin.branchSaved", function () { state.branches = BRANCHES; });
        syncParserBranches();
      } else {
        const val = spec.value;
        const arr = state.lookups[spec.idMap];
        if (arr && !arr.includes(val)) arr.push(val);
        lookupIds[spec.idMap][val] = saved.id;
      }
    }

root.pendingLookupCreates = new Set();

  /* الأسماء اللي بره الملف بينادي عليها */
  root.syncBranchLookupFields = syncBranchLookupFields;
  root.normalizeHeader = normalizeHeader;
  root.lookupSpec = lookupSpec;
  root.canWriteLookup = canWriteLookup;
  root.publishSavedLookup = publishSavedLookup;
  root.pendingLookupCreates = pendingLookupCreates;
})(window);
