/* ============================================================
   gen.js — генерация задач (блок F, правка 0.4.4).
   Исправлено:
   • Охота считается ПО ЦЕННОСТИ дарового взятия, без дорогого
     перебора: принимается самое дорогое даровое взятие и равные
     ему по ценности; подсказка указывает на него. Взятие пешки
     ферзём больше не бракуется, ладья предпочитается слону.
   • Порог «близких ходов» смягчён до одного (было два) — задачи
     реже сваливаются в запасной банк и генерируются быстрее.
   • Аварийный вариант берёт лучший ход перебора, а не случайные
     первые ходы — подсказка всегда осмысленная.
   Остальное — как в 0.4.3 (щит по спасающим ходам, дешёвый отсев).
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util;
var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
var DROP = 1.0;
var START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
var GAMES = 4;

function opp(s) { return C.opponent(s); }
function dir(s) { return CFG.PAWN_DIR[s]; }
function homeRank(s) { return dir(s) === -1 ? N - 1 : 0; }
function fileOf(i) { return C.fileOf(i); }
function rankOf(i) { return C.rankOf(i); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === N - 1; }
function isCenterFile(i) { var f = fileOf(i); return f >= 2 && f <= 5; }
function forward(m, s) { return (rankOf(m.to) - rankOf(m.from)) * dir(s) > 0; }
function victimValue(pos, m) {
  var sq = m.ep ? C.idx(fileOf(m.to), rankOf(m.from)) : m.to;
  var p = pos.b[sq];
  return p ? (CFG.PIECE_VALUE[p.t] || 0) : 0;
}

function legalPos(pos) {
  if (C.kingSq(pos, U_) < 0 || C.kingSq(pos, O_) < 0) return false;
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (!p) continue;
    var r = rankOf(i);
    if (p.t === "P" && (r === 0 || r === N - 1)) return false;
  }
  return !C.inCheck(pos, U_) && !C.inCheck(pos, O_);
}
function hangingSquares(pos, map, side) {
  var en = opp(side), out = [];
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (p && p.s === side && map[en][i].length && !map[side][i].length) out.push(i);
  }
  return out;
}
function isDevMove(pos, m, side) {
  var p = pos.b[m.from];
  return ((p.t === "N" || p.t === "B") && rankOf(m.from) === homeRank(side) && forward(m, side) && !isRim(m.to)) ||
         (p.t === "P" && Math.abs(rankOf(m.to) - rankOf(m.from)) === 2 && isCenterFile(m.from));
}
function resolvesHang(pos, m, map, hang) {
  var e = C.evaluateMove(pos, m, map);
  return hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
}

/* ---------- Приём ---------- */
function acceptance(pos, mode, side, depth) {
  var map = C.attackMap(pos);
  var ms0 = C.legalMoves(pos, side);
  if (!ms0.length) return null;

  /* Охота: статически по ценности дарового взятия, без перебора. */
  if (mode === "hunt") {
    var free = [], traps = [];
    ms0.forEach(function (m) {
      var e = C.evaluateMove(pos, m, map);
      if (m.capture && !e.victimGuarded) free.push({ m: m, v: victimValue(pos, m) });
      if (m.capture && e.victimGuarded) traps.push(m);
      else if (e.hanging.length) traps.push(m);
    });
    if (!free.length || !traps.length) return null;
    var bestV = 0;
    free.forEach(function (f) { if (f.v > bestV) bestV = f.v; });
    var good = free.filter(function (f) { return f.v >= bestV - CFG.SEARCH_MARGIN; })
                   .map(function (f) { return f.m; });
    if (!good.length) return null;
    return { good: good, traps: traps, map: map, scores: [], best: bestV };
  }

  /* Дешёвый отсев без темы до перебора. */
  if (mode === "shield") {
    if (hangingSquares(pos, map, side).length !== 1) return null;
  } else {
    if (!ms0.some(function (m) { return isDevMove(pos, m, side); })) return null;
  }
  var scores = U.engine.scoreMoves(pos, side, depth);
  if (!scores.length) return null;
  var best, good = [], traps = [];
  if (mode === "shield") {
    var hang = hangingSquares(pos, map, side);
    var res = scores.filter(function (s) { return resolvesHang(pos, s.move, map, hang); });
    if (!res.length) return null;
    best = res[0].score;
    good = res.filter(function (s) { return s.score >= best - CFG.SEARCH_MARGIN; })
              .map(function (s) { return s.move; });
    traps = scores.filter(function (s) { return s.score <= best - DROP; })
                  .map(function (s) { return s.move; });
    if (!good.length || !traps.length) return null;
  } else {
    best = scores[0].score;
    scores.forEach(function (s) {
      var m = s.move;
      if (s.score >= best - CFG.SEARCH_MARGIN) good.push(m);
      if (s.score <= best - DROP) {
        var e = C.evaluateMove(pos, m, map);
        if (m.capture && !e.victimGuarded) traps.push(m);
        else {
          var p = pos.b[m.from];
          var weak = (p.t === "P" && (isRim(m.from) || fileOf(m.from) === 1 || fileOf(m.from) === 6)) ||
                     (p.t === "N" && isRim(m.to));
          if (weak) traps.push(m);
        }
      }
    });
    if (!good.length || !traps.length) return null;
    if (!good.some(function (m) { return isDevMove(pos, m, side); })) return null;
  }
  return { good: good, traps: traps, map: map, scores: scores, best: best };
}

