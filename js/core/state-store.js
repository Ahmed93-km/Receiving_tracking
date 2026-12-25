/* Alfa v215 - shared state lifecycle. No persistence or database writes. */
(function(root) {
  'use strict';
  function create(initial) {
    if (!initial || typeof initial !== 'object') throw new TypeError('State must be an object');
    let current = initial;
    const listeners = new Set();
    const api = Object.freeze({
      get: function() { return current; },
      replace: function(next) {
        if (!next || typeof next !== 'object') throw new TypeError('State must be an object');
        const previous = current;
        current = next;
        listeners.forEach(function(fn) { try { fn(current, previous); } catch(err) { console.error('State listener error',err); } });
        return current;
      },
      update: function(type, mutate) {
        if (typeof type !== 'string' || !type) throw new TypeError('Update type required');
        if (typeof mutate !== 'function') throw new TypeError('Mutation callback required');
        // Preserve the same state reference used by existing screens.
        // No database writes or UI rendering here.
        const result = mutate(current);
        listeners.forEach(function(fn) { try { fn(current, current, {type:type}); } catch(err) { console.error('State listener error',err); } });
        return result;
      },
      subscribe: function(fn) {
        if (typeof fn !== 'function') throw new TypeError('Listener must be a function');
        listeners.add(fn);
        return function unsubscribe() { listeners.delete(fn); };
      }
    });
    return api;
  }
  root.AlfaState = Object.freeze({create:create});
})(typeof globalThis !== 'undefined' ? globalThis : window);
