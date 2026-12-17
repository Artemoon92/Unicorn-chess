/* ============================================================
   gen.js — генерация задач из реальных партий (§6). Шестой <script>.
   0.3.0 (A+B): партию играет движок (низкий уровень), мотивы —
   его естественные ошибки, а не случайный зевок. Ответ огра во
   двухходовой охоте — лучший тихий ход движка; если лучший ход
   движка — взятие, тихий ответ подбирается перебором. Без
   движка — прежняя эвристика, игра не падает.
   Партия не перезапускается с начала на каждой попытке: она
   продолжается сегментами вглубь, дебютные ходы не оплачиваются
   повторно.
   БЮДЖЕТ СЧИТАЕТСЯ В ХОДАХ, НЕ ВО ВРЕМЕНИ: обрезка по часам
   делала результат зависимым от нагрузки машины и ломала
   «Ещё раз». Одинаковый сид → одинаковая работа → та же задача.
   Развитие: дебют, урок «выводи фигуры в центр». Охота/Щит:
   миттельшпиль, искомая фигура НЕ подсвечена. Исключение
   генератора не валит UI: попытка режима в try/catch, дальше
   сертифицированный банк и аварийный выход.
   Константы ENGINE_* переедут в config на шаге config.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util;
var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;

var START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
var PLAY_LEVEL = 1;      /* слабый уровень розыгрыша */
var REPLY_LEVEL = 2;     /* ответ огра чуть сильнее */
var ENGINE_GAMES = 4;    /* партий с движком на задачу */
var HEUR_GAMES = 40;     /* партий эвристикой (без движка) */

function engineOn() { return !!(U.engine && U.engine.available()); }
function fileOf(i) { return C.fileOf(i); }
function rankOf(i) { return C.rankOf(i); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === N - 1; }
function isCenterFile(i) { var f = fileOf(i); return f >= 2 && f <= 5; }
function forward(m) { return rankOf(m.to) < rankOf(m.from); }
function homeRank(side) { return side === U_ ? 7 : 0; }

/* ---------- Легальность и висящие фигуры (предикаты 0.2.1) ---------- */
function legalPos(pos) {
  if (C.kingSq(pos, U_) < 0 || C.kingSq(pos, O_) < 0) return false;
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (!p) continue;
    var r = rankOf(i);
    if (p.t === "P" && (r === 0 || r === N - 1)) return false;
    if (p.s === O_ && r === N - 1) return false;
    if (p.s === U_ && r === 0) return false;
  }
  return !C.inCheck(pos, U_) && !C.inCheck(pos, O_);
}
function hangingSquares(pos, map, side) {
  var en = C.opponent(side), out = [];
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (p && p.s === side && map[en][i].length && !map[side][i].length) out.push(i);
  }
  return out;
}
function enemyHanging(pos, map) { return hangingSquares(pos, map, O_); }

/* ---------- Эвристика (запасной путь без движка) ---------- */
function scoreMove(pos, m, e, allowCaptures) {
  var p = pos.b[m.from], s = 0;
  if (m.capture) s += allowCaptures ? 2 : -100;
  if (e.givesCheck) s -= 6;
  if (p.t === "K") s -= 8;
  if (p.t === "P") {
    var two = Math.abs(rankOf(m.to) - rankOf(m.from)) === 2;
    if (two && isCenterFile(m.from)) s += 4;
    else if (isRim(m.from) || fileOf(m.from) === 1 || fileOf(m.from) === 6) s -= 3;
    else s += 1;
  }
  if (p.t === "N" || p.t === "B") {
    if (rankOf(m.from) === homeRank(p.s)) s += isRim(m.to) ? -4 : (isCenterFile(m.to) ? 4 : 2);
    else s += 1;
  }
  if (p.t === "R" || p.t === "Q") s += 1;
  if (e.hanging.length) s -= 6;
  if (e.moverAttacked && !e.moverGuarded) s -= 6;
  return s;
}
function pickHeuristic(pos, rng, allowCaptures) {
  var ms = C.legalMoves(pos, pos.turn);
  if (!ms.length) return null;
  var map = C.attackMap(pos);
  var best = null, bs = -1e9;
  ms.forEach(function (m) {
    var e = C.evaluateMove(pos, m, map);
    var s = scoreMove(pos, m, e, allowCaptures) + rng.next() * 2;
    if (s > bs) { bs = s; best = m; }
  });
  return best;
}

