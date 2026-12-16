/* ============================================================
   gen.js — генерация задач из реальных партий (§6). Шестой <script>.
   Развитие: дебют, почти полная доска, урок «выводи фигуры в центр».
   Защита/Охота: миттельшпиль, искомая фигура НЕ подсвечена.
   Охота может быть в два хода: первый ход забирает фигуру без
   размена, тихий ответ огра открывает вторую даровую добычу.
   Позиции рождаются розыгрышем от начальной расстановки.
   Исключение генератора не валит UI: попытка режима обёрнута
   в try/catch, дальше сертифицированный банк и аварийный выход.
============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util;
var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
/* Ровно 64 клетки + " u": 16 чёрных + 32 точки (4 пустых ряда) + 16 своих. */
var START = "rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR u";

function fileOf(i) { return C.fileOf(i); }
function rankOf(i) { return C.rankOf(i); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === N - 1; }
function isCenterFile(i) { var f = fileOf(i); return f >= 2 && f <= 5; }
function forward(m) { return rankOf(m.to) < rankOf(m.from); }
function homeRank(side) { return side === U_ ? 7 : 0; }

/* ---------- Легальность и висящие фигуры ---------- */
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

/* ---------- Розыгрыш партии от начальной расстановки ---------- */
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
function playout(rng, plies, allowCaptures) {
  var pos = C.fromStr(START);
  if (!pos) return null;
  for (var i = 0; i < plies; i++) {
    var side = pos.turn;
    var ms = C.legalMoves(pos, side);
    if (!ms.length) break;
    var map = C.attackMap(pos);
    var best = null, bs = -1e9;
    ms.forEach(function (m) {
      var e = C.evaluateMove(pos, m, map);
      var s = scoreMove(pos, m, e, allowCaptures) + rng.next() * 2;
      if (s > bs) { bs = s; best = m; }
    });
    if (!best) break;
    pos = C.applyMove(pos, best);
    if (!legalPos(pos)) break;
  }
  return pos;
}

/* ---------- Развитие: дебют ---------- */
function developTask(rng, level) {
  for (var a = 0; a < CFG.GEN_MAX_ATTEMPTS; a++) {
    var plies = 4 + 2 * rng.int(3);
    var pos = playout(rng, plies, false);
    if (!pos || pos.turn !== U_ || !legalPos(pos)) continue;
    var map = C.attackMap(pos);
    if (hangingSquares(pos, map, U_).length) continue;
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
    if (good.length && traps.length) {
      return finish(pos, "develop", level, rng.seed, good, traps, map, "opening");
    }
  }
  return null;
}

