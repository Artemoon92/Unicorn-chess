/* ============================================================
   modes.js — каталог троп и правила приёма (блок F, 0.5.6).
   0.5.6 (развитие): текст цели — пять принципов (центр, лёгкие
   раньше ферзя, рокировка, минимум лишних ходов, тактика важнее).
   Причины «не цель» расширены под сценарий ребёнка: ладья по
   последнему ряду, ранний ферзь, повтор фигурой, крайняя/
   нецентральная пешка, рокировка не вовремя, «наказывай зевок».
   0.5.2 (охота): приём — СНАЧАЛА цель, потом зевок/ловушка/безопасно;
   тексты охоты — про выгодное взятие.
   0.5.0: убран мёртвый ramp(); уровень растёт от solved в game.js.
   0.4.2: в развитии цель = тематический ход; прочие безопасные —
   «не цель» с объяснением; зевки и ловушки как раньше.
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
    goal: "Дебют: займи центр пешками d/e, выводи коней и слонов раньше ферзя, рокируй. Цель — правильный развивающий ход (или тактика, если соперник зевнул); прочие ходы — «не цель» с подсказкой причины."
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
  if (id === "develop") return "Огр мешает развитию: делает лишние ходы и ставит фигуры под бой.";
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

/* Причина «не цель» в развитии (0.5.6): пять принципов + сценарий ребёнка. */
function developReason(task, m) {
  /* Тактика важнее догм: если цель — выигрышное взятие/мат. */
  if (task.good && task.good[0] && (task.good[0].capture || (task.best != null && task.best >= 500))) {
    return "Соперник зевнул фигуру или мат — наказывай, а не следуй догмам.";
  }
  if (m.castle) return "Рокировка полезна, но сейчас важнее развить лёгкие фигуры и занять центр.";
  var p = task.pos.b[m.from];
  if (!p) return "Хорошо, но сейчас важнее развить фигуру к центру.";
  var home = task.side === CFG.SIDE_U ? 7 : 0;
  var fr = fileOf(m.from), tr = rankOf(m.from), tt = rankOf(m.to);
  if (p.t === "R") {
    if (tr === home && tt === home) return "Ладья по последнему ряду не помогает: сначала развей лёгкие фигуры и займи центр, потом ладье откроется линия.";
    return "Ладье пока нужна открытая линия: сначала кони, слоны и центр.";
  }
  if (p.t === "Q") return "Ферзя рано выводить: его прогонят с темпом. Сначала кони и слоны.";
  if (p.t === "K") return "Король в дебюте стоит дома; лучше рокировка — она и короля уводит, и ладью включает.";
  if (p.t === "N" || p.t === "B") {
    if (isRim(m.to)) return (p.t === "N" ? "Конь" : "Слон") + " на краю доски слаб: выводи к центру.";
    if (tr !== home) return "Не ходи одной фигурой дважды без причины: сначала развей остальные лёгкие фигуры.";
    return "Хорошо, но сейчас важнее развить фигуру к центру или занять центр пешкой.";
  }
  if (p.t === "P") {
    if (fr === 0 || fr === 7) return "Крайние пешки развития не дают: займи центр пешками d/e.";
    if (!(fr === 3 || fr === 4)) return "Двигай центральные пешки d/e: они захватывают центр.";
    return "Хорошо, но сейчас важнее развить фигуру к центру или занять центр пешкой.";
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
