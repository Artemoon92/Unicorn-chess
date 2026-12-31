/* ============================================================
   save.js — хранение прогресса (блок F, 0.8.0). localStorage + фолбэк
   в память, схема, дефолты, отложенная запись, сброс.
   Ссылка U.save.state стабильна: load/reset не заменяют объект.
   Мутации только через U.save.update(fn).
   0.8.0 (раунд 0.8, блок H — рейтинг и звания): SAVE_SCHEMA = 4,
   слом сейвов разрешён владельцем: чужая схема → дефолты,
   переносится только звук. Добавлено поле rating — число на
   каждую базовую тропу из CFG.RATING_MODES (develop/hunt/shield),
   старт CFG.RATING_START, пол CFG.RATING_FLOOR (100). Эксперт
   своего рейтинга не хранит: очки и штраф идут в выпавшую
   тропу. Общий рейтинг (среднее трёх) и звание НЕ хранятся —
   вычисляются из rating. Начисление/штраф и подбор уровня —
   в game.js. sanitizeProgress чистит rating: целые числа
   не ниже пола.
   0.6.0 (дочистка принцесс): убрано поле princesses из дефолтов —
   принцессы удалены из игры. Слияние только по известным ключам,
   поэтому старые сейвы теряют princesses при чтении/записи.
   Схема 3 не меняется.
   0.5.0 (чистка E, раунд 0.5): убран мёртвый deco.worn —
   старый список ношения, не используется с блока F (ношение
   живёт в anchors/free). Схема 3 не меняется: лишний ключ из
   старых сейвов не переносится и уходит при ближайшей записи.

   Блок F (схема 3, тестовый слом сейвов разрешён):
   • stars — объект трёх цветов {red, blue, green}, только копится.
     Никаких starsEarned/кошелька: сумма цветов и есть «заработано».
   • chests — счётчик открытых сундуков (тропа до сундука).
   • modes — четыре тропы (develop/hunt/shield/expert), у каждой
     level/solved/blunders. Уровень растёт от solved в game.js.
   • castlesDone — спасённые замки (пороги по трём цветам на карте).
   • trail — шаги до сундука (TRAIL_LENGTH), зевок не отнимает.
   • Чужая схема → дефолты, переносится только звук.
   • Сброс чистит и журнал расстановок (U.fenlog.clear).
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
  var KEY = CFG.SAVE_KEY;
  var SCHEMA = CFG.SAVE_SCHEMA;
  var WRITE_DELAY_MS = 250;

  var storageOK = probeStorage();
  var state = defaults();
  var timer = 0;

  /* ---------- Дефолты ---------- */

  function freshMode() {
    return { level: 1, solved: 0, blunders: 0 };
  }

  /* Рейтинг базовых троп (0.8): эксперт сюда не входит. */
  function ratingDefaults() {
    var r = {};
    CFG.RATING_MODES.forEach(function (id) { r[id] = CFG.RATING_START; });
    return r;
  }

  function achDefaults() {
    var progress = {}, tiers = {};
    Object.keys(CFG.ACH_GOALS).forEach(function (k) {
      progress[k] = 0;
      tiers[k] = 0;
    });
    return { progress: progress, tiers: tiers, unlocked: [] };
  }

  function decoDefaults() {
    var anchors = {};
    CFG.ANCHORS.forEach(function (k) { anchors[k] = ""; });
    var free = {};
    Object.keys(CFG.FREE_SLOTS).forEach(function (k) {
      var arr = [];
      for (var i = 0; i < CFG.FREE_SLOTS[k]; i++) arr.push("");
      free[k] = arr;
    });
    return {
      unlocked: [],
      anchors: anchors,
      free: free
    };
  }

  function defaults() {
    var modes = {};
    CFG.MODE_IDS.forEach(function (id) { modes[id] = freshMode(); });
    return {
      schema: SCHEMA,
      sound: CFG.SOUND_DEFAULT_ON,
      stars: { red: 0, blue: 0, green: 0 },
      chests: 0,
      castlesDone: 0,
      eaten: 0,
      trail: 0,
      currentMode: CFG.MODE_IDS[0],
      modes: modes,
      rating: ratingDefaults(),
      streaks: {
        clean: 0,
        noHint: 0,
        calmTasks: 0
      },
      ach: achDefaults(),
      deco: decoDefaults(),
      stats: {
        moves: 0, safe: 0, blunders: 0, hint: 0,
        captures: 0, safeCaps: 0, firstTry: 0,
        timeSec: 0, sessions: 0
      }
    };
  }

  /* ---------- Доступность localStorage ---------- */

  function probeStorage() {
    try {
      var k = KEY + "-probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- Слияние: только известные ключи и типы ---------- */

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

  /* ---------- Чистка слотов и сирот ---------- */
  function sanitizeDeco() {
    var d = state.deco;
    var known = {};
    CFG.DECO.forEach(function (it) { known[it.id] = true; });
    d.unlocked = d.unlocked.filter(function (id) { return known[id]; });
    Object.keys(d.anchors).forEach(function (k) {
      if (CFG.ANCHORS.indexOf(k) < 0) delete d.anchors[k];
    });
    CFG.ANCHORS.forEach(function (k) {
      var v = d.anchors[k];
      if (typeof v !== "string" || (v && !known[v])) d.anchors[k] = "";
    });
    Object.keys(d.free).forEach(function (k) {
      if (!(k in CFG.FREE_SLOTS)) delete d.free[k];
    });
    Object.keys(CFG.FREE_SLOTS).forEach(function (k) {
      var want = CFG.FREE_SLOTS[k], arr = d.free[k];
      if (!Array.isArray(arr)) arr = d.free[k] = [];
      while (arr.length < want) arr.push("");
      if (arr.length > want) arr.length = want;
      for (var i = 0; i < arr.length; i++) {
        if (typeof arr[i] !== "string" || (arr[i] && !known[arr[i]])) arr[i] = "";
      }
    });
  }

  /* ---------- Чистка прогресса ---------- */
  function sanitizeProgress() {
    var n = CFG.CASTLES.length;
    if (typeof state.castlesDone !== "number" || !isFinite(state.castlesDone)) state.castlesDone = 0;
    state.castlesDone = Math.max(0, Math.min(n, Math.floor(state.castlesDone)));
    if (typeof state.chests !== "number" || !isFinite(state.chests) || state.chests < 0) state.chests = 0;
    state.chests = Math.floor(state.chests);
    if (!isPlain(state.stars)) state.stars = { red: 0, blue: 0, green: 0 };
    ["red", "blue", "green"].forEach(function (k) {
      var v = state.stars[k];
      if (typeof v !== "number" || !isFinite(v) || v < 0) state.stars[k] = 0;
      state.stars[k] = Math.floor(v);
    });
    if (typeof state.trail !== "number" || !isFinite(state.trail)) state.trail = 0;
    state.trail = Math.max(CFG.TRAIL_MIN, Math.min(CFG.TRAIL_LENGTH, Math.floor(state.trail)));
    CFG.MODE_IDS.forEach(function (id) {
      if (!isPlain(state.modes[id])) state.modes[id] = freshMode();
      var m = state.modes[id];
      if (typeof m.level !== "number" || !isFinite(m.level)) m.level = 1;
      m.level = Math.max(1, Math.min(CFG.LEVELS_PER_MODE, Math.floor(m.level)));
      if (typeof m.solved !== "number" || !isFinite(m.solved) || m.solved < 0) m.solved = 0;
      if (typeof m.blunders !== "number" || !isFinite(m.blunders) || m.blunders < 0) m.blunders = 0;
    });
    if (!isPlain(state.rating)) state.rating = ratingDefaults();
    CFG.RATING_MODES.forEach(function (id) {
      var v = state.rating[id];
      if (typeof v !== "number" || !isFinite(v)) v = CFG.RATING_START;
      state.rating[id] = Math.max(CFG.RATING_FLOOR, Math.floor(v));
    });
    if (CFG.MODE_IDS.indexOf(state.currentMode) < 0) state.currentMode = CFG.MODE_IDS[0];
  }

  /* ---------- Схема: миграций нет, чужая → дефолты + звук ---------- */
  function sameSchema(raw) {
    if (!isPlain(raw)) return null;
    if (raw.schema === SCHEMA) return raw;
    return typeof raw.sound === "boolean" ? { sound: raw.sound } : null;
  }

  /* ---------- Чтение / запись ---------- */

  function load() {
    if (storageOK) {
      try {
        var raw = window.localStorage.getItem(KEY);
        if (raw) {
          var parsed = sameSchema(JSON.parse(raw));
          if (parsed) mergeKnown(state, parsed);
        }
      } catch (e) {
        /* битый сейв → остаёмся на дефолтах */
      }
    }
    sanitizeDeco();
    sanitizeProgress();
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
      storageOK = false;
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

  function update(fn) {
    fn(state);
    schedulePersist();
    return state;
  }

  function setSound(on) {
    return update(function (s) { s.sound = !!on; });
  }

  function reset() {
    mergeKnown(state, defaults());
    sanitizeDeco();
    sanitizeProgress();
    if (U.fenlog) U.fenlog.clear();
    flush();
    return state;
  }

  function available() {
    return storageOK;
  }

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