/* ---------- Сегмент партии: движок, иначе эвристика ----------
   Дописывает в snaps позиции с ходом ребёнка, прошедшие legalPos.
   Партия не прерывается на шахе — такие позиции просто не годятся
   в задачи. Возвращает конечную позицию или null, если ходов нет
   (мат/пат) — партия окончена. Никаких часов: только счёт ходов. */
function playSegment(pos, startPly, plies, rng, useEngine, snaps) {
  for (var i = 0; i < plies; i++) {
    var m = null;
    if (useEngine) m = U.engine.bestMove(pos, PLAY_LEVEL, rng);
    if (!m) m = pickHeuristic(pos, rng, startPly + i >= 6);
    if (!m) return null;
    pos = C.applyMove(pos, m);
    var ply = startPly + i + 1;
    if (pos.turn === U_ && legalPos(pos)) snaps.push({ pos: pos, ply: ply, done: false });
  }
  return pos;
}

/* ---------- Мотивы ---------- */
function developAt(pos, level, rng) {
  var map = C.attackMap(pos);
  if (hangingSquares(pos, map, U_).length) return null;
  var good = [], traps = [];
  C.legalMoves(pos, U_).forEach(function (m) {
    var p = pos.b[m.from], e = C.evaluateMove(pos, m, map);
    var dev = (p.t === "N" || p.t === "B") && rankOf(m.from) === homeRank(U_) && forward(m) && !isRim(m.to);
    var cp = p.t === "P" && Math.abs(rankOf(m.to) - rankOf(m.from)) === 2 && isCenterFile(m.from);
    if ((dev || cp) && e.moverSafe && !e.hanging.length) good.push(m);
    var weak = p.t === "P" && (isRim(m.from) || fileOf(m.from) === 1 || fileOf(m.from) === 6);
    var rimN = p.t === "N" && isRim(m.to);
    if (weak || rimN || e.hanging.length) traps.push(m);
  });
  if (good.length && traps.length) return finish(pos, "develop", level, rng.seed, good, traps, map, "opening");
  return null;
}
function shieldAt(pos, level, rng) {
  var map = C.attackMap(pos);
  var hang = hangingSquares(pos, map, U_);
  if (hang.length !== 1 || enemyHanging(pos, map).length) return null;
  var good = [], traps = [];
  C.legalMoves(pos, U_).forEach(function (m) {
    var e = C.evaluateMove(pos, m, map);
    var resolves = hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
    /* Решение не должно быть зевком по classify: взятие в защищённую
       клетку, где нашу фигуру побьют, — не спасение, а размен. */
    var notBlunderCap = !(m.capture && e.victimGuarded && e.moverAttacked);
    if (!e.hanging.length && resolves && (e.moverSafe || e.moverGuarded) && notBlunderCap) good.push(m);
    if (e.hanging.length && hang.indexOf(m.from) >= 0) traps.push(m);
  });
  if (good.length && traps.length) return finish(pos, "shield", level, rng.seed, good, traps, map, "middlegame");
  return null;
}
/* Охота: один проход по ходам собирает и даровое взятие, и ловушку. */
function huntAt(pos, level, rng) {
  var map = C.attackMap(pos);
  if (enemyHanging(pos, map).length !== 1 || hangingSquares(pos, map, U_).length) return null;
  var cap = null, traps = [];
  C.legalMoves(pos, U_).forEach(function (m) {
    if (!m.capture) return;
    var e = C.evaluateMove(pos, m, map);
    if (e.victimGuarded) { traps.push(m); return; }
    if (!cap && e.moverSafe && !e.hanging.length) cap = m;
  });
  if (!cap || !traps.length) return null;   /* задача обязана иметь ловушку */
  var steps = [{ good: [cap], traps: traps, pos: pos, map: map }];
  if (level >= 4 && rng.chance(0.5)) {
    var after0 = C.applyMove(pos, cap);
    var rep = engineOn() ? U.engine.quietMove(after0, REPLY_LEVEL, rng) : null;
    var st = rep ? secondStep(after0, rep) : null;
    if (!st) {
      var reps = util.rng(rng.seed + 7).shuffle(C.legalMoves(after0, O_)).slice(0, 30);
      for (var r = 0; r < reps.length; r++) {
        st = secondStep(after0, reps[r]);
        if (st) break;
      }
    }
    if (st) steps.push(st);
  }
  var t = finish(pos, "hunt", level, rng.seed, [cap], traps, map, "middlegame");
  t.steps = steps;
  t.stepIndex = 0;
  return t;
}
function secondStep(after0, rep) {
  if (!rep || rep.capture) return null;
  var p1 = C.applyMove(after0, rep);
  if (!legalPos(p1)) return null;
  var m1 = C.attackMap(p1);
  if (enemyHanging(p1, m1).length !== 1 || hangingSquares(p1, m1, U_).length) return null;
  var cap1 = null, traps1 = [];
  C.legalMoves(p1, U_).forEach(function (m) {
    if (!m.capture) return;
    var e = C.evaluateMove(p1, m, m1);
    if (e.victimGuarded) { traps1.push(m); return; }
    if (!cap1 && e.moverSafe && !e.hanging.length) cap1 = m;
  });
  if (!cap1) return null;
  return { good: [cap1], traps: traps1, pos: p1, map: m1, reply: rep };
}

