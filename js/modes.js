/* ============================================================
   modes.js — каталог режимов и правила (§5, §6). Десятый <script>.
   Метаданные, открытие, классификация хода, подсказки, рампа.
   Чистые функции: DOM не трогает, состояние не меняет.
   Стартовые реплики рантайма владеет game.js — здесь их нет.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util;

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
    }
  ];

  var TRAP_MSG = {
    develop: "Клетка под боем!",
    hunt: "Отомстят! Подумай.",
    shield: "Всё ещё подставляешь!"
  };

  function get(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return LIST[0];
  }

  /* ---------- Открытие режимов ---------- */
  function isUnlocked(id, state) {
    var m = get(id);
    if (!m.unlock) return true;
    return Object.keys(m.unlock).every(function (req) {
      return state.modes[req] && state.modes[req].missions >= m.unlock[req];
    });
  }
  function unlockedList(state) {
    return LIST.filter(function (m) { return isUnlocked(m.id, state); });
  }

  /* ---------- Классификация: зевок / цель / ловушка / безопасно ----------
     Порядок важен: ход, после которого огр забирает фигуру, — зевок,
     даже если он похож на цель или на спасение. */
  function matches(list, m) {
    return (list || []).some(function (x) { return x.from === m.from && x.to === m.to; });
  }
  function classify(task, m, e) {
    if (e.hanging.length > 0 || (m.capture && e.victimGuarded && e.moverAttacked)) {
      return { kind: "blunder", msg: "Огр заберёт фигуру!" };
    }
    if (matches(task.good, m)) return { kind: "goal", msg: "Верно! Шаг к башне." };
    if (matches(task.traps, m)) {
      return { kind: "trap", msg: TRAP_MSG[task.mode] || TRAP_MSG.develop };
    }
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
    return "Огр атакует одну развитую фигуру, оставляя спасение.";
  }

  U.modes = {
    list: LIST,
    get: get,
    isUnlocked: isUnlocked,
    unlockedList: unlockedList,
    classify: classify,
    hint: hint,
    ramp: ramp,
    ogreGoal: ogreGoal
  };
})();