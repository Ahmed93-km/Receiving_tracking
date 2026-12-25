/* Shared local preference storage. Does not store operational records. */
(function (w) {
  'use strict';
  function read(key, fallback) {
    try { var v = w.localStorage.getItem(key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { w.localStorage.setItem(key, String(value)); return true; }
    catch (e) { return false; }
  }
  function remove(key) {
    try { w.localStorage.removeItem(key); return true; }
    catch (e) { return false; }
  }
  w.AlfaPreferences = Object.freeze({ read: read, write: write, remove: remove });
})(window);
