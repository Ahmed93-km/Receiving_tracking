/* ===== v216 — نسخة قائمة الأكواد المستثناة على الجهاز (IndexedDB) =====
   اتنقلت من js/core/05-main-app.js زي ما هي (كانت سطور 5346–5686 قبل النقل)،
   من غير أي تغيير في المنطق. مداخل التنفيذ ملفوفة بحارس
   js/core/error-boundary.js، واسم الشاشة في السجل cashreview. */
(function (root) {
  'use strict';
  const guard = window.AlfaBoundary.scope('cash-excluded-backup.js', 'cashreview');

    /* ============================================================
       v175 — نسخة من قائمة المستثنى على الجهاز (IndexedDB) كخطة بديلة.
       الحفظ الرسمي زي ما هو في جدول cash_excluded_codes (سطر واحد،
       scope = all، لكل الفروع). النسخة دي بتتحفظ مع كل حفظ، وبترجع
       بس لو الداتابيز مش متاحة وقت فتح الصفحة — عشان القايمة ما تختفيش
       من قدامه أبدًا، وما تتغيرش من نفسها.
       ============================================================ */
    const CASH_EXCLUDED_MIRROR_KEY = "excluded:all";

    async function cashExcludedMirrorSave(codes, at) {
      try {
        await cashIdbPut(CASH_IDB_FOLDERS, {
          key: CASH_EXCLUDED_MIRROR_KEY,
          codes: (codes || []).slice(),
          at: at || nowIso()
        });
      } catch (e) {}
    }

    async function cashExcludedMirrorLoad() {
      try {
        const rows = await cashIdbAll(CASH_IDB_FOLDERS);
        const rec = rows.filter(function (r) { return r.key === CASH_EXCLUDED_MIRROR_KEY; })[0] || null;
        if (!rec || !Array.isArray(rec.codes)) return null;
        return rec;
      } catch (e) { return null; }
    }

    /* بترجع true لو قدرت تعرض نسخة الجهاز */
    async function cashExcludedUseMirror(reason) {
      const rec = await cashExcludedMirrorLoad();
      if (!rec) return false;
      if (!cashExcludedState.dirty) {
        cashExcludedSetText((rec.codes || []).join("\n"));
        cashExcludedState.dirty = false;
      }
      cashExcludedState.loaded = true;
      cashExcludedState.savedInfo = "نسخة الجهاز: " + (rec.codes || []).length + " سطر" +
        (rec.at ? (" · آخر حفظ " + cashExcludedWhen(rec.at)) : "") +
        " — " + (reason || "الداتابيز مش متاحة دلوقتي");
      cashExcludedPaintCurrent();
      return true;
    }

    function cashExcludedPaintNote(text) {
      if (typeof text === "string") cashExcludedState.note = text;
      const el = document.getElementById("cashExcludedNote");
      if (!el) return;
      /* v138 — الملاحظة بقت أكتر من سطر (الشركات + المستثنى + التنبيهات) */
      const raw = String(cashExcludedState.note || "");
      el.innerHTML = raw
        ? raw.split("\n").map(function (line) { return escapeHtml(line); }).join("<br>")
        : "";
    }

    function cashExcludedWhen(iso) {
      const d = iso ? new Date(iso) : new Date();
      if (isNaN(d.getTime())) return "";
      const pad = function (n) { return String(n).padStart(2, "0"); };
      return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    function cashExcludedSetText(text) {
      const box = document.getElementById("cashExcluded");
      if (box) box.value = text || "";
      cashState.excludedText = text || "";
      cashParseExcluded();
      /* v135 — مش بنصفّر المطابقة: شيت الأخطاء والعدادات بيفلتروا على
         المستثنى وهم بيتحسبوا، فالقايمة بتتظبط على طول */
      cashState.reviewIdx = -1;
    }

    /* v135 — بعد أي تغيير في المستثنى: إعادة بناء الشيت من نفس الملفات
       المقروءة، من غير قراءة فولدر ولا مطابقة من الأول */
    function cashExcludedRebuild() {
      cashState.reviewIdx = -1;
      cashState.presentIdx = null;
      if (cashState.report && (cashState.files || []).length) {
        cashApplyMatch().catch(function () { renderCashScreen(); });
        return;
      }
      renderCashScreen();
    }

    /* v131 — الخانة بتاخد أكواد بس: بنشيل أي كلام، وبنوري الأكواد اللي هتتحفظ */
    /* v135 — وبقت تقبل الكود بأي شكل: 72261234896 أو 72-26-12-34896 أو
       أرقام عربي. قبل كده الكود بالفواصل كان بيتشال من الخانة في سكوت،
       وأحمد يفتكر إنه استثناه وهو ماوصلش للقايمة أصلًا. */
    function cashExcludedCleanText(raw) {
      const out = [];
      const seen = {};
      let dropped = 0;
      String(raw == null ? "" : raw).split(/\r?\n/).forEach(function (line) {
        const text = String(line).replace(/\s+/g, " ").trim();
        if (!text) return;
        /* v139 — سطر أرقام بس: بنشيل الفواصل والأصفار زي الأول.
           سطر فيه حروف (اسم شركة) بيفضل زي ما هو. مفيش قاعدة طول. */
        const onlyDigits = !/[A-Za-z\u0600-\u06FF]/.test(text);
        const value = onlyDigits ? cashDigits(text).replace(/^0+/, "") : text;
        if (!value) { dropped += 1; return; }
        const key = onlyDigits ? ("d:" + value) : ("n:" + cashNormPayerName(value));
        if (seen[key]) return;
        seen[key] = true;
        out.push(value);
      });
      return { text: out.join("\n"), codes: out, dropped: dropped, rejected: [] };
    }

    function cashExcludedApplyClean(showNote) {
      const res = cashExcludedCleanText(cashState.excludedText);
      const box = document.getElementById("cashExcluded");
      const changed = res.text !== String(cashState.excludedText || "");
      if (changed) {
        if (box) box.value = res.text;
        cashState.excludedText = res.text;
        cashParseExcluded();
        cashState.reviewIdx = -1;
      }
      if (showNote) {
        cashExcludedState.lastIssue = res.dropped ? ("اتشال " + res.dropped + " سطر فاضي") : "";
        cashExcludedPaintCurrent();
      }
      return res;
    }

    /* v139 — شركات التقرير: كود الشركة (لو موجود في الصف) واسمها وعدد أكوادها */
    function cashReportPayers() {
      const r = cashState.report;
      const codes = (r && Array.isArray(r.codes)) ? r.codes : [];
      const list = [];
      const byKey = Object.create(null);
      let withId = 0;
      codes.forEach(function (c) {
        const p = cashPayerOf(c);
        if (p.id) withId += 1;
        const key = p.id ? ("id:" + p.id) : (p.name ? ("name:" + cashNormPayerName(p.name)) : "none");
        if (!byKey[key]) {
          byKey[key] = { id: p.id, name: p.name, count: 0 };
          list.push(byKey[key]);
        }
        byKey[key].count += 1;
      });
      list.sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return String(a.name).localeCompare(String(b.name), "ar");
      });
      return { list: list, codesWithId: withId, total: codes.length };
    }

    function cashPayerLabel(p) {
      const name = p && p.name ? p.name : "بدون شركة";
      return p && p.id ? (p.id + " " + name) : name;
    }

    /* اللي اتكتب في الخانة: أنهي شركات في التقرير اتصابت، وأنهي لأ */
    function cashExcludedAnalysis() {
      const lines = cashExcludedLines();
      const payers = cashReportPayers();
      const matched = [];
      const unknown = [];
      lines.forEach(function (line) {
        /* v148 — نفس قاعدة الفلتر بالحرف: الأرقام كود بس لو في أول السطر،
           والمطابقة بالاسم كامل (مفيش مطابقة بالبادئة) عشان الملاحظة تقول
           اللي الفلتر عمله فعلًا. */
        const p = cashExcludedLineParts(line);
        const digits = p.digits;
        const nameKey = cashNormPayerName(p.rest);
        let hit = null;
        if (digits) {
          hit = payers.list.filter(function (x) { return x.id && x.id === digits; })[0] || null;
        }
        if (!hit && nameKey) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === nameKey; })[0] || null;
        }
        for (let pi = 0; pi < p.parts.length && !hit; pi++) {
          hit = payers.list.filter(function (x) { return cashNormPayerName(x.name) === p.parts[pi]; })[0] || null;
        }
        if (hit) {
          if (matched.indexOf(hit) === -1) matched.push(hit);
          return;
        }
        unknown.push({ line: line, digits: digits });
      });
      return { lines: lines, payers: payers, matched: matched, unknown: unknown };
    }

    /* النص اللي بيتكتب تحت الخانة: شركات التقرير بأكوادها، واللي المستثنى
       بيعمله، وأي سطر مش شركة في التقرير — بكلام صريح مش بسكوت. */
    function cashExcludedSummaryText() {
      const a = cashExcludedAnalysis();
      const lines = [];
      if (a.payers.list.length) {
        lines.push("الشركات في التقرير: " + a.payers.list.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      if (a.matched.length) {
        lines.push("مستثنى: " + a.matched.map(function (p) {
          return cashPayerLabel(p) + " (" + p.count + " كود)";
        }).join(" · "));
      }
      a.unknown.forEach(function (x) { lines.push(x.line + " مش شركة في التقرير"); });
      if (!a.payers.codesWithId && a.unknown.some(function (x) { return Boolean(x.digits); })) {
        lines.push("التقرير مفيهوش أكواد شركات — اكتب اسم الشركة زي ما هو في عمود «الشركة»");
      }
      if (!a.payers.total && a.lines.length) lines.push("ارفع التقرير عشان الاستثناء يتطبق");
      return lines.join("\n");
    }

    /* كل سطر في الملاحظة بيتجمع هنا: المحفوظ، اللي المستثنى بيعمله،
       أي سطر مش مقبول، وهل فيه تعديلات مش محفوظة */
    function cashExcludedNoteText() {
      /* v169 — بنقول بس لما يحصل حاجة: محفوظ، أو فيه تعديل مش محفوظ، أو مشكلة */
      const parts = [];
      const saved = String(cashExcludedState.savedInfo || "");
      if (saved && saved.indexOf("محفوظ لكل الفروع") !== -1) parts.push(saved);
      if (cashExcludedState.lastIssue) parts.push(cashExcludedState.lastIssue);
      if (cashExcludedState.dirty) parts.push("فيه تعديلات مش محفوظة — اضغط «حفظ المستثنى»");
      return parts.join("\n");
    }

    function cashExcludedPaintCurrent() {
      cashExcludedPaintNote(cashExcludedNoteText());
    }


    async function cashExcludedLoad(force) {
      const key = cashExcludedKey();
      if (!force && cashExcludedState.loaded) return;
      if (typeof sb === "undefined" || !sb) {
        await cashExcludedUseMirror("مفيش اتصال بقاعدة البيانات");
        return;
      }
      cashExcludedState.branch = key;
      cashExcludedState.loading = true;
      cashExcludedPaintNote("بقرأ المستثنى المحفوظ…");
      try {
        const res = await sb.from(CASH_EXCLUDED_TABLE)
          .select("scope,codes,updated_at")
          .eq("scope", key)
          .limit(1);
        if (res && res.error) throw res.error;
        const row = (res && res.data && res.data[0]) || null;
        const list = (row && Array.isArray(row.codes)) ? row.codes : [];
        /* v135 — لو أحمد بيكتب في الخانة، القراءة من الداتابيز ما تمسحش
           كلامه (ده كان بيضيّع الكود اللي هو لسه كاتبه) */
        if (!cashExcludedState.dirty) {
          cashExcludedSetText(list.join("\n"));
          cashExcludedState.dirty = false;
        }
        cashExcludedState.loaded = true;
        cashExcludedState.updatedAt = row ? String(row.updated_at || "") : "";
        cashExcludedState.savedInfo = list.length
          ? ("محفوظ لكل الفروع: " + list.length + " سطر" + (cashExcludedState.updatedAt ? " · آخر تحديث " + cashExcludedWhen(cashExcludedState.updatedAt) : ""))
          : "مفيش مستثنى محفوظ — اكتب كود الشركة واضغط «حفظ المستثنى»";
        /* v175 — نسخة على الجهاز مع كل قراءة ناجحة */
        await cashExcludedMirrorSave(list, cashExcludedState.updatedAt || nowIso());
        renderCashScreen();
      } catch (e) {
        cashExcludedState.loaded = false;
        const usedMirror = await cashExcludedUseMirror("مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e));
        if (!usedMirror) {
          cashExcludedState.savedInfo = "مش قادر أقرا المستثنى من الداتابيز: " + pgErrorText(e) + " — ومفيش نسخة على الجهاز.";
          cashExcludedPaintCurrent();
        }
      } finally {
        cashExcludedState.loading = false;
      }
    }

    async function cashExcludedSave() {
      const key = cashExcludedKey();
      if (typeof sb === "undefined" || !sb) { showToast("مفيش اتصال بقاعدة البيانات"); return; }
      if (cashExcludedState.saving) return;
      const clean = cashExcludedApplyClean(false);
      const list = clean.codes;
      cashExcludedState.saving = true;
      cashExcludedPaintNote("بحفظ…");
      try {
        const me = getCurrentUser() || {};
        const stamp = nowIso();
        const res = await sb.from(CASH_EXCLUDED_TABLE).upsert({
          scope: key,
          codes: list,
          updated_by: me.id || null,
          updated_at: stamp
        }, { onConflict: "scope" });   /* v131 — المفتاح اسمه scope مش branch_code */
        if (res && res.error) throw res.error;
        cashExcludedState.branch = key;
        cashExcludedState.loaded = true;
        cashExcludedState.dirty = false;
        cashExcludedState.updatedAt = stamp;
        cashExcludedState.savedInfo = "اتحفظ لكل الفروع: " + list.length + " سطر · " + cashExcludedWhen(stamp);
        cashExcludedState.lastIssue = "";
        /* v175 — نسخة الجهاز بتتحدث مع الحفظ */
        await cashExcludedMirrorSave(list, stamp);
        showToast("اتحفظ المستثنى (" + list.length + " كود) — بيتطبق على كل الفروع");
        addAuditLog("الحصر النقدي", "حفظ قائمة المستثنى (" + list.length + " كود)", "-", key);
        /* v135 — بنعيد بناء الشيت على طول بالقايمة الجديدة، من غير قراءة
           فولدر تاني (ده كان بيأخر التحديث ولو الفولدر مقفول مايحصلش خالص) */
        cashExcludedRebuild();
      } catch (e) {
        const code = (e && e.code) ? (" [" + e.code + "]") : "";
        cashExcludedState.savedInfo = "مش اتحفظ: " + pgErrorText(e) + code + " — الجدول " + CASH_EXCLUDED_TABLE;
        cashExcludedPaintCurrent();
        showToast("المستثنى ما اتحفظش — شوف الرسالة تحت الخانة");
      } finally {
        cashExcludedState.saving = false;
      }
    }

    function bindCashExcluded() {
      const btn = document.getElementById("cashExcludedSave");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", guard(function () { cashExcludedSave(); }));
      }
      const box = document.getElementById("cashExcluded");
      if (box && !box.dataset.boundExcluded) {
        box.dataset.boundExcluded = "1";
        box.addEventListener("input", guard(function () {
          cashExcludedState.dirty = true;
          cashExcludedState.lastIssue = "";
          cashExcludedPaintCurrent();
          /* v135 — الشيت بيتظبط على طول وانت بتكتب، مش بعد المطابقة */
          cashState.excludedText = box.value;
          cashParseExcluded();
          cashState.reviewIdx = -1;
          cashState.presentIdx = null;
          cashRenderResults();
          cashRenderPlan();
          /* v131 — بعد ما يبطّل كتابة، بنشيل الكلام ونسيب الأكواد بس */
          if (box.__cleanTimer) clearTimeout(box.__cleanTimer);
          box.__cleanTimer = setTimeout(function () { cashExcludedApplyClean(true); cashExcludedRebuild(); }, 400);
        }));
        box.addEventListener("blur", guard(function () { cashExcludedApplyClean(true); cashExcludedRebuild(); }));
      }
      cashExcludedPaintNote(cashExcludedState.note || "");
      /* v130 — بنجيب القايمة المحفوظة مرة واحدة أول ما الشاشة تفتح */
      try { cashExcludedLoad(); } catch (e) { /* الشبكة ما تمنعش الشاشة */ }
    }

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js) */
  root.bindCashExcluded = bindCashExcluded;
  root.cashExcludedPaintCurrent = cashExcludedPaintCurrent;
  root.cashExcludedWhen = cashExcludedWhen;

  /* الأسماء اللي بره الملف بينادي عليها (اتأكدنا من كل ملفات js بـ acorn) */
  root.cashExcludedWhen = cashExcludedWhen;
  root.cashExcludedPaintCurrent = cashExcludedPaintCurrent;
  root.cashExcludedLoad = cashExcludedLoad;
  root.bindCashExcluded = bindCashExcluded;
})(window);