/* ---------- Розыгрыш ---------- */
function playSegment(pos, startPly, plies, rng, side, snaps) {
  for (var i = 0; i < plies; i++) {
    var m;
    if (pos.turn === opp(side)) m = U.engine.playMove(pos, rng);
    else { var b = U.engine.bestSearch(pos, 2); m = b ? b.move : null; }
    if (!m) {
      var ms = C.legalMoves(pos, pos.turn);
      if (!ms.length) return null;
      m = ms[Math.floor(rng.next() * ms.length)];
    }
    pos = C.applyMove(pos, m);
    var ply = startPly + i + 1;
    if (pos.turn === side && legalPos(pos)) snaps.push({ pos: pos, ply: ply, done: false });
  }
  return pos;
}

function stepsTarget(mode, level) {
  if (mode === "hunt") return level >= CFG.HUNT_STEP3_LEVEL ? 3 : level >= CFG.HUNT_STEP2_LEVEL ? 2 : 1;
  if (mode === "develop") return level >= CFG.DEVELOP_STEP2_LEVEL ? 2 : 1;
  if (mode === "shield") return level >= CFG.SHIELD_STEP2_LEVEL ? 2 : 1;
  return 1;
}

function finish(pos, mode, level, seed, side, acc, stage) {
  var h = acc.good[0];
  return {
    pos: pos, mode: mode, level: level, seed: seed, side: side,
    good: acc.good, traps: acc.traps, map: acc.map,
    scores: acc.scores, best: acc.best,
    hint: h ? { piece: h.from, square: h.to } : null,
    stepsTarget: stepsTarget(mode, level), stepIndex: 0,
    stage: stage, brief: mode
  };
}

function taskFromGames(rng, level, side, mode, segPlies, minPly, maxPlies, budget) {
  var spent = 0;
  for (var g = 0; g < GAMES && spent < budget; g++) {
    var pos = C.fromStr(START_FEN);
    if (!pos) break;
    var ply = 0, snaps = [];
    while (pos && ply < maxPlies && spent < budget) {
      var seg = Math.min(segPlies, maxPlies - ply, budget - spent);
      pos = playSegment(pos, ply, seg, rng, side, snaps);
      ply += seg; spent += seg;
      for (var s = 0; s < snaps.length; s++) {
        var sn = snaps[s];
        if (sn.done || sn.ply < minPly) continue;
        sn.done = true;
        if (U.fenlog && U.fenlog.has(C.toFen(sn.pos))) continue;
        var acc = acceptance(sn.pos, mode, side, 2);
        if (acc) return finish(sn.pos, mode, level, rng.seed, side, acc, mode === "develop" ? "opening" : "middlegame");
      }
      if (!pos) break;
    }
  }
  return null;
}

function mirrorFen(fen) {
  var p = String(fen).trim().split(/\s+/);
  function swapCase(str) {
    return str.replace(/[a-zA-Z]/g, function (ch) {
      return ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
    });
  }
  var ranks = p[0].split("/").reverse().map(swapCase);
  var turn = p[1] === "w" ? "b" : "w";
  var rights = p[2] && p[2] !== "-" ? swapCase(p[2]) : "-";
  var ep = "-";
  if (p[3] && p[3] !== "-") ep = p[3][0] + (9 - (+p[3][1]));
  return ranks.join("/") + " " + turn + " " + rights + " " + ep + " 0 1";
}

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
    "6k1/6p1/2p5/8/1p6/2N5/6PP/6K1 w - - 0 1",
    "4k3/8/8/8/1b6/8/3N4/4K3 w - - 0 1",
    "6k1/8/8/8/8/8/6r1/6KN w - - 0 1"
  ]
};