/* ---------- Миттельшпиль: база с ходом огра ---------- */
function middlegameBase(rng) {
  var plies = 13 + 2 * rng.int(6);
  var pos = playout(rng, plies, true);
  if (!pos) return null;
  if (pos.turn !== O_) {
    var ms = C.legalMoves(pos, U_);
    if (ms.length) pos = C.applyMove(pos, ms[0]);
  }
  return pos;
}
function shieldTask(rng, level) {
  for (var a = 0; a < CFG.GEN_MAX_ATTEMPTS; a++) {
    var base = middlegameBase(rng);
    if (!base || base.turn !== O_) continue;
    var ms = util.rng(rng.seed + a).shuffle(C.legalMoves(base, O_)).slice(0, 40);
    for (var k = 0; k < ms.length; k++) {
      var pos = C.applyMove(base, ms[k]);
      if (!legalPos(pos)) continue;
      var map = C.attackMap(pos);
      var hang = hangingSquares(pos, map, U_);
      if (hang.length !== 1 || enemyHanging(pos, map).length) continue;
      var good = [], traps = [];
      C.legalMoves(pos, U_).forEach(function (m) {
        var e = C.evaluateMove(pos, m, map);
        var resolves = hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
        if (!e.hanging.length && resolves && (e.moverSafe || e.moverGuarded)) good.push(m);
        if (e.hanging.length && hang.indexOf(m.from) >= 0) traps.push(m);
      });
      if (good.length && traps.length) {
        return finish(pos, "shield", level, rng.seed, good, traps, map, "middlegame");
      }
    }
  }
  return null;
}
function freeCapture(pos, map) {
  var out = null;
  C.legalMoves(pos, U_).forEach(function (m) {
    if (!m.capture) return;
    var e = C.evaluateMove(pos, m, map);
    if (!e.victimGuarded && e.moverSafe && !e.hanging.length && !out) out = m;
  });
  return out;
}
function huntTask(rng, level) {
  var two = level >= 4 && rng.chance(0.5);
  for (var a = 0; a < CFG.GEN_MAX_ATTEMPTS; a++) {
    var base = middlegameBase(rng);
    if (!base || base.turn !== O_) continue;
    var ms = util.rng(rng.seed + a).shuffle(C.legalMoves(base, O_)).slice(0, 40);
    for (var k = 0; k < ms.length; k++) {
      var pos = C.applyMove(base, ms[k]);
      if (!legalPos(pos)) continue;
      var map = C.attackMap(pos);
      if (enemyHanging(pos, map).length !== 1 || hangingSquares(pos, map, U_).length) continue;
      var cap = freeCapture(pos, map);
      if (!cap) continue;
      var traps = C.legalMoves(pos, U_).filter(function (m) {
        if (!m.capture) return false;
        return C.evaluateMove(pos, m, map).victimGuarded;
      });
      var steps = [{ good: [cap], traps: traps, pos: pos, map: map }];
      if (two) {
        var after0 = C.applyMove(pos, cap);
        var rep = util.rng(rng.seed + a + 7).shuffle(C.legalMoves(after0, O_)).slice(0, 30);
        for (var r = 0; r < rep.length; r++) {
          if (rep[r].capture) continue; /* ответ огра не должен есть фигуру ребёнка */
          var p1 = C.applyMove(after0, rep[r]);
          if (!legalPos(p1)) continue;
          var m1 = C.attackMap(p1);
          if (enemyHanging(p1, m1).length !== 1 || hangingSquares(p1, m1, U_).length) continue;
          var cap1 = freeCapture(p1, m1);
          if (!cap1) continue;
          steps.push({ good: [cap1], traps: [], pos: p1, map: m1, reply: rep[r] });
          break;
        }
      }
      var t = finish(pos, "hunt", level, rng.seed, [cap], traps, map, "middlegame");
      t.steps = steps;
      t.stepIndex = 0;
      return t;
    }
  }
  return null;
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

/* ---------- Сертифицированный банк (аварийный) ---------- */
var CERTIFIED = {
  develop: ["4k3/7b/8/8/8/8/4P3/1N2K3", "4k3/7b/8/8/8/8/1P2P3/1N2K3"],
  hunt: ["6k1/8/6p1/3p3n/8/8/8/3QK3", "6k1/8/1p4p1/n2p3n/8/8/8/R2QK3"],
  shield: ["4r1k1/6p1/8/8/4N3/8/1P6/6K1", "4r1k1/6p1/8/8/4N3/8/1P1P4/6K1"]
};
function expand(rows) {
  var s = "";
  rows.split("/").forEach(function (row) {
    for (var i = 0; i < row.length; i++) {
      var c = row[i];
      if (c >= "1" && c <= "8") s += new Array(+c + 1).join(".");
      else s += c;
    }
  });
  return s + " u";
}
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
      if (!e.hanging.length && resolves && (e.moverSafe || e.moverGuarded)) good.push(m);
      if (e.hanging.length && hang.indexOf(m.from) >= 0) traps.push(m);
    }
  });
  if (mode === "hunt" && good.length !== 1) return null;
  if (!good.length || !traps.length) return null;
  return { good: good, traps: traps, map: map };
}
function emergency(mode) {
  var pos = C.fromStr(expand(CERTIFIED[mode][0]));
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
      var bp = C.fromStr(expand(bank[b]));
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
function punishMove(pos, childEval) {
  var targets = (childEval && childEval.hanging && childEval.hanging.length) ? childEval.hanging : null;
  var caps = C.legalMoves(pos, O_).filter(function (m) { return m.capture; });
  if (!caps.length) return null;
  caps.sort(function (a, b) {
    var va = pos.b[a.to] ? CFG.PIECE_VALUE[pos.b[a.to].t] : 0;
    var vb = pos.b[b.to] ? CFG.PIECE_VALUE[pos.b[b.to].t] : 0;
    var ta = targets && targets.indexOf(a.to) >= 0 ? 10 : 0;
    var tb = targets && targets.indexOf(b.to) >= 0 ? 10 : 0;
    return (vb + tb) - (va + ta);
  });
  return caps[0];
}

U.gen = {
  makeTask: makeTask, ogreMove: ogreMove, punishMove: punishMove,
  validate: validate, hangingSquares: hangingSquares, legalPos: legalPos
};
})();
