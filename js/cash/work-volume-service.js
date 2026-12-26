/* Work-volume persistence service: injected DB and storage, no screen dependencies. */
(function (w) {
  'use strict';
  function create(options) {
    const sb = options.sb;
    const WORK_VOLUME_RPC = options.rpcName;
    const WORK_VOLUME_QUEUE_KEY = options.queueKey;
    const localStorage = options.storage;
    function workVolumeQueueRead() {
      try { return JSON.parse(localStorage.getItem(WORK_VOLUME_QUEUE_KEY) || "[]") || []; } catch (e) { return []; }
    }

    function workVolumeQueueWrite(list) {
      // Never silently discard old unsent work. Preserve all rows or report storage failure.
      try {
        localStorage.setItem(WORK_VOLUME_QUEUE_KEY, JSON.stringify(list || []));
        return true;
      } catch (e) {
        console.error('[ALFA_WORK_VOLUME_QUEUE_WRITE_FAILED]', e);
        if (window.AlfaDiagnostics && typeof window.AlfaDiagnostics.report === 'function') {
          try { window.AlfaDiagnostics.report('WORK_VOLUME_QUEUE_WRITE_FAILED', { stage: 'local_queue' }); } catch (_) {}
        }
        return false;
      }
    }

    function workVolumeQueuePush(rows) {
      const q = workVolumeQueueRead();
      const seen = Object.create(null);
      q.forEach(function (r) { if (r && r.fingerprint) seen[r.fingerprint] = true; });
      (rows || []).forEach(function (r) {
        if (!r || !r.fingerprint || seen[r.fingerprint]) return;
        seen[r.fingerprint] = true;
        q.push(r);
      });
      workVolumeQueueWrite(q);
    }

    /* v231 — بترجّع نتيجة مفهومة بدل true/false: { ok, inserted, error }.
       قبل كده أي رفض من القاعدة كان بيتحول لـfalse من غير أي سبب، والنداء
       اللي فوقه كان بيسكت خالص، فالمستخدم ما كانش يعرف إن حاجة فشلت. */
    async function workVolumeSend(rows) {
      if (!rows || !rows.length) return { ok: true, inserted: 0, error: null };
      if (!sb || typeof sb.rpc !== "function") {
        return { ok: false, inserted: null, error: new Error("مفيش اتصال بقاعدة البيانات") };
      }
      try {
        const res = await sb.rpc(WORK_VOLUME_RPC, { p_rows: rows });
        if (res && res.error) throw res.error;
        const inserted = (res && typeof res.data === "number") ? res.data : null;
        return { ok: true, inserted: inserted, error: null };
      } catch (e) {
        console.error("[ALFA_WORK_VOLUME_SEND_FAILED]", e);
        if (window.AlfaDiagnostics && typeof window.AlfaDiagnostics.report === "function") {
          try { window.AlfaDiagnostics.report("WORK_VOLUME_SEND_FAILED", { stage: "rpc" }); } catch (_) {}
        }
        return { ok: false, inserted: null, error: e };
      }
    }

    let workVolumeFlushInFlight = null;
    function workVolumeFlushQueue() {
      // Single-flight: callers share one pending flush instead of submitting the same batch twice.
      if (workVolumeFlushInFlight) return workVolumeFlushInFlight;
      workVolumeFlushInFlight = (async function () {
        const q = workVolumeQueueRead();
        if (!q.length) return;
        const sent1 = await workVolumeSend(q);
        if (sent1 && sent1.ok) {
          const sent = new Set(q.map(function (r) { return r && r.fingerprint; }).filter(Boolean));
          const current = workVolumeQueueRead();
          workVolumeQueueWrite(current.filter(function (r) { return !r || !sent.has(r.fingerprint); }));
        }
      })();
      return workVolumeFlushInFlight.finally(function () { workVolumeFlushInFlight = null; });
    }


    return Object.freeze({
      queueRead: workVolumeQueueRead,
      queueWrite: workVolumeQueueWrite,
      queuePush: workVolumeQueuePush,
      send: workVolumeSend,
      flushQueue: workVolumeFlushQueue
    });
  }
  w.AlfaWorkVolumeService = Object.freeze({ create: create });
})(window);
