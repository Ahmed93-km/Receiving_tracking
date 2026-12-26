/* ===== v216 — اسم مسؤول العلاقات العامة والقوائم المرجعية =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 7503–7913 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل relations. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('lookups-relations-rep.js', 'relations');

    /* ============================================================
       v82 — اسم مسؤول العلاقات العامة: كتابة أو اختيار.
       اللي بيكتبه بيتسجل زي ما هو، ومفيش تحويل تلقائي لاسم تاني إلا لو
       نفس الاسم باختلاف الهمزات/التاء المربوطة/المسافات — وقتها بنستخدم
       صيغة القائمة الموجودة عشان مايتعملش سطرين لنفس الشخص.
       ============================================================ */
    function resolveRelationsRepName(value) {
      const raw = String(value || "").trim();
      if (!raw) return "";
      const list = (state.lookups && state.lookups.relationsReps) || [];
      const exact = list.find((r) => String(r).trim() === raw);
      if (exact) return exact;
      const norm = normalizeLookupText(raw);
      const same = list.find((r) => normalizeLookupText(r) === norm);
      if (same) return same;
      return raw;
    }
    function relationsRepHintFor(value) {
      const raw = String(value || "").trim();
      const list = (state.lookups && state.lookups.relationsReps) || [];
      if (!raw) return "";
      if (list.some((r) => String(r).trim() === raw)) return "من قائمة المسؤولين المسجلين.";
      const norm = normalizeLookupText(raw);
      const same = list.find((r) => normalizeLookupText(r) === norm);
      if (same) return "الاسم ده مسجل بصيغة «" + same + "» — هيتسجل بالصيغة المسجلة.";
      let best = null, bestScore = 0;
      list.forEach((r) => { const score = lookupSimilarity(raw, r); if (score > bestScore) { bestScore = score; best = r; } });
      if (best && bestScore >= 0.85 && norm.length >= 4) {
        return "قريب من «" + best + "» — لو هو، اختاره من الاقتراحات عشان مايتعملش اسم تاني.";
      }
      return "اسم جديد: هيتسجل زي ما كتبته، ومش هيتضاف لقائمة المسؤولين لوحده.";
    }
    function updateRelationsRepHint(id) {
      const field = document.getElementById(id);
      const hint = document.getElementById(id + "Hint");
      if (!field || !hint) return;
      const text = relationsRepHintFor(field.value);
      hint.textContent = text || "";
      hint.hidden = !text;
    }
    /* القاعدة بترفض سطر العلاقات من غير رقم مسؤول: بنضيف الاسم للقائمة
       المرجعية مرة واحدة بنفس آلية لوحة الأدمن، وبنجرب الحفظ تاني. */
    function relationsRepLinkError(error) {
      const text = [error && error.code, error && error.message, error && error.details, error && error.hint].join(" ");
      return /rep_id/i.test(String(text)) && /23502|23503|null value|foreign key|violates/i.test(String(text));
    }
    async function insertRelationsCaseWithRep(row) {
      try {
        return await dbInsert("relations_cases", row);
      } catch (error) {
        const repName = String((row && row.rep_name) || "").trim();
        if (!repName || !relationsRepLinkError(error) || !canWriteLookup("relations_rep")) throw error;
        const spec = lookupSpec("relations_rep", repName);
        const savedRep = await dbInsert(spec.table, spec.row);
        spec.value = repName;
        publishSavedLookup(spec, savedRep);
        addAuditLog("الإدارة", "إضافة مسؤول علاقات من شاشة الاستلام", "-", repName);
        row.rep_id = savedRep.id;
        return await dbInsert("relations_cases", row);
      }
    }

    /* نفس آلية لوحة الأدمن: نفس الجدول، نفس الصلاحية، ونفس سطر المراجعة. */
    function addMistakeToList(value) {
      return new Promise((resolve, reject) => {
        const spec = lookupSpec("mistake", value);
        if (!spec) { reject(new Error("نوع القائمة غير معروف")); return; }
        spec.value = value;
        const key = "mistake:" + value;
        if (pendingLookupCreates.has(key)) { resolve(null); return; }
        pendingLookupCreates.add(key);
        enqueueWrite("إضافة نوع خطأ للقائمة المرجعية", async () => {
          try {
            const saved = await dbInsert(spec.table, spec.row);
            publishSavedLookup(spec, saved);
            addAuditLog("الإدارة", "إضافة عنصر للقائمة", "-", value);
            saveState(); renderAll();
            resolve(saved);
          } catch (error) {
            reject(error);
            throw error;
          } finally { pendingLookupCreates.delete(key); }
        });
      });
    }
    async function importLookupExcel(){
      const importType=document.getElementById("lookupImportType").value;
      if(!canWriteLookup(importType)){showToast("ليس لديك صلاحية استيراد عناصر لهذه القائمة");return;}
      if(typeof XLSX==="undefined"){showToast("تعذر تشغيل قارئ Excel. تحقق من الاتصال ثم أعد المحاولة");return;}
      const file=document.getElementById("lookupExcelFile").files[0], type=document.getElementById("lookupImportType").value;
      if(!file){showToast("اختر ملف Excel أولًا");return;}
      try{
        const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:""});
        if(!rows.length){showToast("ملف Excel لا يحتوي على بيانات");return;}
        const pending=[], staged=new Set(), results=[];
        const pushResult = function (line, code, value, status) {
          const rec = { line: line, code: String(code || ""), value: String(value || ""), status: status };
          results.push(rec); return rec;
        };
        for (let i=0; i<rows.length; i++) {
          const raw=rows[i], n={}; Object.keys(raw).forEach(k=>n[normalizeHeader(k)]=String(raw[k]).trim());
          const line = i + 2;
          /* v154 — كل صف له سطر نتيجة، حتى الفاضي — مفيش صف يختفي بسكوت */
          const blank = Object.keys(raw).every(function (k) { return String(raw[k] == null ? "" : raw[k]).trim() === ""; });
          if (blank) { pushResult(line, "", "", "صف فاضي"); continue; }
          let spec, key;
          if (type === "branch") {
            const code=n['كود_الفرع']||n['branch_code']||n['code'], name=n['اسم_الفرع']||n['branch_name']||n['name'];
            key = "branch:" + code;
            if (!/^[1-9]\d{0,2}$/.test(String(code||"")) || !name) { pushResult(line, code, name, "كود غير صالح"); continue; }
            /* v155 — المقارنة مع جدول الفروع نفسه مش مع القايمة المضمنة:
               القايمة المضمنة كانت بتمنع استيراد كود موجود فيها باسم مؤقت. */
            const tableRow = lookupAdminList("branch").find(x => String(x.code) === String(code));
            if (tableRow && tableRow.active && String(tableRow.value || "").trim() === String(name).trim()) {
              pushResult(line, code, name, "موجود بالفعل"); continue;
            }
            if (tableRow && !tableRow.active) {
              spec = { table:"branches", restoreId: tableRow.id, restoreItem: tableRow, newName: name, lookupType: "branch", value: name, code: String(code) };
            } else if (tableRow) {
              spec = { table:"branches", renameId: tableRow.id, renameItem: tableRow, lookupType: "branch", value: name, code: String(code) };
            } else {
              spec = { table:"branches", row:{id:uuid(),branch_code:code,branch_name:name,is_active:true}, lookupType: "branch", value: name, code: String(code) };
            }
          } else {
            const value=n['القيمة']||n['value']||n['الاسم']||n['name']||n['الخطأ']||n['mistake'];
            if (!value) { pushResult(line, "", "", "صف فاضي"); continue; }
            spec=lookupSpec(type,value);
            if (!spec) { pushResult(line, "", value, "كود غير صالح"); continue; }
            spec.value=value; key=type+":"+value; spec.lookupType=type;
            /* v155 — القيمة موجودة في الجدول نفسه؟ غير كده بتتضاف. */
            const tableRow = lookupAdminList(type).find(x => x.value === value);
            if (tableRow && tableRow.active) { pushResult(line, "", value, "موجود بالفعل"); continue; }
            if (tableRow) { spec.restoreId = tableRow.id; spec.restoreItem = tableRow; }
          }
          if (staged.has(key) || pendingLookupCreates.has(key)) { pushResult(line, spec.code||"", spec.value||"", "مكرر في الملف"); continue; }
          staged.add(key);
          const rec = pushResult(line, spec.code || "", spec.value || "", spec.restoreId ? "معطّل ورجعناه" : "قيد الحفظ");
          spec.resultRef = rec;
          pending.push({spec,line});
        }
        if (!pending.length) { showImportResults(type, results, file.name); showToast("مفيش صفوف صالحة للاستيراد"); return; }
        showWriteIssue("admin", "");
        staged.forEach(key => pendingLookupCreates.add(key));
        const button=document.getElementById("btnImportLookupExcel"); button.disabled=true;
        enqueueWrite("استيراد Excel", async () => {
          try {
            let confirmed=0; let restored=0; let failures=[];
            /* v226 — الاستيراد كله في معاملة واحدة: إدخال + تعديل + إرجاع */
            try {
              const ops = pending.map(function (x) {
                if (x.spec.renameId) return { table: x.spec.table, action: "rename", id: x.spec.renameId, value: x.spec.value };
                if (x.spec.restoreId) return { table: x.spec.table, action: "restore", id: x.spec.restoreId, new_name: x.spec.newName || null };
                return { table: x.spec.table, action: "insert", row: x.spec.row };
              });
              const atomicRes = await window.AlfaAtomic.call("lookupImport", {
                p_idem: window.AlfaAtomic.keyFor("lookupImport:" + file.name + ":" + pending.length),
                p_ops: ops
              });
              if (atomicRes.ok && atomicRes.data) {
                const ids = Array.isArray(atomicRes.data.ids) ? atomicRes.data.ids : [];
                let k = 0;
                pending.forEach(function (x) {
                  if (x.spec.renameId) {
                    if (x.spec.renameItem) x.spec.renameItem.value = x.spec.value;
                    const live = (BRANCHES || []).find(function (b) { return String(b.code) === String(x.spec.code); });
                    if (live) live.name = x.spec.value;
                    confirmed++;
                  } else if (x.spec.restoreId) {
                    if (x.spec.restoreItem) {
                      x.spec.restoreItem.active = true;
                      if (x.spec.table === "branches" && x.spec.newName) x.spec.restoreItem.value = x.spec.newName;
                      applyLookupActiveLocally(x.spec.lookupType, x.spec.restoreItem);
                    }
                    restored++;
                  } else {
                    publishSavedLookup(x.spec, { id: ids[k] });
                    lookupAdminList(x.spec.lookupType).push({ id: ids[k] || x.spec.row.id, value: x.spec.value, code: x.spec.code || "", active: true });
                    confirmed++;
                  }
                  if (x.spec.resultRef) x.spec.resultRef.status = "تم";
                  k++;
                });
                window.AlfaAtomic.clearKey("lookupImport:" + file.name + ":" + pending.length);
                addAuditLog("الإدارة", "استيراد Excel: " + confirmed + " سجل" + (restored ? " + " + restored + " مُرجّع" : ""), "-", file.name);
                saveState(); renderAll(); showImportResults(type, results, file.name);
                showToast("اتحفظ " + confirmed + " سجل" + (restored ? "، ورجّعنا " + restored : "") + " — العملية كلها في معاملة واحدة");
                return;
              }
              if (atomicRes.missing) showToast(window.AlfaAtomic.missingText("lookupImport"));
            } catch (atomicError) {
              pending.forEach(function (x) { if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; });
              showImportResults(type, results, file.name);
              showToast("مفيش أي صف اتحفظ — " + pgErrorText(atomicError));
              return;
            }
            const byTable=Object.groupBy ? Object.groupBy(pending,x=>x.spec.table) : pending.reduce((o,x)=>{(o[x.spec.table] ||= []).push(x);return o;},{});
            for (const [table, batch] of Object.entries(byTable)) {
              const renames = batch.filter(x => x.spec.renameId);
              const inserts = batch.filter(x => !x.spec.restoreId && !x.spec.renameId);
              const restores = batch.filter(x => x.spec.restoreId);
              for (const x of renames) {
                try {
                  await dbUpdate(table, x.spec.renameId, { branch_name: x.spec.value, updated_at: nowIso() });
                  if (x.spec.renameItem) x.spec.renameItem.value = x.spec.value;
                  const live = (BRANCHES || []).find(function (b) { return String(b.code) === String(x.spec.code); });
                  if (live) live.name = x.spec.value;
                  if (x.spec.resultRef) x.spec.resultRef.status = "تم";
                  confirmed++;
                } catch (error) { failures.push(pgErrorText(error)); if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }
              }
              if (inserts.length) {
              try {
                // Returns one confirmed ID per submitted row, in the response order.
                const saved=await dbInsertMany(table,inserts.map(x=>x.spec.row));
                inserts.forEach((x,i)=>{
                  publishSavedLookup(x.spec,saved[i]);
                  lookupAdminList(x.spec.lookupType).push({ id: (saved[i]&&saved[i].id) || x.spec.row.id, value: x.spec.value, code: x.spec.code || "", active: true });
                  if (x.spec.resultRef) x.spec.resultRef.status = "تم";
                });
                confirmed+=saved.length;
              } catch (error) { failures.push(pgErrorText(error)); inserts.forEach(x=>{ if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }); }
              }
              for (const x of restores) {
                try {
                  const patch = { is_active: true, updated_at: nowIso() };
                  if (table === "branches" && x.spec.newName) patch.branch_name = x.spec.newName;
                  await dbUpdate(table, x.spec.restoreId, patch);
                  if (x.spec.restoreItem) {
                    x.spec.restoreItem.active = true;
                    if (table === "branches" && x.spec.newName) x.spec.restoreItem.value = x.spec.newName;
                    applyLookupActiveLocally(x.spec.lookupType, x.spec.restoreItem);
                  }
                  restored++;
                } catch (error) { failures.push(pgErrorText(error)); if (x.spec.resultRef) x.spec.resultRef.status = "فشل الحفظ"; }
              }
            }
            if (confirmed || restored) addAuditLog("الإدارة",`استيراد Excel: ${confirmed} سجل` + (restored ? ` + ${restored} مُرجّع` : ""),"-",file.name);
            saveState(); renderAll();
            showImportResults(type, results, file.name);
            const rejectedCount = results.filter(function (r) { return r.status !== "تم" && r.status !== "معطّل ورجعناه"; }).length;
            const note=`اتأكد حفظ ${confirmed} سجل` + (restored ? `، ورجّعنا ${restored} عنصر كان معطّل` : "") + (rejectedCount ? `، وتخطينا ${rejectedCount} صف — التفاصيل في «نتيجة الاستيراد» تحت` : "");
            if (failures.length) {
              const problem = new Error("تعذر تأكيد بقية الاستيراد. حدّث القوائم قبل التكرار. " + failures[0]);
              showWriteIssue("admin", writeIssueText("استيراد Excel", problem));
              reportDbError(note, problem);
            }
            else showToast(note);
          } finally { button.disabled=false; staged.forEach(key=>pendingLookupCreates.delete(key)); }
        });
      }catch(e){showToast("تعذر قراءة ملف Excel. استخدم النموذج المخصص دون تغيير أسماء الأعمدة");}
    }


    /* v154 — نتيجة الاستيراد صف صف، بتفضل على الشاشة لحد ما تتقفل */
    let lastImportResult = null;
    const IMPORT_STATUS_CLASS = { "تم": "b-green", "معطّل ورجعناه": "b-blue", "موجود بالفعل": "b-amber", "مكرر في الملف": "b-amber", "كود غير صالح": "b-red", "صف فاضي": "b-gray", "فشل الحفظ": "b-red" };
    function renderImportResults() {
      const card = document.getElementById("importResultCard");
      const body = document.getElementById("importResultBody");
      const note = document.getElementById("importResultNote");
      if (!card || !body) return;
      if (!lastImportResult) { card.style.display = "none"; return; }
      const r = lastImportResult;
      card.style.display = "";
      const counts = {};
      r.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
      if (note) note.textContent = "الملف: " + r.file + " · القائمة: " + (LOOKUP_LABELS[r.type] || r.type) + " · " +
        Object.keys(counts).map(function (k) { return k + ": " + counts[k]; }).join(" · ");
      body.innerHTML = r.rows.map(function (x) {
        const cls = IMPORT_STATUS_CLASS[x.status] || "b-gray";
        return `<tr><td>${x.line}</td><td>${escapeHtml(x.code || "-")}</td><td>${escapeHtml(x.value || "-")}</td><td><span class="badge ${cls}">${escapeHtml(x.status)}</span></td></tr>`;
      }).join("") || `<tr><td colspan="4" style="text-align:center;color:var(--muted);">مفيش صفوف في الملف</td></tr>`;
    }
    function showImportResults(type, rows, fileName) {
      lastImportResult = { type: type, file: fileName || "-", rows: rows || [], at: nowFormatted() };
      renderImportResults();
    }
    window.closeImportResults = guard(function () {
      lastImportResult = null;
      renderImportResults();
    });
    window.copyImportResults = guard(function () {
      if (!lastImportResult) { showToast("مفيش نتيجة استيراد على الشاشة"); return; }
      const lines = ["صف الشيت\tالكود\tالقيمة\tالنتيجة"];
      lastImportResult.rows.forEach(function (x) {
        lines.push([x.line, x.code || "-", x.value || "-", x.status].join("\t"));
      });
      const text = "نتيجة استيراد " + lastImportResult.file + " — " + (LOOKUP_LABELS[lastImportResult.type] || lastImportResult.type) + "\n" + lines.join("\n");
      const done = function () { showToast("اتنسخت نتيجة الاستيراد"); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopyImport(text, done); });
          return;
        }
      } catch (e) {}
      fallbackCopyImport(text, done);
    });
    function fallbackCopyImport(text, done) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) done(); else showToast("مش قادر أنسخ — حدد النص من اللوحة وانسخه");
      } catch (e) { showToast("مش قادر أنسخ — حدد النص من اللوحة وانسخه"); }
    }

    /* v153 — تعطيل/تفعيل عنصر في القوائم المرجعية (تعطيل ناعم: is_active=false) */
    const LOOKUP_TABLES = { branch: "branches", mistake: "error_catalog", relations_rep: "relations_reps", contract: "contracts", authority: "exception_authorities" };
    const LOOKUP_LABELS = { branch: "الفرع", mistake: "نوع الخطأ", relations_rep: "مسؤول العلاقات", contract: "الشركة", authority: "مانح الاستثناء" };
    const LOOKUP_IDMAP = { mistake: "mistakes", relations_rep: "relationsReps", contract: "contracts", authority: "authorities" };
    function lookupAdminList(type) {
      return (state.lookupAdmin && state.lookupAdmin[type]) || [];
    }
    function renderLookupAdmin() {
      const body = document.getElementById("lookupAdminBody");
      if (!body) return;
      const type = (document.getElementById("lookupManageType") || {}).value || "branch";
      const showDisabled = Boolean((document.getElementById("lookupShowDisabled") || {}).checked);
      /* v239 — القائمة الكاملة مش بتتعرض: بحث + تصدير بس */
      const term = String((document.getElementById("lookupAdminSearch") || {}).value || "").trim().toLowerCase();
      const wrapEl = document.getElementById("lookupAdminTableWrap");
      const hintEl = document.getElementById("lookupAdminHint");
      const countEl = document.getElementById("lookupAdminCount");
      const allItems = lookupAdminList(type);
      if (!term && !showDisabled) {
        body.innerHTML = "";
        if (wrapEl) wrapEl.style.display = "none";
        if (hintEl) {
          hintEl.style.display = "block";
          hintEl.textContent = "اكتب اسم العنصر أو رقمه عشان تظهر النتيجة، أو صدّر القائمة كلها إكسل. القائمة الكاملة مش بتتعرض على الشاشة.";
        }
        if (countEl) countEl.textContent = allItems.filter(function (x) { return x.active; }).length.toLocaleString("en-US") + " عنصر مفعّل في القائمة";
        return;
      }
      if (wrapEl) wrapEl.style.display = "";
      if (hintEl) hintEl.style.display = "none";
      const rows = allItems
        .filter(function (x) { return showDisabled || x.active; })
        .filter(function (x) {
          if (!term) return true;
          return String(x.value || "").toLowerCase().indexOf(term) !== -1
            || String(x.code || "").toLowerCase().indexOf(term) !== -1;
        })
        .slice()
        .sort(function (a, b) {
          const ac = String(a.code || ""), bc = String(b.code || "");
          if (ac !== bc) return ac.localeCompare(bc, "en", { numeric: true });
          return String(a.value || "").localeCompare(String(b.value || ""), "ar");
        });
      if (countEl) countEl.textContent = rows.length.toLocaleString("en-US") + " نتيجة";
      /* v239 — ترقيم ٢٠/٥٠/١٠٠ زي باقي الجداول */
      const pg = (window.AlfaPager && typeof window.AlfaPager.slice === "function")
        ? window.AlfaPager.slice("lookups", rows) : null;
      const pageRows = pg ? pg.rows : rows;
      if (pg) { try { window.AlfaPager.mount("lookups", body, pg); } catch (e) {} }
      body.innerHTML = pageRows.map(function (x) {
        const badge = x.active ? '<span class="badge b-green">مفعّل</span>' : '<span class="badge b-gray">معطّل</span>';
        const toggle = x.active
          ? `<button type="button" class="btn-warning" style="padding:4px 10px;font-size:11px;" data-onclick="toggleLookupActive('${type}','${escapeHtml(String(x.id))}',false)">تعطيل</button>`
          : `<button type="button" class="btn-accent" style="padding:4px 10px;font-size:11px;" data-onclick="toggleLookupActive('${type}','${escapeHtml(String(x.id))}',true)">تفعيل</button>`;
        const del = `<button type="button" class="btn-danger" style="padding:4px 10px;font-size:11px;margin-right:6px;" data-onclick="deleteLookupItem('${type}','${escapeHtml(String(x.id))}')">حذف</button>`;
        return `<tr><td>${escapeHtml(x.value || "-")}</td><td>${escapeHtml(x.code || "-")}</td><td>${badge}</td><td>${del}${toggle}</td></tr>`;
      }).join("") || `<tr><td colspan="4" style="text-align:center;color:var(--muted);">${showDisabled ? "مفيش عناصر في القائمة دي" : "مفيش عناصر مفعّلة — شوف «إظهار المعطّلة»"}</td></tr>`;
    }
    window.renderLookupAdmin = guard(renderLookupAdmin);

    /* v239 — تصدير القائمة المرجعية كاملة لإكسل (كل العناصر، المفعّلة والمعطّلة) */
    function exportLookupAdmin() {
      const type = (document.getElementById("lookupManageType") || {}).value || "branch";
      const sel = document.getElementById("lookupManageType");
      const label = sel && sel.options && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].textContent : "القوائم المرجعية";
      const rows = lookupAdminList(type).slice().sort(function (a, b) {
        const ac = String(a.code || ""), bc = String(b.code || "");
        if (ac !== bc) return ac.localeCompare(bc, "en", { numeric: true });
        return String(a.value || "").localeCompare(String(b.value || ""), "ar");
      });
      const esc = function (v) {
        return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      };
      const body = rows.map(function (x) {
        return "<tr><td>" + esc(x.value || "-") + "</td><td>" + esc(x.code || "-") + "</td><td>"
          + (x.active ? "مفعّل" : "معطّل") + "</td></tr>";
      }).join("");
      const html = '<html dir="rtl"><head><meta charset="utf-8"></head><body>'
        + '<h3 style="font-family:Cairo,Tahoma,sans-serif;color:#0f4c81;">' + esc(label) + " — " + rows.length + " عنصر</h3>"
        + '<table border="1" style="border-collapse:collapse;width:100%;font-family:Cairo,Tahoma,sans-serif;font-size:12px;">'
        + '<thead><tr><th style="background:#0f4c81;color:#fff;padding:8px;">القيمة</th>'
        + '<th style="background:#0f4c81;color:#fff;padding:8px;">الكود</th>'
        + '<th style="background:#0f4c81;color:#fff;padding:8px;">الحالة</th></tr></thead><tbody>'
        + body + "</tbody></table></body></html>";
      const name = "lookups-" + type + "-" + (typeof toCairoDateStr === "function" ? toCairoDateStr(new Date()) : new Date().toISOString().slice(0, 10)) + ".xls";
      try {
        if (window.reportExportEngine && typeof window.reportExportEngine.downloadFileBlob === "function") {
          window.reportExportEngine.downloadFileBlob(name, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
        } else {
          const blob = new Blob(["\uFEFF" + html], { type: "application/vnd.ms-excel;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = name; a.click();
          URL.revokeObjectURL(url);
        }
        if (typeof showToast === "function") showToast("اتصدّر " + rows.length + " عنصر");
      } catch (e) {
        if (typeof showToast === "function") showToast("تعذر التصدير: " + ((e && e.message) || e));
      }
    }
    window.exportLookupAdmin = guard(exportLookupAdmin);

    function syncParserBranches() {
      try {
        if (window.AlfaCodes && typeof window.AlfaCodes.setBranches === "function") {
          window.AlfaCodes.setBranches((BRANCHES || []).map(function (b) { return { code: b.code, name: b.name }; }));
        }
      } catch (e) { /* المحرّك مش محمّل: الشاشة بتقرا من BRANCHES على طول */ }
    }

    function applyLookupActiveLocally(type, item) {
      if (type === "branch") {
        const code = String(item.code);
        if (item.active) {
          if (!BRANCHES.some(function (b) { return String(b.code) === code; })) BRANCHES.push({ code: code, name: item.value, id: item.id });
        } else {
          BRANCHES = BRANCHES.filter(function (b) { return String(b.code) !== code; });
        }
        state.branches = BRANCHES.map(function (b) { return { code: b.code, name: b.name }; });
        syncParserBranches();
        return;
      }
      const idMap = LOOKUP_IDMAP[type];
      if (!idMap) return;
      const arr = state.lookups[idMap] || (state.lookups[idMap] = []);
      if (item.active) {
        if (arr.indexOf(item.value) === -1) arr.push(item.value);
        lookupIds[idMap][item.value] = item.id;
      } else {
        state.lookups[idMap] = arr.filter(function (v) { return v !== item.value; });
        delete lookupIds[idMap][item.value];
      }
    }

    /* v153 — حذف نهائي: بس للعنصر اللي مفيش حاجة بتشاور عليه. أي ارتباط = رفض
       برسالة بتقول إيه اللي بيستخدمه ونوجّهه للتعطيل. */
    function lookupReferences(type, item) {
      const code = String(item.code || "");
      const value = String(item.value || "");
      const T = { transfers: state.transfers || [], errors: state.errors || [], rels: state.relationsCases || [],
        exc: state.exceptions || [], dis: state.dispatches || [], life: state.lifecycle || [] };
      const same = function (a, b) { return String(a == null ? "" : a).trim() === String(b == null ? "" : b).trim(); };
      const parts = [];
      const add = function (label, n) { if (n) parts.push(n + " " + label); };
      if (type === "branch") {
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.branchCode, code) || same(t.branchName, value); }).length);
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.branchCode, code) || same(e.branch, value); }).length);
        add("ملف علاقات", T.rels.filter(function (r) { return same(r.branchCode, code) || same(r.branchName, value); }).length);
        add("حركة في تاريخ الكود", T.life.filter(function (e) { return same(e.branchCode, code) || same(e.branchName, value); }).length);
        add("سطر إنزال", T.dis.filter(function (d) { return same(d.originalBranchCode, code) || same(d.targetBranchCode, code) || same(d.originalBranchName, value) || same(d.targetBranchName, value); }).length);
      } else if (type === "contract") {
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.contract, value) || same(t.contractId, item.id); }).length);
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.contract, value) || same(e.contractId, item.id); }).length);
      } else if (type === "relations_rep") {
        add("ملف علاقات", T.rels.filter(function (r) { return same(r.repName, value) || same(r.repId, item.id); }).length);
        add("تحويل مسجل", T.transfers.filter(function (t) { return same(t.relationsRepName, value); }).length);
      } else if (type === "mistake") {
        add("سطر في سجل الأخطاء", T.errors.filter(function (e) { return same(e.mistake, value) || same(e.errorCatalogId, item.id); }).length);
      } else if (type === "authority") {
        add("استثناء مسجل", T.exc.filter(function (x) { return same(x.grantedBy, value); }).length);
      }
      return parts;
    }

    window.deleteLookupItem = function (type, id) {
      const table = LOOKUP_TABLES[type];
      if (!table) { showToast("نوع قائمة غير معروف"); return; }
      if (!isActiveAdmin()) { showToast("حذف عناصر القوائم متاح لمدير النظام النشط فقط."); return; }
      const item = lookupAdminList(type).find(function (x) { return sameId(x.id, id); });
      if (!item) { showToast("مش لاقي العنصر ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      const what = LOOKUP_LABELS[type] + " «" + item.value + "»" + (item.code ? " (" + item.code + ")" : "");
      const refs = lookupReferences(type, item);
      if (refs.length) {
        showToast("مينفعش يتحذف " + what + ": عليه " + refs.join(" و") + ". استخدم «تعطيل» — هيختفي من الاختيارات والسجلات القديمة بتفضل باسمه.");
        return;
      }
      if (!window.confirm("تحذف " + what + " نهائيًا؟ مفيش حاجة بتستخدمه، والحذف مش بيترجع (لو عايز ترجّعه بعدين استخدم «تعطيل» بدل الحذف).")) return;
      enqueueWrite("حذف " + what, async () => {
        try {
          await dbDeleteWhere(table, "id", [item.id]);
        } catch (error) {
          showWriteIssue("admin", writeIssueText("حذف " + what, error));
          return;
        }
        const list = state.lookupAdmin[type] || [];
        const at = list.findIndex(function (x) { return sameId(x.id, item.id); });
        if (at >= 0) list.splice(at, 1);
        item.active = false;
        applyLookupActiveLocally(type, item);
        addAuditLog("الإدارة", "حذف عنصر من القائمة", item.code || "-", item.value);
        saveState(); renderAll();
        showToast("تم حذف " + item.value + " من القائمة");
      });
    };

    window.toggleLookupActive = function (type, id, nextActive) {
      const table = LOOKUP_TABLES[type];
      if (!table) { showToast("نوع قائمة غير معروف"); return; }
      if (!isActiveAdmin()) { showToast("تعطيل أو تفعيل عناصر القوائم متاح لمدير النظام النشط فقط."); return; }
      const item = lookupAdminList(type).find(function (x) { return sameId(x.id, id); });
      if (!item) { showToast("مش لاقي العنصر ده في الصفحة. حدّث الصفحة وجرّب تاني"); return; }
      const what = LOOKUP_LABELS[type] + " «" + item.value + "»" + (item.code ? " (" + item.code + ")" : "");
      const question = nextActive
        ? "ترجّع " + what + " للقوائم المفعّلة؟"
        : "تعطّل " + what + "؟ هيختفي من كل الاختيارات، والسجلات القديمة اللي عليه بتفضل باسمه.";
      if (!window.confirm(question)) return;
      const now = nowIso();
      enqueueWrite((nextActive ? "تفعيل " : "تعطيل ") + what, async () => {
        try {
          await dbUpdate(table, item.id, { is_active: Boolean(nextActive), updated_at: now });
        } catch (error) {
          showWriteIssue("admin", writeIssueText((nextActive ? "تفعيل " : "تعطيل ") + what, error));
          return;
        }
        item.active = Boolean(nextActive);
        applyLookupActiveLocally(type, item);
        addAuditLog("الإدارة", nextActive ? "تفعيل عنصر من القائمة" : "تعطيل عنصر من القائمة", item.code || "-", item.value);
        saveState(); renderAll();
        showToast((nextActive ? "تم تفعيل " : "تم تعطيل ") + item.value);
      });
    };

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.applyLookupActiveLocally = applyLookupActiveLocally;
  root.lookupAdminList = lookupAdminList;
  root.renderImportResults = renderImportResults;
  root.renderLookupAdmin = renderLookupAdmin;
  root.resolveRelationsRepName = resolveRelationsRepName;
  root.syncParserBranches = syncParserBranches;
  root.updateRelationsRepHint = updateRelationsRepHint;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.resolveRelationsRepName = resolveRelationsRepName;
  root.updateRelationsRepHint = updateRelationsRepHint;
  root.insertRelationsCaseWithRep = insertRelationsCaseWithRep;
  root.importLookupExcel = importLookupExcel;
  root.renderImportResults = renderImportResults;
  root.lookupAdminList = lookupAdminList;
  root.renderLookupAdmin = renderLookupAdmin;
  root.syncParserBranches = syncParserBranches;
  root.applyLookupActiveLocally = applyLookupActiveLocally;
})(window);