function bankTask(mode, level, seed, side) {
  var bank = CERTIFIED[mode];
  for (var b = 0; b < bank.length; b++) {
    var fen = side === O_ ? mirrorFen(bank[b]) : bank[b];
    var pos = C.fromStr(fen);
    if (!pos || !legalPos(pos)) continue;
    if (U.fenlog && U.fenlog.has(C.toFen(pos))) continue;
    var acc = acceptance(pos, mode, side, 2);
    if (acc) return finish(pos, mode, level, seed, side, acc, mode === "develop" ? "opening" : "middlegame");
  }
  return null;
}

function journalTask(mode, level, seed, side) {
  if (!U.fenlog) return null;
  var old = U.fenlog.oldest();
  if (!old) return null;
  var pos = C.fromStr(old + " 0 1");
  if (!pos || !legalPos(pos) || pos.turn !== side) return null;
  var acc = acceptance(pos, mode, side, 2);
  if (acc) return finish(pos, mode, level, seed, side, acc, "middlegame");
  return null;
}

/* Аварийный вариант: лучший ход перебора, а не случайные первые. */
function emergency(mode, level, seed, side) {
  var fen = side === O_ ? mirrorFen(CERTIFIED[mode][0]) : CERTIFIED[mode][0];
  var pos = C.fromStr(fen);
  var map = C.attackMap(pos);
  var acc = acceptance(pos, mode, side, 2);
  if (!acc) {
    var sc = U.engine.scoreMoves(pos, side, 2);
    if (sc.length) {
      acc = { good: [sc[0].move], traps: [], map: map, scores: sc, best: sc[0].score };
    } else {
      var ms = C.legalMoves(pos, side);
      acc = { good: ms.slice(0, 1), traps: [], map: map, scores: [], best: 0 };
    }
  }
  return finish(pos, mode, level, seed, side, acc, "middlegame");
}

function makeTask(mode, level, seed, side) {
  side = side || U_;
  var rng = util.rng(seed);
  var t = null;
  try {
    if (mode === "develop") t = taskFromGames(rng, level, side, mode, 12, 4, 12, 48);
    else if (mode === "shield") t = taskFromGames(rng, level, side, mode, 20, 6, 40, 160);
    else t = taskFromGames(rng, level, side, mode, 20, 8, 40, 120);
  } catch (e) { t = null; }
  if (!t) t = bankTask(mode, level, seed, side);
  if (!t) t = journalTask(mode, level, seed, side);
  if (!t) t = emergency(mode, level, seed, side);
  return t;
}

/* ---------- Продолжение от реального хода ---------- */
function nextStep(pos, mode, side, level, playedMove) {
  var after = C.applyMove(pos, playedMove);
  var reply = U.engine.quietBest(after, 2);
  if (!reply) {
    var ms = C.legalMoves(after, opp(side)).filter(function (m) { return !m.capture; });
    reply = ms[0] || null;
  }
  if (!reply) return null;
  var p1 = C.applyMove(after, reply);
  if (!legalPos(p1)) return null;
  if (U.fenlog && U.fenlog.has(C.toFen(p1))) return null;
  var acc = acceptance(p1, mode, side, 2);
  if (!acc) return null;
  return { reply: reply, pos: p1, good: acc.good, traps: acc.traps, map: acc.map, scores: acc.scores, best: acc.best };
}

/* ---------- Огр и наказание ---------- */
function ogreMove(pos, mode, seed, side) {
  var rng = util.rng(seed);
  var m = U.engine.playMove(pos, rng);
  if (m) return m;
  var ms = C.legalMoves(pos, pos.turn);
  return ms.length ? ms[0] : null;
}
function punishMove(pos, childEval) {
  var b = U.engine.bestSearch(pos, 2);
  if (b) return b.move;
  var caps = C.legalMoves(pos, pos.turn).filter(function (m) { return m.capture; });
  return caps.length ? caps[0] : null;
}
function validate(mode, pos, side) {
  if (!legalPos(pos)) return null;
  return acceptance(pos, mode, side || U_, 2);
}

U.gen = {
  makeTask: makeTask, nextStep: nextStep, acceptance: acceptance,
  ogreMove: ogreMove, punishMove: punishMove, validate: validate,
  hangingSquares: hangingSquares, legalPos: legalPos, mirrorFen: mirrorFen,
  stepsTarget: stepsTarget
};
})();
