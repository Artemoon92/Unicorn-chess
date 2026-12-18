/* ============================================================
   save.js — хранение прогресса (§15). Третий <script>.
   localStorage + фолбэк в память, схема, дефолты, отложенная
   запись, сброс. Игровой логики нет: файлы игры меняют
   состояние через U.save.update(fn).
   Ссылка U.save.state стабильна: load/reset не заменяют объект.

   Изменения 0.4.0 (Э1):
   • Схема 2. Миграций НЕТ по согласованию: сейв чужой схемы
     уходит на дефолты, переносится только настройка звука.
   • Переименования: stats.lupa → stats.hint,
     streaks.noLupa → streaks.noHint.
   • ach.tiers — уровень награды по семье: 0..3 (бронза/серебро/золото).
   • deco.anchors и deco.free — слоты украшений: якорные по одному
     предмету, свободные с наслоением. Пустой слот — пустая строка,
     не null: слияние сверяет типы, null со строкой не совпадёт.
   • streaks.calmTasks — серия задач без ошибок («спокойные лапы»).
   • stats.firstTry — задачи, решённые с первой попытки.
   • stats.safeCaps — взятия без размена.
   • deco.worn оставлен до Э2: его читает текущий гардероб.
     Источник истины по ношению — слоты; worn уйдёт в Э2.

   Вторая правка (топики):
   • Слоты больше не зашиваются руками: якорные из CFG.ANCHORS,
     свободные из CFG.FREE_SLOTS. Раньше в дефолтах стоял mane и
     не было top — надетый топик стирался при каждой загрузке,
     а сброс его не снимал.
   • Чистка при загрузке и сбросе: из unlocked убираются id, которых
     нет в каталоге (сироты грив), из якорей — чужие слоты и id
     вне каталога, свободные слоты приводятся к длине из config.
     Счётчик «Модник» и сводка больше не завышаются.

   Блок D (третья правка):
   • starsEarned — всего заработано звёзд за всё время: достижения
     «звездочёт» читают его, а не текущий остаток, поэтому трата
     звёзд на замки не откатывает награды.
   • castlesDone — сколько замков спасено на карте (строгий
     маршрут, 0..CFG.CASTLES.length). Чистка при загрузке и сбросе.
   • Старый сейв схемы 2 без starsEarned: заработанные берём из
     текущих звёзд, чтобы прогресс достижений не потерялся.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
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

  /* Прогресс и уровни заводим по семьям из config.ACH_GOALS:
     список семей может расти — дефолты подхватят сами. */
  function achDefaults() {
    var progress = {}, tiers = {};
    Object.keys(CFG.ACH_GOALS).forEach(function (k) {
      progress[k] = 0;
      tiers[k] = 0;
    });
    return { progress: progress, tiers: tiers, unlocked: [] };
  }

  /* Слоты украшений — из config: якорные по одному предмету,
     свободные по позициям. Пустой слот — пустая строка, не null. */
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
      unlocked: [],                 // открытые предметы (id)
      worn: [],                     // старый список ношения, до Э2
      anchors: anchors,
      free: free
    };
  }

  function defaults() {
    return {
      schema: SCHEMA,
      sound: CFG.SOUND_DEFAULT_ON,
      stars: 0,
      starsEarned: 0,               // всего заработано звёзд (для достижений)
      castlesDone: 0,               // спасено замков на карте (строгий маршрут)
      eaten: 0,                     // съедено фигур огров
      trail: 0,                     // текущий шаг тропы (между сессиями)
      currentMode: CFG.MODE_IDS[0],
      modes: {
        develop: freshMode(),
        hunt: freshMode(),
        shield: freshMode()
      },
      streaks: {
        clean: 0,                   // ходов без зевков подряд
        noHint: 0,                  // ходов без подсказки подряд
        calmTasks: 0                // задач без ошибок подряд
      },
      ach: achDefaults(),
      deco: decoDefaults(),
      princesses: [],               // [{v: вариант 0..2, t: timestamp}]
      stats: {                      // уголок родителей и достижения
        moves: 0, safe: 0, blunders: 0, hint: 0,
        captures: 0,                // все взятия ребёнка
        safeCaps: 0,                // взятия без размена
        firstTry: 0,                // задач solved с первой попытки
        timeSec: 0, sessions: 0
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

  /* ---------- Слияние: только известные ключи, типы и числа проверяем ----------
     Пустой слот — пустая строка: если положить null, строку из сейва
     слияние не примет (типы не совпадут) и ношение потеряется. */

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

  /* ---------- Чистка слотов и сирот ----------
     Каталог мог измениться (гривы → топики): убираем id вне
     каталога, чужие слоты и приводим длины свободных слотов. */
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

  /* ---------- Чистка карты замков и звёзд ----------
     castlesDone держим в 0..число замков; starsEarned не меньше
     текущего остатка (заработанное включает непотраченное). */
  function sanitizeCastles() {
    var n = CFG.CASTLES.length;
    if (typeof state.castlesDone !== "number" || !isFinite(state.castlesDone)) state.castlesDone = 0;
    state.castlesDone = Math.max(0, Math.min(n, Math.floor(state.castlesDone)));
    if (typeof state.starsEarned !== "number" || !isFinite(state.starsEarned) || state.starsEarned < 0) state.starsEarned = 0;
    if (state.starsEarned < state.stars) state.starsEarned = state.stars;
  }

  /* ---------- Схема ----------
     Миграций нет (0.4.0, по согласованию): несовпадение схемы —
     дефолты. Звук — настройка, а не прогресс, его переносим. */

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
          if (parsed) {
            mergeKnown(state, parsed);
            /* Старый сейв схемы 2 без новых полей: заработанные
               звёзды берём из текущих, чтобы «звездочёт» не откатился. */
            if (!("starsEarned" in parsed)) state.starsEarned = Math.max(state.starsEarned, state.stars);
          }
        }
      } catch (e) {
        /* битый сейв → остаёмся на дефолтах */
      }
    }
    sanitizeDeco();
    sanitizeCastles();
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
    sanitizeDeco();
    sanitizeCastles();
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
