/* ===== cash-folder-tree.js =====
   شجرة الفولدر والتشخيص: جمع فولدرات الأيام، فولدر الفرع، ونافذة التشخيص

   جزء من cash-report-files.js — الدوال اتقسمت زي ما هي من غير تغيير في المنطق،
   وكل اسم لسه على window زي الأول. بيتحمّل بعد اللي قبله في index.html. */

(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-folder-tree.js', 'cash');

  /* أسماء عايشة في الملفات التانية — بنناديها من window وقت التنفيذ */
  const cashDayFolders = (...a) => root.cashDayFolders(...a);
  const cashEditDistance = (...a) => root.cashEditDistance(...a);
  const cashSetStatus = (...a) => root.cashSetStatus(...a);

function cashMissingDiagnostics(code) {
      const digits = cashDigits(code);
      const files = cashState.files || [];
      const out = {
        code: digits, total: files.length, withDigits: 0, noDigits: 0,
        exact: 0, near8: 0, near6: 0, candidates: [], noDigitSamples: []
      };
      const p8 = digits.slice(0, 8), p6 = digits.slice(0, 6);
      files.forEach(function (f) {
        let concat = "";
        try { concat = String((window.AlfaCodes && window.AlfaCodes.fileDigitKeys) ? window.AlfaCodes.fileDigitKeys(f.name).concat : ""); } catch (e) { concat = ""; }
        if (!concat) {
          out.noDigits++;
          if (out.noDigitSamples.length < 6) out.noDigitSamples.push(f.name);
          return;
        }
        out.withDigits++;
        if (concat === digits) { out.exact++; return; }
        const hit8 = p8 && concat.indexOf(p8) !== -1;
        const hit6 = p6 && concat.indexOf(p6) !== -1;
        if (!hit8 && !hit6) return;
        if (hit8) out.near8++; else out.near6++;
        out.candidates.push({
          name: f.name,
          path: f.path || f.name,
          digits: concat,
          why: hit8 ? "فيه أول 8 أرقام من الكود" : "فيه أول 6 أرقام من الكود",
          dist: cashEditDistance(concat, digits)
        });
      });
      out.candidates.sort(function (a, b) { return a.dist - b.dist; });
      out.candidates = out.candidates.slice(0, 8);
      return out;
    }

function cashMissingList() {
      return ((cashState.match || {}).missing || []).slice();
    }

/* v166 — لوحة «ليه؟» في شاشة المراجعة */
    window.cashShowDiagnostics = function (code) {
      const panel = document.getElementById("cashDiagPanel");
      if (!panel) return;
      /* v169 — التفاصيل كلها هنا: شكل الفولدر اللي اتقرا، مصدر الفرع، والعدّادات */
      const summary = [cashState.scopeNote, cashState.matchNote, cashState.folderNote, cashState.reportDetail]
        .filter(function (t) { return String(t || "").trim(); });
      const summaryHtml = summary.length
        ? '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' + summary.map(escapeHtml).join("<br>") + "</p>"
        : "";
      const closeBtn = '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCloseDiagnostics()">إغلاق</button>';
      if (!code) {
        panel.hidden = false;
        panel.innerHTML =
          '<div class="card-title" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
            "<span>ملخص قراءة الفولدر والمطابقة</span>" +
            '<span style="display:flex;gap:8px;">' + closeBtn + "</span>" +
          "</div>" +
          (summaryHtml || '<p style="margin:0;font-size:12px;color:var(--muted);">لسه مفيش قراءة.</p>') +
          '<p style="margin:6px 0 0;font-size:12px;color:var(--muted);">افتح «ليه؟» جنب أي كود ناقص تشوف أقرب الملفات ليه.</p>';
        try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
        return;
      }
      const d = cashMissingDiagnostics(code);
      const rows = d.candidates.length
        ? d.candidates.map(function (c) {
          return '<tr><td dir="ltr" style="text-align:center;">' + escapeHtml(cashFileLabel(c.name)) + "</td>" +
            '<td dir="ltr" style="font-size:11px;">' + escapeHtml(c.path) + "</td>" +
            "<td>" + escapeHtml(c.why) + "</td>" +
            '<td dir="ltr" style="text-align:center;">' + c.dist + "</td></tr>";
        }).join("")
        : '<tr><td colspan="4" class="cash-empty">مفيش أي ملف قريب من الأرقام دي في اللي اتقرا.</td></tr>';
      panel.hidden = false;
      panel.innerHTML =
        '<div class="card-title" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
          "<span>ليه الكود " + escapeHtml(d.code) + " مش لاقي ملف؟</span>" +
          '<span style="display:flex;gap:8px;">' +
            '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCopyMissing()">نسخ الناقص</button>' +
            '<button type="button" class="btn-light" style="padding:6px 12px;font-size:12px;" data-onclick="cashCloseDiagnostics()">إغلاق</button>' +
          "</span>" +
        "</div>" +
        summaryHtml +
        '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' +
          escapeHtml("الملفات اللي اتقرت: " + d.total + " · منها " + d.withDigits + " باسم فيه أرقام، و" + d.noDigits + " باسم مفيهوش أي رقم" +
            (d.noDigitSamples.length ? " (زي: " + d.noDigitSamples.join(" · ") + ")" : "") +
            " · مطابق بالظبط للأرقام: " + d.exact + " · فيه أول 8 أرقام: " + d.near8 + " · فيه أول 6 أرقام: " + d.near6) +
        "</p>" +
        '<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">' +
          escapeHtml("اترفض في القراءة: " + ((cashState.scanRejected || {}).count || 0) + " ملف لأن اسمه مفيهوش أي أرقام" +
            (((cashState.scanRejected || {}).samples || []).length ? " (زي: " + cashState.scanRejected.samples.join(" · ") + ")" : "") +
            " · ملفات من غير امتداد اتقرت: " + ((cashState.scanRejected || {}).noExt || 0) +
            " · ملفات أرقامها أقل من 6 (مش ممكن تطابق كود): " + ((cashState.scanRejected || {}).shortDigits || 0)) +
        "</p>" +
        '<div class="table-wrap"><table><thead><tr><th style="width:26%;">الملف</th><th style="width:44%;">المسار جوه الفولدر</th><th style="width:20%;">ليه قريب</th><th style="width:10%;">فرق الأرقام</th></tr></thead><tbody>' +
        rows + "</tbody></table></div>";
      try { panel.scrollIntoView({ block: "center" }); } catch (e) {}
    };

window.cashCloseDiagnostics = function () {
      const panel = document.getElementById("cashDiagPanel");
      if (panel) { panel.hidden = true; panel.innerHTML = ""; }
    };

window.cashCopyMissing = guard(function () {
      const list = cashMissingList();
      if (!list.length) { showToast("مفيش أكواد ناقصة في المطابقة الحالية"); return; }
      const text = list.join("\n");
      const done = function () { showToast("اتنسخ " + list.length + " كود ناقص"); };
      const fallback = function () {
        try {
          const ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); done();
        } catch (e) { showToast("النسخ مش متاح في المتصفح ده"); }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(fallback); return; }
      } catch (e) {}
      fallback();
    });

