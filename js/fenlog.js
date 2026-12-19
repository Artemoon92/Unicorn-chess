/* ============================================================
   fenlog.js — журнал использованных расстановок (блок F).
   Подключается после config.js. Не зависит от DOM, таймеров, звука.
   Ключ расстановки = первые 4 поля FEN (доска, очередь, рокировка,
   ep). Счётчики ходов не важны.
   Хранение: отдельный ключ localStorage (CFG.FENLOG_KEY), лимит
   CFG.FENLOG_LIMIT, вытеснение старых; при запрете — память сессии.
   Порядок: 0 = самая старая, конец = самая свежая; повторное add
   освежает запись.
   0.4.2 (блок G): all() — копия списка для передачи воркеру.
   API: has, add, oldest, clear, size, normalize, available, load, all.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config;
  var KEY = CFG.FENLOG_KEY;
  var LIMIT = CFG.FENLOG_LIMIT;

  var list = [];
  var ok = probe();

  function probe() {
    try {
      var k = KEY + "-probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalize(fen) {
    var p = String(fen == null ? "" : fen).trim().split(/\s+/);
    return p.slice(0, 4).join(" ");
  }

  function load() {
    if (!ok) return list;
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var a = JSON.parse(raw);
        if (Array.isArray(a)) {
          list = a.filter(function (x) { return typeof x === "string" && x; });
          if (list.length > LIMIT) list = list.slice(list.length - LIMIT);
        }
      }
    } catch (e) {
      list = [];
    }
    return list;
  }

  function persist() {
    if (!ok) return false;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      ok = false;
      return false;
    }
  }

  function has(fen) {
    return list.indexOf(normalize(fen)) >= 0;
  }

  function add(fen) {
    var k = normalize(fen);
    if (!k) return false;
    var i = list.indexOf(k);
    if (i >= 0) {
      list.splice(i, 1);
      list.push(k);
      persist();
      return false;
    }
    list.push(k);
    if (list.length > LIMIT) list.shift();
    persist();
    return true;
  }

  function oldest() {
    return list.length ? list[0] : null;
  }

  /* 0.4.2: копия журнала для воркера (список used). */
  function all() {
    return list.slice();
  }

  function clear() {
    list = [];
    if (ok) {
      try { window.localStorage.removeItem(KEY); } catch (e) { ok = false; }
    }
  }

  function size() { return list.length; }
  function available() { return ok; }

  load();

  U.fenlog = {
    load: load,
    has: has,
    add: add,
    oldest: oldest,
    all: all,
    clear: clear,
    size: size,
    normalize: normalize,
    available: available
  };
})();