/* ---------- Поиск: партии продолжаются вглубь, не сызнова ----------
   Каждая партия доигрывается сегментами до maxPlies; новые снимки
   проверяются сразу, уже проверенные не пересматриваются. Общий
   бюджет workBudget — число сыгранных ходов на задачу, одинаковое
   при любом седе и любой скорости машины. */
function taskFromGames(rng, level, segPlies, minPly, at, maxPlies, workBudget) {
  var useEngine = engineOn();
  var games = useEngine ? ENGINE_GAMES : HEUR_GAMES;
  var spent = 0;
  for (var g = 0; g < games; g++) {
    if (spent >= workBudget) break;
    var pos = C.fromStr(START_FEN);
    if (!pos) break;
    var ply = 0, snaps = [];
    while (pos && ply < maxPlies && spent < workBudget) {
      var seg = Math.min(segPlies, maxPlies - ply, workBudget - spent);
      pos = playSegment(pos, ply, seg, rng, useEngine, snaps);
      ply += seg;
      spent += seg;
      for (var s = 0; s < snaps.length; s++) {
        var sn = snaps[s];
        if (sn.done || sn.ply < minPly) continue;
        sn.done = true;
        var t = at(sn.pos, level, rng);
        if (t) return t;
      }
      if (!pos) break;
    }
  }
  return null;
}
function developTask(rng, level) {
  return taskFromGames(rng, level, 12, 4, developAt, 12, 48);
}
function shieldTask(rng, level) {
  return taskFromGames(rng, level, 20, 8, shieldAt, 32, 96);
}
function huntTask(rng, level) {
  return taskFromGames(rng, level, 20, 8, huntAt, 40, 120);
}

/* ---------- Сборка задачи ---------- */
function finish(pos, mode, level, seed, good, traps, map, stage) {
  var hintMove = good[0] || null;
  return {
    pos: pos, mode: mode, level: level, seed: seed,
    ramp: CFG.DIFF_RAMP[util.clamp(level - 1, 0, CFG.DIFF_RAMP.length - 1)],
    good: good, traps: traps, map: map, stage: stage,
    hint: hintMove ? { piece: hintMove.from, square: hintMove.to } : null,
    brief: mode
  };
}