/* v164 — فولدرات الأيام بتتلقى على أي عمق. شكله الحقيقي:
       main / «فرع ...» / «12-2026» / «16-12-2026» / صور بأسماء الأكواد.
       «12-2026» فولدر شهر مش يوم، وقبل كده كان بيتحسب غلاف والباقي يتوه.
       بنمشي: أي فولدر اسمه تاريخ (كامل أو ناقص) = فولدر يوم وبنقف عنده،
       وأي فولدر تاني (شهر/سنة/غلاف) بنعدّيه وننزل جواه. */
    async function cashCollectDayFolders(rootHandle, opts) {
      const options = opts || {};
      const out = [];
      let wrappers = 0;
      let looseFiles = 0;
      const wrapperNames = [];
      const readErrors = [];
      const queue = [{ handle: rootHandle, path: [], isRoot: true }];
      /* v166 — الحد عالي جدًا وبنقول لو اتوقفنا، عشان مايتوهش فولدر بسكوت */
      const guard = 20000;
      let steps = 0;
      let truncated = false;
      while (queue.length && steps < guard) {
        steps++;
        if (steps === guard && queue.length) truncated = true;
        const cur = queue.shift();
        if (!cur.isRoot) {
          const day = cashDayFolders([cur.handle.name || ""])[0];
          if (day) {
            out.push({ name: cur.handle.name, date: day.date, shortYear: day.shortYear, path: cur.path.slice(), depth: cur.path.length });
            continue;
          }
          wrappers++;
          if (cur.path.length === 1 && wrapperNames.length < 6) wrapperNames.push(cur.handle.name);
        }
        let kids;
        try { kids = await window.AlfaCore.listChildren(cur.handle); } catch (e) { readErrors.push({ dir: cur.handle && cur.handle.name, message: (e && e.message) ? e.message : String(e) }); continue; }
        if (kids && kids.errors && kids.errors.length) kids.errors.forEach(function (er) { readErrors.push({ dir: (cur.handle && cur.handle.name) || "", message: er.message || "مقدرتش أقرا الفولدر" }); });
        looseFiles += (kids.files || []).filter(function (f) { return cashSupportedName(f.name); }).length;
        (kids.dirs || []).forEach(function (d) {
          queue.push({ handle: d.handle || d, path: cur.path.concat([d.name]), isRoot: false });
        });
      }
      out.sort(function (a, b) {
        if (a.date === b.date) return a.name < b.name ? -1 : 1;
        return a.date < b.date ? 1 : -1;
      });
      return { days: out, wrappers: wrappers, wrapperNames: wrapperNames, looseFiles: looseFiles, readErrors: readErrors, steps: steps, truncated: truncated };
    }

