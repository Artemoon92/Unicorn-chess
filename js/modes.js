/* ============================================================
   modes.js — каталог троп и правила приёма (блок F + блок H, 0.8.0).
   Подключается после game.js, до rewards.js.
   0.8.0 (раунд 0.8, блок H — справедливы́й приём): зевок определяется
   ТОЛЬКО оценкой перебора (ход хуже лучшего на DROP). Перебор видит
   связки, уже висящие до хода фигуры и выгодность размена — карта
   атак на это не способна, поэтому её грубые признаки больше не
   приговор: раньше зевком клеймился любой ход, после которого есть
   ЛЮБАЯ наша незащищённая фигура под боем (даже висевшая до хода и
   не связанная с ходом ребёнка), фигура под боем только СВЯЗАННОГО
   нападающего (огр её не ел — урок врал), и выгодное взятие
   защищённой фигуры. С раунда 0.8 второй зевок ещё и снимает очки
   рейтинга, поэтому ложный зевок стал несправедливым минусом.
   Запасной путь (оценок хода нет — крайний emergency в gen) судит
   только по НОВЫМ висящим фигурам, появившимся из-за этого хода
   (пересечение hanging и newlyAttacked). Порядок разбора прежний:
   цель ПЕРВОЙ → зевок → ловушка → safe. DROP=1.0, глубины, бюджеты
   и пороги приёма не менялись; генератор не менялся — отпечаток
   «то же семя → та же задача» тот же.
   0.8.0 (тексты): щит больше не говорит «можно было съесть
   нападающего», если лучший ход был не взятием; исправлены две
   опечатки «съет» → «съест». Заголовок версии приведён к метке
   (в шапке значилось 0.5.10, метка файла была 0.5.11).
   0.5.11: охота — только взятия (перебор), ловушки = проигрышные
   взятия; щит — «спасено, но…» честно (shieldRescued); развитие —
   напряжение/принципы/рокировка/«тактика важнее». Фразы простые.
   0.5.10 (приём зевка): добавлен порог DROP=1.0 — ход считается
   зевком, если он хуже лучшего хода на DROP и более пешки.
   0.5.6 (развитие): пять принципов; причины «не цель».
   0.5.4: в развитии цель = тематический ход; прочие — «не цель».
   0.5.0 (чистка E): убран мёртвый ramp/DIFF_RAMP.
   0.4.6: эксперт — pickBase/get/list.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess;
var U_ = CFG.SIDE_U, N = CFG.BOARD_SIZE;

function fileOf(i) { return i % N; }
function rankOf(i) { return Math.floor(i / N); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === N - 1; }

var list = [
  {
    id: "develop", title: "Развивай фигуры", kid: "Развивай фигуры", icon: "flag",
    unlock: null,
    goal: "Выводи коней и слонов к центру, занимай центр пешками d и e, сделай рокировку."
  },
  {
    id: "hunt", title: "Найди взятие", kid: "Найди взятие", icon: "sword",
    unlock: null,
    goal: "Съешь фигуру огра и не потеряй свою. Защищённую можно брать более дешёвой."
  },
  {
    id: "shield", title: "Щит", kid: "Спаси фигуру", icon: "shield", unlock: null,
    goal: "Твоя фигура под боем. Спаси её: уведи, закрой или съешь того, кто нападает."
  },
  {
    id: "expert", title: "Эксперт", kid: "Эксперт", icon: "mask",
    unlock: CFG.MODE_UNLOCK.expert,
    goal: "Тип задачи спрятан. Определи сам: развивайся, бери или спасай."
  }
];

function get(id) {
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return list[0];
}
function isUnlocked(id, st) {
  var m = get(id);
  if (!m.unlock) return true;
  if (m.unlock.castle != null) return st.castlesDone >= m.unlock.castle;
  return Object.keys(m.unlock).every(function (k) {
    return st.modes[k].missions >= m.unlock[k];
  });
}
function unlockedList(st) { return list.filter(function (m) { return isUnlocked(m.id, st); }); }
function pickBase(rng) {
  var bases = ["develop", "hunt", "shield"];
  return bases[rng.int(bases.length)];
}

/* ---------- Приём хода ---------- */
var DROP = 1.0;

function matches(arr, m) {
  if (!arr) return false;
  for (var i = 0; i < arr.length; i++) if (arr[i].from === m.from && arr[i].to === m.to) return true;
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
/* 0.8: висящие фигуры, появившиеся ИМЕННО из-за этого хода.
   hanging — все наши под боем без защиты после хода;
   newlyAttacked — те, кого до хода не били. Пересечение = новые.
   Нужно только запасному пути, когда оценок хода нет. */
function newlyHanging(e) {
  if (!e || !e.hanging || !e.hanging.length) return [];
  var nw = e.newlyAttacked || [];
  return e.hanging.filter(function (i) { return nw.indexOf(i) >= 0; });
}

function classify(task, m, e) {
  /* Цель проверяется первой — правильный ход не наказывается. */
  if (matches(task.good, m)) return { kind: "goal", msg: "Верно!" };
  var sc = scoreOf(task, m);
  var losing;
  if (sc != null && task.best != null) {
    /* 0.8: приговор только по перебору — он видит связки, уже
       висящие фигуры и выгодность взятия. Порог DROP прежний. */
    losing = sc <= task.best - DROP;
  } else {
    /* Запасной путь: оценок нет (крайний emergency). Судим только
       по новым висящим фигурам, а не по всем под боем. */
    losing = newlyHanging(e).length > 0;
  }
  if (losing) return { kind: "blunder", msg: "Огр съест твою фигуру! Проверь, кто её бьёт." };
  if (matches(task.traps, m)) return { kind: "trap", msg: trapMsg(task, m) };
  return { kind: "safe", msg: safeMsg(task, m) };
}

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

function safeMsg(task, m) {
  var base = task.baseMode || task.mode;
  if (base === "develop") return developReason(task, m);
  if (base === "hunt") return "Это взятие не самое выгодное. Поищи, где можно съесть больше.";
  if (base === "shield") {
    if (shieldRescued(task, m)) {
      /* 0.8: про «съесть нападающего» говорим только если лучший
         ход действительно был взятием. */
      var canEat = (task.good || []).some(function (g) { return g.capture; });
      return canEat
        ? "Фигура спасена, но можно было съесть нападающего и выиграть больше."
        : "Фигура спасена, но был ход сильнее.";
    }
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

function hint(task) { return task.hint || null; }

function ogreGoal(id) {
  if (id === "develop") return "Огр мешает развитию: делает лишние ходы и подставляет свои фигуры.";
  if (id === "hunt") return "Огр соблазняет взятиями: на вид фигура даровая, но после взятия ты потеряешь свою.";
  if (id === "shield") return "Огр нападает на твою фигуру. Не заметишь — он её съест.";
  return "Огр спрятал тип задачи. Смотри на доску, а не на подсказку.";
}

U.modes = {
  list: list, get: get, isUnlocked: isUnlocked, unlockedList: unlockedList,
  pickBase: pickBase, classify: classify, hint: hint, ogreGoal: ogreGoal
};
})();