/* ---------- Сертифицированный банк (полные FEN) ---------- */
var CERTIFIED = {
  develop: [
    "4k3/7b/8/8/8/8/4P3/1N2K3 w - - 0 1",
    "4k3/7b/8/8/8/8/1P2P3/1N2K3 w - - 0 1",
    "r1bqkbnr/pppp1ppp/2n2n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
    "rnbqkbnr/ppp1pppp/8/3p4/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 2"
  ],
  hunt: [
    "6k1/8/6p1/3p3n/8/8/8/3QK3 w - - 0 1",
    "6k1/8/1p4p1/n2p3n/8/8/8/R2QK3 w - - 0 1",
    "6k1/8/6p1/4p2n/2B5/8/8/3QK3 w - - 0 1",
    "6k1/8/6p1/3p3n/8/8/8/R2QK3 w - - 0 1"
  ],
  shield: [
    "4r1k1/6p1/8/8/4N3/8/1P6/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4N3/8/1P1P4/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4R3/8/1P4PP/6K1 w - - 0 1",
    "6k1/6p1/2p5/8/1p6/2N5/6PP/6K1 w - - 0 1"
  ]
};
function validate(mode, pos, ramp) {
  if (!legalPos(pos)) return null;
  var all = C.legalMoves(pos, U_);
  if (!all.length) return null;
  var map = C.attackMap(pos);
  var hang = mode === "shield" ? hangingSquares(pos, map, U_) : null;
  if (mode === "shield" && !hang.length) return null;
  var good = [], traps = [];
  all.forEach(function (m) {
    var e = C.evaluateMove(pos, m, map);
    if (mode === "develop") {
      var p = pos.b[m.from];
      var dev = (p.t === "N" || p.t === "B") && forward(m) && !isRim(m.to);
      if (dev && e.moverSafe && !e.hanging.length) good.push(m);
      if (e.hanging.length || (p.t === "N" && isRim(m.to))) traps.push(m);
    } else if (mode === "hunt") {
      if (m.capture && !e.victimGuarded && e.moverSafe) good.push(m);
      if (m.capture && e.victimGuarded) traps.push(m);
    } else {
      var resolves = hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
      var notBlunderCap = !(m.capture && e.victimGuarded && e.moverAttacked);
      if (!e.hanging.length && resolves && (e.moverSafe || e.moverGuarded) && notBlunderCap) good.push(m);
      if (e.hanging.length && hang.indexOf(m.from) >= 0) traps.push(m);
    }
  });
  if (mode === "hunt" && good.length !== 1) return null;
  if (!good.length || !traps.length) return null;
  return { good: good, traps: traps, map: map };
}
function emergency(mode) {
  var pos = C.fromStr(CERTIFIED[mode][0]);
  var map = C.attackMap(pos);
  var v = validate(mode, pos, { guard: false, traps: 1 });
  if (!v) v = { good: C.legalMoves(pos, U_).slice(0, 1), traps: [], map: map };
  return { pos: pos, res: v };
}

/* ---------- Задача ---------- */
function makeTask(mode, level, seed) {
  var rng = util.rng(seed);
  var t = null;
  try {
    t = mode === "develop" ? developTask(rng, level)
      : mode === "shield" ? shieldTask(rng, level)
      : huntTask(rng, level);
  } catch (err) { t = null; }
  if (!t) {
    var bank = CERTIFIED[mode];
    for (var b = 0; b < bank.length && !t; b++) {
      var bp = C.fromStr(bank[b]);
      if (!bp) continue;
      var bv = validate(mode, bp, { guard: false, traps: 1 });
      if (bv) t = finish(bp, mode, level, seed, bv.good, bv.traps, bv.map, mode === "develop" ? "opening" : "middlegame");
    }
  }
  if (!t) {
    var em = emergency(mode);
    t = finish(em.pos, mode, level, seed, em.res.good, em.res.traps, em.res.map, "middlegame");
  }
  if (mode === "hunt" && !t.steps) {
    t.steps = [{ good: t.good, traps: t.traps, pos: t.pos, map: t.map }];
    t.stepIndex = 0;
  }
  return t;
}

/* ---------- Огр и наказание ---------- */
function ogreMove(pos, mode, seed) {
  var rng = util.rng(seed);
  if (engineOn()) {
    var m = U.engine.bestMove(pos, REPLY_LEVEL, rng);
    if (m) return m;
  }
  var moves = C.legalMoves(pos, O_).slice(0, CFG.GEN_MAX_CANDIDATES);
  if (!moves.length) return null;
  var best = null, bs = -1e9;
  moves.forEach(function (m) {
    var after = C.applyMove(pos, m);
    if (!C.hasAnyMove(after, U_)) return;
    var s = rng.next();
    if (m.capture) s += 2;
    if (s > bs) { bs = s; best = m; }
  });
  return best || moves[0];
}
function victimSquare(m) {
  return m.ep ? C.idx(C.fileOf(m.to), C.rankOf(m.from)) : m.to;
}
function punishMove(pos, childEval) {
  var targets = (childEval && childEval.hanging && childEval.hanging.length) ? childEval.hanging : null;
  var caps = C.legalMoves(pos, O_).filter(function (m) { return m.capture; });
  if (!caps.length) return null;
  function val(m) {
    var vs = victimSquare(m);
    var v = m.ep ? CFG.PIECE_VALUE.P : (pos.b[vs] ? CFG.PIECE_VALUE[pos.b[vs].t] : 0);
    var t = targets && targets.indexOf(vs) >= 0 ? 10 : 0;
    return v + t;
  }
  caps.sort(function (a, b) { return val(b) - val(a); });
  return caps[0];
}

U.gen = {
  makeTask: makeTask, ogreMove: ogreMove, punishMove: punishMove,
  validate: validate, hangingSquares: hangingSquares, legalPos: legalPos
};
})();