/* v164 — مسار فولدر اليوم من جوه فولدر الفرع، عشان نفتحه للقراءة */
    async function cashHandleForPath(rootHandle, path) {
      let handle = rootHandle;
      const parts = path || [];
      for (let i = 0; i < parts.length; i++) {
        if (!handle) return null;
        const next = await cashChildDir(handle, parts[i]);
        if (!next) return null;
        handle = next;
      }
      return handle;
    }

/* v170 — اسم فولدر غلاف (شهر زي «12-2026» أو يوم زي «16-12-2026»)
       مش اسم فرع. الفرق ده هو اللي بيمنع قايمة فولدرات الفرع إنها تتفضّى. */
    function cashLooksLikeWrapperName(name) {
      const n = String(name == null ? "" : name).trim();
      if (!n) return false;
      if (cashDayFolders([n])[0]) return true;
      return /^\d{1,2}\s*[-_/.]\s*\d{4}$/.test(n) ||
        /^\d{4}\s*[-_/.]\s*\d{1,2}$/.test(n) ||
        /^\d{1,2}\s*[-_/.]\s*\d{1,2}\s*[-_/.]\s*\d{4}$/.test(n);
    }

async function cashLoadFolderTree() {
      const main = cashState.mainHandle;
      cashState.dirNames = [];
      cashState.days = [];
      cashState.daySkipped = [];
      if (!main) { renderCashScreen(); return; }
      if (!window.AlfaCore || typeof window.AlfaCore.listChildren !== "function") {
        cashSetStatus("محرّك قراءة الفولدرات مش محمّل في الصفحة — أعد تحميل الصفحة وجرّب تاني.", "bad");
        renderCashScreen();
        return;
      }
      const kids = await window.AlfaCore.listChildren(main);
      /* v168 — غلط في قراءة أول مستوى (فولدر اتمسح/اتنقل أو إذن اتسحب)
         بيتقال في رسالته، مش بيتساب كأن الفولدر فاضي */
      cashState.folderError = (kids.errors && kids.errors.length)
        ? String((kids.errors[0] && kids.errors[0].message) || "")
        : "";
      const hasFilesHere = kids.files.some(function (f) { return cashSupportedName(f.name); });
      cashState.dirNames = kids.dirs.map(function (d) { return d.name; });
      if (hasFilesHere && !cashState.dirNames.length) {
        /* الفولدر اللي اتفتح هو فولدر المستندات نفسه */
        cashState.folderNote = "الفولدر اللي اخترته فيه الملفات على طول.";
      } else {
        cashState.folderNote = "الفولدر فيه " + cashState.dirNames.length + " فولدر فرعي" +
          (hasFilesHere ? " و" + kids.files.length + " ملف في الجذر." : ".");
      }
      cashState.dayTree = null;
      cashState.subfolderCount = cashState.dirNames.length;
      cashState.treeIsBranchFolder = false;
      renderCashScreen();
      await cashAutoPickBranchFolder();
      /* v132 — لو الفولدر اللي اتفتح هو فولدر الفرع نفسه (جواه فولدرات أيام)،
         الأيام بتظهر في «اليوم» على طول بدل ما تفضل مخفية.
         v170 — المشي ده بيتعمل بس لما اللي جوه يبان شهر/يوم. لو جوه الفولدر
         فولدرات فروع (زي «072 - …»)، القايمة بتفضل زي ما هي والمشي مايتعملش:
         قبل كده المشي كان بيلاقي أيام جوه الفروع ويفضّي القايمة، فخانة
         «فولدر الفرع» كانت تفضل فاضية ومايقدرش يختار فرع (الفولدر المحفوظ
         «AMG - Alfa Medical Group» طلع كده). */
      const onlyWrappers = cashState.dirNames.length > 0 && cashState.dirNames.every(cashLooksLikeWrapperName);
      if (!cashState.branchDirName && !cashState.days.length && onlyWrappers) {
        /* v164 — نفس المشي هنا كمان: الشكل ممكن يكون فولدر فرع جواه شهر جواه يوم */
        const tree = await cashCollectDayFolders(main);
        if (tree.days.length) {
          cashState.treeIsBranchFolder = true;
          cashState.daySkipped = tree.wrapperNames.slice();
          cashState.dirNames = [];
          cashState.days = tree.days;
          cashState.dayTree = { wrappers: tree.wrappers, looseFiles: tree.looseFiles, days: tree.days.length, branch: "" };
          cashState.folderNote = "الفولدر اللي اخترته هو فولدر الفرع — " + tree.days.length + " فولدر يوم جواه" +
            (tree.wrappers ? " (" + tree.wrappers + " فولدر غلاف/شهر اتعدّى)" : "") + "، وبيظهروا في «اليوم».";
          renderCashScreen();
        }
      }
      /* v170 — حارس: الفولدر جواه فولدرات بس خانة «فولدر الفرع» طلعت فاضية
         يبقى فيه حاجة غلط — بنقولها بدل ما يسيب القايمة فاضية */
      if (cashState.subfolderCount > 0 && !cashState.dirNames.length &&
          !cashState.treeIsBranchFolder && !cashState.days.length) {
        cashSetStatus("مش قادر أعرض فولدرات الفرع اللي جوه «" + String(main.name || "") + "» — جرّب تختار الفولدر تاني.", "bad");
      }
    }

