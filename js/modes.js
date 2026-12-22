/* ============================================================
   modes.js — каталог троп и правила приёма (блок F, 0.5.10).
   0.5.10: формулировки проще и естественнее (не по слогам):
   короткие предложения из простых слов. Логика приёма без
   изменений (цель первой; щит «спасено, но упущено большее»).
   0.5.8: упрощённые детские фразы; честный текст щита.
   0.5.6 (развитие): пять принципов; причины «не цель».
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
    goal: "Выводи коней и слонов, занимай центр пешками, прячь короля. Если огр зевнул — бей, а не развивайся."
  },
  {
    id: "hunt", title: "Охота", kid: "Найди взятие", icon: "sword", unlock: null,
    goal: "Съешь фигуру огра и не потеряй свою. Защищённую фигуру можно брать, если бьёшь более дешёвой: пешка может съесть ферзя."
  },
  {
    id: "shield", title: "Щит", kid: "Спаси фигуру", icon: "shield", unlock: null,
    goal: "Твоя фигура под боем. Спаси её: уведи, закрой или съешь того, кто нападает."
  },
  {
    id: "expert", title: "Эксперт", kid: "Догадайся сам", icon: "mask", unlock: { castle: 1 },
    goal: "Догадайся сам, что нужно сделать. Тип задачи откроется после первой ошибки."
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
  if (id === "develop") return "Огр мешает развитию: делает лишние ходы и подставляет свои фигуры.";
  if (id === "hunt") return "Огр соблазняет взятиями: на вид фигура даровая, но после взятия ты потеряешь свою.";
  if (id === "shield") return "Огр нападает на твою фигуру. Не заметишь — он её съест.";
  return "Огр спрятал тип задачи. Смотри на доску, а не на подсказку.";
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

/* Причина «не цель» в развитии — простыми словами. */
function developReason(task, m) {
  if (task.good && task.good[0] && (task.good[0].capture || (task.best != null && task.best >= 500))) {
    return "Огр зевнул фигуру или мат. Накажи его, а не развивайся дальше.";
  }
  if (m.castle) return "Рокировка пригодится позже. Сейчас важнее вывести коней и слонов.";
  var p = task.pos.b[m.from];
  if (!p) return "Выведи фигуру к центру или займи центр пешкой.";
  var home = task.side === CFG.SIDE_U ? 7 : 0;
  var fr = fileOf(m.from), tr = rankOf(m.from), tt = rankOf(m.to);
  if (p.t === "R") {
    if (tr === home && tt === home) return "Ладье пока нечего делать на последнем ряду. Сначала выведи коней и слонов и займи центр.";
    return "Ладье нужна открытая линия. Сначала кони, слоны и центр.";
  }
  if (p.t === "Q") return "Ферзя выводить рано: его прогонят, и ты потеряешь темп. Сначала кони и слоны.";
  if (p.t === "K") return "Король пока стоит дома. Лучше сделать рокировку.";
  if (p.t === "N" || p.t === "B") {
    if (isRim(m.to)) return (p.t === "N" ? "Конь" : "Слон") + " на краю доски слабее. Выводи его к центру.";
    if (tr !== home) return "Не ходи одной фигурой дважды без причины. Выведи следующую фигуру.";
    return "Выведи фигуру к центру или займи центр пешкой.";
  }
  if (p.t === "P") {
    if (fr === 0 || fr === 7) return "Крайняя пешка не помогает развитию. Займи центр пешкой d или e.";
    if (!(fr === 3 || fr === 4)) return "Займи центр пешкой d или e.";
    return "Выведи фигуру к центру или займи центр пешкой.";
  }
  return "Выведи фигуру к центру или займи центр пешкой.";
}
function safeMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "develop") return developReason(task, m);
  if (base === "hunt") return "Это взятие не самое выгодное. Поищи, где можно съесть больше.";
  if (base === "shield") {
    if (shieldRescued(task, m)) return "Фигура спасена, но можно было съесть нападающего и выиграть больше.";
    return "Фигура всё ещё под боем. Спаси её: уведи, закрой или съешь нападающего.";
  }
  return "Хорошо, но можно найти ход лучше.";
}
function trapMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "hunt") return "После этого взятия ты потеряешь свою фигуру. Ищи взятие, где ничего не теряешь.";
  if (base === "shield") return "Так фигуру не спасти: огр её съест. Уведи её, закрой или съешь нападающего.";
  return "Этот ход теряет фигуру. Огр ответит сильнее.";
}

function classify(task, m, e) {
  /* Цель проверяется первой — правильный ход не наказывается. */
  if (matches(task.good, m)) return { kind: "goal", msg: "Верно!" };
  var sc = scoreOf(task, m);
  var losing = (e.hanging && e.hanging.length > 0) ||
               (m.capture && e.victimGuarded && e.moverAttacked) ||
               (sc != null && task.best != null && sc <= task.best - DROP);
  if (losing) return { kind: "blunder", msg: "Огр съест твою фигуру! Проверь, кто её бьёт." };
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
