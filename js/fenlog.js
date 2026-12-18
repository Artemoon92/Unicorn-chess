/* ============================================================
   fenlog.js — журнал использованных расстановок (блок F).
   Подключается после config.js (строку в index.html добавим
   в конце блока). Не зависит от DOM, таймеров и звука.

   Зачем: чтобы генератор не выдавал одну и ту же расстановку
   дважды. Ключ расстановки = первые 4 поля FEN (доска, очередь,
   права рокировки, клетка взятия на проходе). Счётчики ходов
   (поля 5–6) не важны: та же позиция с другим счётчиком — та же
   задача.

   Хранение: отдельный ключ localStorage (CFG.FENLOG_KEY), не в
   сейве прогресса. Лимит CFG.FENLOG_LIMIT, самые старые
   вытесняются. Если браузер запретил память — журнал живёт в
   памяти сессии, игра не падает.

   Порядок в списке: индекс 0 = самая старая, конец = самая
   свежая. Повторное добавление той же расстановки освежает её
   (переносит в конец), чтобы «самая старая» для аварийного
   повтора каждый раз была разной.

   API:
     has(fen)      — была ли расстановка (генератор пропускает).
     add(fen)      — записать показанную расстановку (и позиции
                     шагов многоходовой задачи тоже).
     oldest()      — самая старая расстановка (4 поля) для
                     аварийного повтора, когда свежих не нашлось;
                     null если журнал пуст. Генератор дописывает
                     " 0 1" и получает валидный FEN.
     clear()       — очистить (зовётся при сбросе прогресса).
     size(), normalize(fen), available(), load().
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

  /* Ключ расстановки: первые 4 поля FEN. */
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
      ok = false;               // квота/сбой → дальше живём в памяти
      return false;
    }
  }

  function has(fen) {
    return list.indexOf(normalize(fen)) >= 0;
  }

  /* true если расстановка новая; false если уже была (освежили). */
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
    clear: clear,
    size: size,
    normalize: normalize,
    available: available
  };
})();
