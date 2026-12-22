/* ============================================================
   modes.js — каталог троп и правила приёма (блок F, 0.5.8).
   0.5.8: ВСЕ детские фразы упрощены (ребёнок 5 лет, читает по
   слогам): короткие слова и предложения. Щит: «фигура спасена, но
   можно было съесть врага» вместо ложного «фигура под боем».
   0.5.6 (развитие): пять принципов; причины «не цель» под сценарий
   ребёнка.
   0.5.2 (охота): приём — СНАЧАЛА цель; тексты про выгодное взятие.
   0.5.0: убран мёртвый ramp(); уровень растёт от solved в game.js.
   0.4.2: в развитии цель = тематический ход; прочие — «не цель».
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess;
var DROP = 1.0;
var BASE = ["develop", "hunt", "shield"];

var LIST = [
  {
    id: "develop", title: "Развитие", kid: "Развивай фигуры", icon: "flag", unlock: null,
    goal: "Выводи коней и слонов. Займи середину. Спрячь короля. Огр зевнул — бей!"
  },
  {
    id: "hunt", title: "Охота", kid: "Найди взятие", icon: "sword", unlock: null,
    goal: "Съешь фигуру огра и не потеряй свою. Пешкой можно съесть ферзя!"
  },
  {
    id: "shield", title: "Щит", kid: "Спаси фигуру", icon: "shield", unlock: null,
    goal: "Твою фигуру бьют. Спаси её: уведи, закрой или съешь врага."
  },
  {
    id: "expert", title: "Эксперт", kid: "Догадайся сам", icon: "mask", unlock: { castle: 1 },
    goal: "Сам догадайся, что делать. Подсказка после ошибки."
  }
];

function get(id) {
  for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
  return LIST[0];
}
function isUnlocked(id, st) {
  var m = get(id);
  if (!m.unlock) return true;
  if (m.unlock.castle != null) return (st.castlesDone || 0) >= m.unlock.castle;
  return Object.keys(m.unlock).every(function (k) {
    return (st.modes[k] ? st.modes[k].missions : 0) >= m.unlock[k];
  });
}
function unlockedList(st) {
  return LIST.filter(function (m) { return isUnlocked(m.id, st); });
}
function pickBase(rng) { return BASE[rng.int(BASE.length)]; }
function ogreGoal(id) {
  if (id === "develop") return "Огр мешает и подставляет фигуры.";
  if (id === "hunt") return "Огр манит: съешь — и потеряешь свою.";
  if (id === "shield") return "Огр бьёт твою фигуру. Не заметишь — съест.";
  return "Огр спрятал тип задачи. Смотри на доску.";
}
function matches(list, m) {
  if (!list) return false;
  for (var i = 0; i < list.length; i++) {
    if (list[i].from === m.from && list[i].to === m.to) return true;
  }
  return false;
}
function scoreOf(task, m) {
  if (!task.scores) return null;
  for (var i = 0; i < task.scores.length; i++) {
    var s = task.scores[i];
    if (s.move.from === m.from && s.move.to === m.to) return s.score;
  }
  return null;
}
function fileOf(i) { return C.fileOf(i); }
function rankOf(i) { return C.rankOf(i); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === C.SIZE - 1; }

/* Спасена ли фигура после хода (для честного текста щита). */
function shieldRescued(task, m) {
  var map = task.map;
  if (!map) return false;
  var side = task.side, en = C.opponent(side);
  var hang = [];
  for (var i = 0; i < task.pos.b.length; i++) {
    var p = task.pos.b[i];
    if (p && p.s === side && map[en][i].length && !map[side][i].length) hang.push(i);
  }
  if (!hang.length) return true;
  var e = C.evaluateMove(task.pos, m, map);
  return hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
}

/* Причина «не цель» в развитии — коротко, по слогам. */
function developReason(task, m) {
  if (task.good && task.good[0] && (task.good[0].capture || (task.best != null && task.best >= 500))) {
    return "Огр зевнул! Съешь фигуру или поставь мат.";
  }
  if (m.castle) return "Рокировка потом. Сейчас выведи коня и слона.";
  var p = task.pos.b[m.from];
  if (!p) return "Выведи фигуру в середину.";
  var home = task.side === CFG.SIDE_U ? 7 : 0;
  var fr = fileOf(m.from), tr = rankOf(m.from), tt = rankOf(m.to);
  if (p.t === "R") {
    if (tr === home && tt === home) return "Ладья тут не нужна. Выведи коня и слона.";
    return "Ладья пока ждёт. Выведи коня и слона.";
  }
  if (p.t === "Q") return "Ферзя рано. Сначала конь и слон.";
  if (p.t === "K") return "Король пока дома. Лучше рокировка.";
  if (p.t === "N" || p.t === "B") {
    if (isRim(m.to)) return (p.t === "N" ? "Конь" : "Слон") + " на краю слаб. Иди в середину.";
    if (tr !== home) return "Не ходи одной фигурой два раза. Выведи другую.";
    return "Выведи фигуру в середину.";
  }
  if (p.t === "P") {
    if (fr === 0 || fr === 7) return "Крайняя пешка не помогает. Иди в середину.";
    if (!(fr === 3 || fr === 4)) return "Иди пешкой в середину: d или e.";
    return "Выведи фигуру или займи середину.";
  }
  return "Выведи фигуру или займи середину.";
}
function safeMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "develop") return developReason(task, m);
  if (base === "hunt") return "Можно съесть больше. Ищи лучший удар.";
  if (base === "shield") {
    if (shieldRescued(task, m)) return "Фигура спасена. Но можно было съесть врага!";
    return "Фигура ещё под боем. Спаси её.";
  }
  return "Хорошо, но найдём лучше.";
}
function trapMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "hunt") return "Так ты потеряешь свою фигуру. Ищи безопасный удар.";
  if (base === "shield") return "Так не спасти: огр съест фигуру. Уведи или закрой.";
  return "Так ты потеряешь фигуру. Подумай ещё.";
}

function classify(task, m, e) {
  /* Цель проверяется первой — правильный ход не наказывается. */
  if (matches(task.good, m)) return { kind: "goal", msg: "Верно!" };
  var sc = scoreOf(task, m);
  var losing = (e.hanging && e.hanging.length > 0) ||
               (m.capture && e.victimGuarded && e.moverAttacked) ||
               (sc != null && task.best != null && sc <= task.best - DROP);
  if (losing) return { kind: "blunder", msg: "Огр съест фигуру! Проверь, кто бьёт." };
  if (matches(task.traps, m)) return { kind: "trap", msg: trapMsg(task, m) };
  return { kind: "safe", msg: safeMsg(task, m) };
}
function hint(task) { return task.hint || null; }

U.modes = {
  list: LIST, BASE: BASE, get: get, isUnlocked: isUnlocked,
  unlockedList: unlockedList, pickBase: pickBase, classify: classify,
  hint: hint, ogreGoal: ogreGoal
};
})();
