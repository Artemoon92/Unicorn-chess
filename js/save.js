/* ============================================================
   save.js — хранение прогресса (§15). Третий <script>.
   localStorage + фолбэк в память, схема и миграция, дефолты,
   отложенная запись, сброс. Игровой логики нет: файлы игры
   меняют состояние через U.save.update(fn).
   Ссылка U.save.state стабильна: load/reset не заменяют объект.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
  var util = U.util;
  var KEY = CFG.SAVE_KEY;
  var SCHEMA = CFG.SAVE_SCHEMA;
  var WRITE_DELAY_MS = 250;         // склейка частых мутаций в одну запись

  var storageOK = probeStorage();
  var state = defaults();
  var timer = 0;

  /* ---------- Дефолты ---------- */

  function freshMode() {
    return { level: 1, missions: 0, solved: 0, blunders: 0 };
  }

  function defaults() {
    var progress = {};
    Object.keys(CFG.ACH_GOALS).forEach(function (k) { progress[k] = 0; });
    return {
      schema: SCHEMA,
      sound: CFG.SOUND_DEFAULT_ON,
      stars: 0,
      eaten: 0,                     // съедено фигур огров
      trail: 0,                     // текущий шаг тропы (между сессиями)
      currentMode: CFG.MODE_IDS[0],
      modes: {
        develop: freshMode(),
        hunt: freshMode(),
        shield: freshMode()
      },
      streaks: { clean: 0, noLupa: 0 },
      ach: { progress: progress, unlocked: [] },
      deco: { unlocked: [], worn: [] },
      princesses: [],               // [{v: вариант 0..2, t: timestamp}]
      stats: {                      // уголок родителей
        moves: 0, safe: 0, blunders: 0, lupa: 0,
        captures: 0, timeSec: 0, sessions: 0
      }
    };
  }

  /* ---------- Доступность localStorage (file://, приватный режим) ---------- */

  function probeStorage() {
    try {
      var k = KEY + "-probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;                 // играем без персиста, не падаем
    }
  }

  /* ---------- Слияние: только известные ключи, типы и числа проверяем ---------- */

  function isPlain(v) {
    return v && typeof v === "object" && !Array.isArray(v);
  }

  function mergeKnown(target, over) {
    if (!isPlain(over)) return;
    Object.keys(target).forEach(function (k) {
      if (!(k in over)) return;
      var a = target[k], b = over[k];
      if (isPlain(a) && isPlain(b)) { mergeKnown(a, b); return; }
      if (Array.isArray(a) && Array.isArray(b)) { target[k] = b.slice(); return; }
      if (typeof a === typeof b && (typeof b !== "number" || isFinite(b))) {
        target[k] = b;
      }
    });
  }

  /* ---------- Миграции ---------- */

  function migrate(raw) {
    if (!isPlain(raw)) return null;
    if (raw.schema === SCHEMA) return raw;
    // Схема неизвестна/стара: бережно переносим только звук.
    // Будущие версии: добавлять ветки сюда, не ломая старые сейвы.
    return isPlain(raw) && typeof raw.sound === "boolean"
      ? { sound: raw.sound } : null;
  }

  /* ---------- Чтение / запись ---------- */

  function load() {
    if (storageOK) {
      try {
        var raw = window.localStorage.getItem(KEY);
        if (raw) {
          var parsed = migrate(JSON.parse(raw));
          if (parsed) mergeKnown(state, parsed);
        }
      } catch (e) {
        /* битый сейв → остаёмся на дефолтах */
      }
    }
    state.stats.sessions += 1;
    persist();
    return state;
  }

  function persist() {
    if (!storageOK) return false;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      storageOK = false;            // квота/сбой → дальше играем в памяти
      return false;
    }
  }

  function schedulePersist() {
    window.clearTimeout(timer);
    timer = window.setTimeout(persist, WRITE_DELAY_MS);
  }

  function flush() {
    window.clearTimeout(timer);
    timer = 0;
    persist();
  }

  /* ---------- Публичное API ---------- */

  // Единственный путь мутаций: update(function(s){ ... }).
  function update(fn) {
    fn(state);
    schedulePersist();
    return state;
  }

  function setSound(on) {
    return update(function (s) { s.sound = !!on; });
  }

  // Полный сброс (уголок родителей). Объект state тот же.
  function reset() {
    mergeKnown(state, defaults());
    flush();
    return state;
  }

  function available() {
    return storageOK;
  }

  /* Свои lifecycle-подписки — нативно, не через util.on():
     util.offAll() при смене экранов не должен снимать flush. */
  window.addEventListener("beforeunload", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) flush();
  });

  U.save = {
    state: state,
    load: load,
    update: update,
    persist: persist,
    flush: flush,
    reset: reset,
    setSound: setSound,
    available: available
  };
})();