async function cashAutoPickBranchFolder() {
      if (!cashState.dirNames.length) {
        await cashSelectBranchFolder("");
        return;
      }
      const info = cashReportBranchInfo();
      const picked = window.AlfaCore.pickBranchFolder(cashState.dirNames, { code: info.code, label: info.label });
      if (picked && picked.best) {
        await cashSelectBranchFolder(picked.best);
        return;
      }
      cashState.branchDirName = "";
      cashState.days = [];
      cashState.dayDirName = "";
      renderCashScreen();
    }

async function cashSelectBranchFolder(name) {
      cashState.branchDirName = name || "";
      cashState.branchResolved = null;
      /* v134 — اختيار فولدر فرع جديد بيرجّع الفرع التلقائي */
      cashState.branchManual = "";
      cashState.dayDirName = "";
      cashState.days = [];
      cashState.daySkipped = [];
      cashState.match = null;
      cashState.reviewIdx = -1;
      if (!name) { renderCashScreen(); return; }
      const dir = await cashChildDir(cashState.mainHandle, name);
      if (dir) {
        try {
          const tree = await cashCollectDayFolders(dir);
          cashState.days = tree.days;
          cashState.daySkipped = tree.wrapperNames.slice();
          cashState.dayTree = { wrappers: tree.wrappers, looseFiles: tree.looseFiles, days: tree.days.length, branch: name,
            steps: tree.steps, truncated: tree.truncated, readErrors: (tree.readErrors || []).length };
          /* v165 — لو فولدر جوه الفرع ما اتقراش (صلاحيات مثلًا)، بنقول كده */
          if (tree.readErrors && tree.readErrors.length) {
            cashState.folderNote = "مقدرتش أقرا " + tree.readErrors.length + " فولدر جوه «" + name + "»: " +
              tree.readErrors[0].message + " — الباقي اتقرا عادي.";
            cashSetStatus("مقدرتش أقرا " + tree.readErrors.length + " فولدر جوه «" + name + "» — الباقي اتقرا عادي.", "bad");
          }
        } catch (e) {
          /* v165 — الفولدر الفرعي مش مقروء: بنقول كده بدل ما اليوم يفضل فاضي بسكوت */
          cashState.days = [];
          cashState.daySkipped = [];
          cashState.dayTree = null;
          cashState.folderNote = "فولدر الفرع «" + name + "» اتفتح بس تعذّر قراءة اللي جواه: " +
            ((e && e.message) ? e.message : String(e)) + " — المطابقة هتقرا الفولدر زي ما هو.";
          cashSetStatus("تعذّر قراءة فولدر الفرع «" + name + "» — المطابقة هتقرا الفولدر زي ما هو.", "bad");
          console.warn("cashCollectDayFolders failed", e);
        }
      }
      renderCashScreen();
    }

  /* الأسماء اللي بره الملف بينادي عليها */
  root.cashMissingDiagnostics = cashMissingDiagnostics;
  root.cashMissingList = cashMissingList;
  root.cashCollectDayFolders = cashCollectDayFolders;
  root.cashHandleForPath = cashHandleForPath;
  root.cashLooksLikeWrapperName = cashLooksLikeWrapperName;
  root.cashLoadFolderTree = cashLoadFolderTree;
  root.cashAutoPickBranchFolder = cashAutoPickBranchFolder;
  root.cashSelectBranchFolder = cashSelectBranchFolder;
})(window);
