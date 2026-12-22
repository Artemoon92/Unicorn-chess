/* ============================================================
   modes.js — каталог троп и правила приёма (блок F, 0.5.2).
   0.5.2 (охота): приём — СНАЧАЛА цель, потом зевок/ловушка/безопасно.
   Правильный ход не наказывается из-за висящей несвязанной фигуры
   или из-за «жертва защищена» (пешка берёт ферзя — зачёт). Тексты
   охоты — про выгодное взятие, а не только про незащищённую фигуру.
   0.5.0 (чистка E): убран мёртвый ramp() — таблица DIFF_RAMP
   не использовалась с блока F; уровень растёт от solved в
   game.js, тематика хода проверяется в gen.js. Каталог и приём
   без изменений.
   0.4.2 (правка развития по отзыву ребёнка): в развитии цель =
   ТЕМАТИЧЕСКИЙ ход (вывод коня/слона к центру, центральная пешка).
   Прочие безопасные ходы — «не цель» с объяснением причины, а не
   молчаливый зачёт; зевки и ловушки как раньше. Охота/щит/эксперт
   прежние.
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
    goal: "Дебют: выводи коней и слонов к центру, двигай центральные пешки d/e. Цель засчитывается только за тематический ход; прочие безопасные ходы — «не цель» с подсказкой причины."
  },
  {
    id: "hunt", title: "Охота", kid: "Найди взятие", icon: "sword", unlock: null,
    goal: "Найди выгодное взятие: забери фигуру так, чтобы выиграть материал. Равные по выгоде взятия тоже засчитываются; защищённую фигуру можно брать, если атакующий дешевле."
  },
  {
    id: "shield", title: "Щит", kid: "Спаси фигуру", icon: "shield", unlock: null,
    goal: "Найди свою фигуру под боем и спаси: уведи, защити или съешь атакующего."
  },
  {
    id: "expert", title: "Эксперт", kid: "Определи сам", icon: "mask", unlock: { castle: 1 },
    goal: "Случайная скрытая тропа: ребёнок сам определяет, что здесь надо сделать; тип раскрывается после первой ошибки."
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
  if (id === "develop") return "Огр мешает развитию: ставит фигуры под бой и ловит на краю.";
  if (id === "hunt") return "Огр соблазняет взятиями: на вид даровое взятие на деле теряет материал.";
  if (id === "shield") return "Огр нападает на твою фигуру: не заметишь — заберёт.";
  return "Огр прячет тип задачи: смотри на доску, а не на подсказку.";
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

/* Причина «не цель» в развитии (0.4.2). */
function developReason(task, m) {
  var p = task.pos.b[m.from];
  if (!p) return "Хорошо, но сейчас важнее развить фигуру к центру.";
  if (p.t === "N" && isRim(m.to)) return "Конь на краю доски — там он слаб и бьёт мало клеток. Выводи коня к центру.";
  if (p.t === "B" && isRim(m.to)) return "Слон на краю — мало диагоналей. Ставь слона ближе к центру.";
  if (p.t === "Q") return "Ферзь в дебюте рано: его прогонят с темпом. Сначала кони и слоны.";
  if (p.t === "K") return "Король в дебюте стоит дома. Развивай лёгкие фигуры и захватывай центр.";
  if (p.t === "R") return "Ладье пока нужна открытая линия: сначала кони, слоны и центр.";
  if (p.t === "P" && !(fileOf(m.from) === 3 || fileOf(m.from) === 4)) {
    return "Двигай центральные пешки d/e: они захватывают центр. Крайние пешки развития не дают.";
  }
  return "Хорошо, но сейчас важнее развить фигуру к центру или занять центр пешкой.";
}
function safeMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "develop") return developReason(task, m);
  if (base === "hunt") return "Это не самое выгодное взятие. Ищи взятие, которое выигрывает больше материала.";
  if (base === "shield") return "Фигура под боем осталась. Уведи её, защити или съешь атакующего.";
  return "Хорошо, но найдём лучше.";
}
function trapMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "hunt") return "Это взятие теряет материал: жертва защищена или после взятия фигуру отберут. Ищи выгодное взятие.";
  if (base === "shield") return "Так фигура не спасается: огр заберёт её. Уведи или защити.";
  return "Этот ход теряет материал: огр ответит сильнее.";
}

function classify(task, m, e) {
  /* 0.5.2: цель проверяется первой — правильный ход не наказывается. */
  if (matches(task.good, m)) return { kind: "goal", msg: "Верно!" };
  var sc = scoreOf(task, m);
  var losing = (e.hanging && e.hanging.length > 0) ||
               (m.capture && e.victimGuarded && e.moverAttacked) ||
               (sc != null && task.best != null && sc <= task.best - DROP);
  if (losing) return { kind: "blunder", msg: "Огр заберёт фигуру! Проверь защиту." };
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
