/* ============================================================
   modes.js — каталог троп и правила (блок F). Пятый <script>
   после перестановки (между gen и board). Чистые функции:
   DOM не трогает, состояние не меняет.

   Блок F:
   • Четвёртая тропа «Эксперт»: случайный скрытый тип, ребёнок
     определяет сам. Открывается с первого спасённого замка.
   • Щит открыт сразу (unlock null).
   • Приём хода — по оценке перебора (task.scores / task.best):
     близко к лучшему (в пределах CFG.SEARCH_MARGIN) = цель;
     потеря материала (>= DROP) = зевок; ловушка = trap;
     прочее без потери = «не цель». Запасной статический путь
     оставлен для аварийных задач без оценок.
   • Тропа теперь до сундука: текст цели «Шаг к сундуку».
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util;
  var DROP = 1.0;                  // потеря >= пешки = зевок

  var BASE = ["develop", "hunt", "shield"];

  var LIST = [
    {
      id: "develop",
      title: "Тропа развития",
      kid: "Развивай фигуры",
      goal: "Ходи вперёд на клетку без угроз.",
      icon: "flag",
      unlock: null
    },
    {
      id: "hunt",
      title: "Охота за зевками",
      kid: "Найди взятие",
      goal: "Съешь незащищённую фигуру.",
      icon: "sword",
      unlock: null
    },
    {
      id: "shield",
      title: "Щит и отступление",
      kid: "Спаси фигуру",
      goal: "Уведи, защити или съешь атакующего.",
      icon: "shield",
      unlock: CFG.MODE_UNLOCK.shield
    },
    {
      id: "expert",
      title: "Эксперт",
      kid: "Смешанные задачи",
      goal: "Определи тип задачи и реши сам.",
      icon: "mask",
      unlock: CFG.MODE_UNLOCK.expert
    }
  ];

  var TRAP_MSG = {
    develop: "Клетка под боем!",
    hunt: "Отомстят! Подумай.",
    shield: "Всё ещё подставляешь!",
    expert: "Ловушка! Подумай."
  };

  function get(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }

  /* ---------- Открытие троп ---------- */
  function isUnlocked(id, state) {
    var m = get(id);
    if (!m.unlock) return true;
    if (m.unlock.castle != null) return (state.castlesDone || 0) >= m.unlock.castle;
    return Object.keys(m.unlock).every(function (req) {
      return state.modes[req] && state.modes[req].missions >= m.unlock[req];
    });
  }
  function unlockedList(state) {
    return LIST.filter(function (m) { return isUnlocked(m.id, state); });
  }

  /* Случайный базовый тип для эксперта. */
  function pickBase(rng) {
    return BASE[Math.floor((rng ? rng.next() : Math.random()) * BASE.length)];
  }

  function matches(list, m) {
    return (list || []).some(function (x) { return x.from === m.from && x.to === m.to; });
  }

  /* ---------- Классификация по оценке перебора ---------- */
  function classify(task, m, e) {
    var best = task.best, sc = null;
    if (task.scores && task.scores.length) {
      for (var i = 0; i < task.scores.length; i++) {
        var s = task.scores[i];
        if (s.move.from === m.from && s.move.to === m.to) { sc = s.score; break; }
      }
    }
    if (sc != null && best != null) {
      if (sc >= best - CFG.SEARCH_MARGIN) return { kind: "goal", msg: "Верно! Шаг к сундуку." };
      if (sc <= best - DROP) return { kind: "blunder", msg: "Огр заберёт фигуру!" };
      if (matches(task.traps, m)) return { kind: "trap", msg: TRAP_MSG[task.baseMode || task.mode] || TRAP_MSG.develop };
      return { kind: "safe", msg: "Хорошо, но найдём лучше." };
    }
    /* Запасной статический путь (аварийная задача без оценок). */
    if (e.hanging.length > 0 || (m.capture && e.victimGuarded && e.moverAttacked)) {
      return { kind: "blunder", msg: "Огр заберёт фигуру!" };
    }
    if (matches(task.good, m)) return { kind: "goal", msg: "Верно! Шаг к сундуку." };
    if (matches(task.traps, m)) return { kind: "trap", msg: TRAP_MSG[task.baseMode || task.mode] || TRAP_MSG.develop };
    return { kind: "safe", msg: "Хорошо, но найдём лучше." };
  }

  /* ---------- Подсказка после 2 ошибок: фигура → клетка ---------- */
  function hint(task, stage) {
    if (!task || !task.hint) return null;
    return stage === 0
      ? { square: task.hint.piece, msg: "Смотри на эту фигуру." }
      : { square: task.hint.square, msg: "Иди сюда." };
  }

  /* ---------- Сложность и цель огра ---------- */
  function ramp(level) {
    return CFG.DIFF_RAMP[util.clamp(level - 1, 0, CFG.DIFF_RAMP.length - 1)];
  }
  function ogreGoal(id) {
    if (id === "develop") return "Огр развивается и изредка создаёт будущую угрозу.";
    if (id === "hunt") return "Огр подставляет ровно одну незащищённую фигуру.";
    if (id === "shield") return "Огр атакует одну развитую фигуру, оставляя спасение.";
    return "Огр мешает вперемешку: развитие, охота и щит.";
  }

  U.modes = {
    list: LIST,
    BASE: BASE,
    get: get,
    isUnlocked: isUnlocked,
    unlockedList: unlockedList,
    pickBase: pickBase,
    classify: classify,
    hint: hint,
    ramp: ramp,
    ogreGoal: ogreGoal
  };
})();
