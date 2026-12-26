/* ===== v237 — بحث بالكود يوصل لأقدم من النطاق المحمّل =====
   الشاشات التشغيلية (الأخطاء، الاستثناءات، العلاقات) بتحمّل نطاق صغير
   عن قصد. لما المستخدم يكتب كود مالوش وجود في النطاق، بنجيب السجل من
   القاعدة وقتها بس (٥٠ صف بحد أقصى) وبنضيفه للذاكرة، والرسم القديم نفسه
   بيعرضه — مفيش أي مسار رسم جديد.
   ملاحظة: البحث بالكود بس (مش بالاسم). الاسم والملاحظات بيدوروا في النطاق. */
(function (root) {
  'use strict';

  const CFG = {
    searchErrorsInput: { table: "transfer_errors", column: "acc_n", stateKey: "errors", mapper: "mapErrorRow" },
    exceptionsSearchInput: { table: "transfer_exceptions", column: "barcode_full", stateKey: "exceptions", mapper: "mapExceptionRow" },
    searchRelationsInput: { table: "relations_cases", column: "barcode_full", stateKey: "relationsCases", mapper: "mapRelationRow" }
  };

  const inflight = Object.create(null);
  const done = Object.create(null);

  function idsOf(list) {
    const set = Object.create(null);
    (list || []).forEach(function (x) { if (x && x.id != null) set[String(x.id)] = true; });
    return set;
  }

  function localHit(cfg, term) {
    const arr = root.state && root.state[cfg.stateKey] ? root.state[cfg.stateKey] : [];
    const t = String(term || "").toLowerCase();
    return arr.some(function (x) {
      if (!x) return false;
      const v = cfg.column === "acc_n" ? (x.accN || x.barcode) : x.barcode;
      return String(v || "").toLowerCase().indexOf(t) !== -1;
    });
  }

  async function ensure(cfg, term) {
    const key = cfg.stateKey + ":" + term;
    if (inflight[key] || done[key]) return;
    if (!root.sb) return;
    inflight[key] = true;
    try {
      const res = await root.sb.from(cfg.table).select("*")
        .ilike(cfg.column, "%" + String(term).replace(/[%,()]/g, " ") + "%")
        .limit(50);
      if (res && res.error) throw res.error;
      const mapper = root[cfg.mapper];
      const mapped = ((res && res.data) || []).map(function (r) {
        try { return typeof mapper === "function" ? mapper(r) : null; } catch (e) { return null; }
      }).filter(Boolean);
      const have = idsOf(root.state[cfg.stateKey]);
      const fresh = mapped.filter(function (x) { return !have[String(x.id)]; });
      if (fresh.length) {
        root.state[cfg.stateKey] = (root.state[cfg.stateKey] || []).concat(fresh);
        done[key] = true;
        if (typeof root.renderAll === "function") root.renderAll();
      } else {
        done[key] = true;
      }
    } catch (e) {
      console.warn("remote code search", e);
    } finally {
      inflight[key] = false;
    }
  }

  let timer = null;
  document.addEventListener("input", function (ev) {
    const el = ev.target;
    const cfg = el && el.id ? CFG[el.id] : null;
    if (!cfg) return;
    const term = String(el.value || "").trim();
    if (term.length < 4) return;
    if (localHit(cfg, term)) return;
    clearTimeout(timer);
    timer = setTimeout(function () { ensure(cfg, term); }, 400);
  });

  root.AlfaRemoteCodeSearch = Object.freeze({ ensure: ensure, config: CFG });
})(window);
