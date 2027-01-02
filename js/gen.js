/* ============================================================
   gen.js — генерация задач (блок F/G + блок H, 0.9.0).
   0.9.0 (починки по аудиту): в задачу кладётся ЧИСЛО семени —
   rng.seed() (вызов), а не функция rng.seed. Воркер не может
   переслать задачу с функцией внутри: падал на отправке, пул
   пересчитывал каждую задачу из партии синхронно с заморозкой.
   Два места: developTask и taskFromGames. В makeTask ошибка
   больше не глушится молча — предупреждение в консоль (банк
   остаётся запасным). Приём, глубины, бюджеты и пороги не
   тронуты — отпечаток тот же.
   0.8.1 (починка): в taskFromGames при передаче задачи дальше
   подставлялось имя seed, которого в этой функции нет (параметр
   называется rng). В строгом режиме это ошибка → генерация охоты
   и щита падала, вызывающий код глушил её и брал первую заготовку
   из банка: все семена давали одну и ту же позицию. Возвращено
   rng.seed — как в developTask и как было до 0.8.0. Больше ничего
   не менялось. Сверка отпечатка: развитие совпадало во всех
   замерах; охота/щит обязаны снова давать разные позиции из партий.
   0.8.0 (продолжение и журнал): три правки.
   1) Ответ огра в продолжении ДЕТЕРМИНИРОВАН: семя считается из
      позиции после хода ребёнка, тропы, стороны, уровня и самого
      хода. Раньше в развитии ответ брался от случайного семени, и
      одна и та же задача продолжалась по-разному. Подпись вызова не
      менялась — семя выводится из позиции, поэтому воркер и
      запасной синхронный путь дают тот же ответ.
   2) Реальная многоходовость: пробуем до CONT_TRIES ответов огра
      (развитие — сначала «человеческий», затем сильные; охота/щит —
      сильный первым, как раньше), и для ПРОДОЛЖЕНИЯ приём не
      требует ловушек (ловушки нужны первому ходу; на втором-третьем
      шаге достаточно хороших ходов). Первый кандидат для охоты/щита
      тот же, что и раньше — прежние продолжения не теряются,
      добавляются только новые шансы. Глубина приёма (3), бюджеты в
      ходах и пороги НЕ менялись; первая позиция задачи принимается
      по-прежнему строго (с ловушками) — отпечаток «то же семя → та
      же задача» тот же.
   3) Зеркало прав рокировки приводится к обычному порядку KQkq:
      раньше зеркальная расстановка ложилась в журнал под вторым
      ключом и могла показаться дважды.
   Заголовок версии приведён к метке (в шапке значилось 0.5.9,
   метка файла была 0.5.11).
   0.5.9 (журнал/продолжение/наказание): журнал НЕ переиспользует
   старые расстановки (правило «без повторов»); продолжение отвечает
   лучшим ходом огра (не прячет выигрышное взятие), запасной ответ —
   любой легальный; наказание на глубине приёма (3).
   0.5.7 (щит/банк): спасение близко к лучшему; ловушки = реально
   теряющие фигуру; убраны мёртвые банковые расстановки.
   0.5.6 (развитие): банк реальных дебютов; многоходовой план.
   0.5.5 (развитие): напряжение; окно полпешки; d/e; рокировка;
   тактика важнее; evaluateDevelop.
   0.5.4 (развитие): справочник 7 дебютов; человеческая слабость.
   0.5.2 (охота): приём на переборе; выгодное взятие; корзины не
   пересекаются; best/scores в пешках.
   0.5.0: убран мёртвый ogreMove; огр через engine.playMove.
   0.4.5: глубина приёма 3 (+досчёт взятий).
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util;
var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
var DROP = 1.0;
var ACCEPT_DEPTH = 3;
var START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
var GAMES = 4;
/* 0.8: сколько ответов огра пробуем для продолжения задачи. */
var CONT_TRIES = 3;

function opp(s) { return C.opponent(s); }
function dir(s) { return CFG.PAWN_DIR[s]; }
function homeRank(s) { return dir(s) === -1 ? N - 1 : 0; }
function fileOf(i) { return C.fileOf(i); }
function rankOf(i) { return C.rankOf(i); }
function isRim(i) { var f = fileOf(i); return f === 0 || f === N - 1; }
function isCenterDE(i) { var f = fileOf(i); return f === 3 || f === 4; }
function forward(m, s) { return (rankOf(m.to) - rankOf(m.from)) * dir(s) > 0; }
function uci(m) { return C.sqName(m.from) + C.sqName(m.to); }
/* 0.8: детерминированное семя из строки (для продолжения задачи). */
function strSeed(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}
function victimValue(pos, m) {
  var sq = m.ep ? C.idx(fileOf(m.to), rankOf(m.from)) : m.to;
  var p = pos.b[sq];
  return p ? (CFG.PIECE_VALUE[p.t] || 0) : 0;
}
function devMinors(pos, side) {
  var n = 0;
  for (var i = 0; i < pos.b.length; i++) {
    var q = pos.b[i];
    if (q && q.s === side && (q.t === "N" || q.t === "B") && rankOf(i) !== homeRank(side)) n++;
  }
  return n;
}
function isDevMove(pos, m, side) {
  var p = pos.b[m.from];
  if (!p) return false;
  return ((p.t === "N" || p.t === "B") && rankOf(m.from) === homeRank(side) && forward(m, side) && !isRim(m.to)) ||
         (p.t === "P" && isCenterDE(m.from) && forward(m, side));
}
function thematicDev(pos, m, side) {
  if (m.castle) return devMinors(pos, side) >= 2;
  return isDevMove(pos, m, side);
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
function resolvesHang(pos, m, map, hang) {
  var e = C.evaluateMove(pos, m, map);
  return hang.every(function (h) { return e.hanging.indexOf(h) < 0; });
}

/* ---------- Приём ----------
   0.8: relaxed=true только для ПРОДОЛЖЕНИЯ задачи — не требуем
   наличия ловушек. Все прежние вызовы (первая позиция, банк,
   validate) идут без него и принимаются строго как раньше. */
function acceptance(pos, mode, side, depth, relaxed) {
  depth = depth || ACCEPT_DEPTH;
  var map = C.attackMap(pos);
  var ms0 = C.legalMoves(pos, side);
  if (!ms0.length) return null;

  if (mode === "hunt") {
    var enemy = opp(side);
    var hasCandidate = ms0.some(function (m) {
      if (!m.capture) return false;
      var vsq = m.ep ? C.idx(fileOf(m.to), rankOf(m.from)) : m.to;
      var guarded = map[enemy][vsq].length > 0;
      var mover = pos.b[m.from];
      var mv = mover ? (CFG.PIECE_VALUE[mover.t] || 0) : 0;
      return !guarded || victimValue(pos, m) > mv;
    });
    if (!hasCandidate) return null;
    var hScores = U.engine.scoreMoves(pos, side, depth);
    if (!hScores.length) return null;
    var hBest = hScores[0].score;
    var caps = hScores.filter(function (s) { return s.move.capture; });
    if (!caps.length) return null;
    var bestCap = caps[0].score;
    if (bestCap < 1.0 || bestCap < hBest - CFG.SEARCH_MARGIN) return null;
    var hGood = caps.filter(function (s) { return s.score >= bestCap - CFG.SEARCH_MARGIN; })
                    .map(function (s) { return s.move; });
    var hTraps = caps.filter(function (s) { return s.score <= bestCap - DROP; })
                     .map(function (s) { return s.move; });
    if (!hGood.length || (!relaxed && !hTraps.length)) return null;
    return { good: hGood, traps: hTraps, map: map, scores: hScores, best: hBest };
  }

  if (mode === "shield") {
    if (hangingSquares(pos, map, side).length !== 1) return null;
  } else {
    if (!ms0.some(function (m) { return thematicDev(pos, m, side); })) return null;
  }
  var ev = (mode === "develop") ? U.engine.evaluateDevelop : undefined;
  var scores = U.engine.scoreMoves(pos, side, depth, ev);
  if (!scores.length) return null;
  var best = scores[0].score;
  var good = [], traps = [];
  if (mode === "shield") {
    var hang = hangingSquares(pos, map, side);
    var res = scores.filter(function (s) { return resolvesHang(pos, s.move, map, hang); });
    if (!res.length) return null;
    var ref = res[0].score;
    if (ref < best - CFG.SEARCH_MARGIN) return null;
    var resKeys = {};
    res.forEach(function (s) { resKeys[s.move.from + "_" + s.move.to] = 1; });
    good = res.filter(function (s) { return s.score >= best - CFG.SEARCH_MARGIN; })
              .map(function (s) { return s.move; });
    traps = scores.filter(function (s) {
      return s.score <= best - DROP && !resKeys[s.move.from + "_" + s.move.to];
    }).map(function (s) { return s.move; });
    if (!good.length || (!relaxed && !traps.length)) return null;
    return { good: good, traps: traps, map: map, scores: scores, best: best };
  }

  /* Развитие: напряжение + окно полпешки + тактика важнее. */
  traps = scores.filter(function (s) { return s.score <= best - DROP; })
                .map(function (s) { return s.move; });
  if (best >= 500) {
    good = scores.filter(function (s) { return s.score >= best - CFG.SEARCH_MARGIN; })
                 .map(function (s) { return s.move; });
    if (!good.length || (!relaxed && !traps.length)) return null;
    return { good: good, traps: traps, map: map, scores: scores, best: best };
  }
  var dCaps = scores.filter(function (s) { return s.move.capture; });
  if (dCaps.length && dCaps[0].score >= 1.0 && dCaps[0].score >= best - CFG.SEARCH_MARGIN) {
    good = dCaps.filter(function (s) { return s.score >= dCaps[0].score - CFG.SEARCH_MARGIN; })
                .map(function (s) { return s.move; });
    if (!good.length || (!relaxed && !traps.length)) return null;
    return { good: good, traps: traps, map: map, scores: scores, best: best };
  }
  var thematic = scores.filter(function (s) { return thematicDev(pos, s.move, side); });
  good = thematic.filter(function (s) { return s.score >= best - CFG.SEARCH_MARGIN; })
                 .map(function (s) { return s.move; });
  var sub = thematic.filter(function (s) { return s.score < best - CFG.SEARCH_MARGIN; });
  if (!good.length || !sub.length || (!relaxed && !traps.length)) return null;
  return { good: good, traps: traps, map: map, scores: scores, best: best };
}

/* ---------- Дебютный справочник (реальные развилки) ---------- */
var BOOK = [
  ["e2e4","e7e5","g1f3","b8c6","f1c4","f8c5","c2c3","g8f6","d2d3","d7d6"],
  ["e2e4","e7e5","g1f3","b8c6","f1c4","g8f6","d2d3","f8c5"],
  ["e2e4","e7e5","g1f3","b8c6","f1b5","a7a6","b5a4","g8f6","e1g1","f8e7"],
  ["e2e4","e7e5","g1f3","b8c6","f1b5","g8f6","e1g1","f8c5"],
  ["e2e4","e7e5","g1f3","b8c6","b1c3","g8f6","f1b5","f8b4"],
  ["e2e4","e7e6","d2d4","d7d5","b1c3","g8f6","e4e5","f6d7"],
  ["e2e4","e7e6","d2d4","d7d5","b1d2","g8f6","e4e5","f6d7"],
  ["e2e4","e7e6","d2d4","d7d5","e4e5","c7c5"],
  ["d2d4","d7d5","c2c4","e7e6","b1c3","g8f6","g1f3","f8e7"],
  ["d2d4","d7d5","c2c4","d5c4","g1f3","g8f6","e2e3","e7e6"],
  ["d2d4","d7d5","c2c4","c7c6","g1f3","g8f6","b1c3","d5c4"],
  ["d2d4","d7d5","c1f4","g8f6","e2e3","e7e6","g1f3","f8d6"],
  ["d2d4","g8f6","c1f4","d7d5","e2e3","c7c5","g1f3","b8c6"],
  ["e2e4","c7c5","g1f3","d7d6","d2d4","c5d4","f3d4","g8f6","b1c3","a7a6"],
  ["e2e4","c7c5","g1f3","b8c6","d2d4","c5d4","f3d4","g8f6","b1c3","e7e5"],
  ["e2e4","c7c5","g1f3","e7e6","d2d4","c5d4","f3d4","a7a6"],
  ["e2e4","c7c5","b1c3","b8c6","g2g3","g7g6","f1g2","f8g7"]
];
function bookMove(pos, played, rng) {
  var opts = [];
  for (var i = 0; i < BOOK.length; i++) {
    var line = BOOK[i];
    if (line.length <= played.length) continue;
    var ok = true;
    for (var j = 0; j < played.length; j++) { if (line[j] !== played[j]) { ok = false; break; } }
    if (!ok) continue;
    var nxt = line[played.length];
    if (opts.indexOf(nxt) < 0) opts.push(nxt);
  }
  if (!opts.length) return null;
  var pick = opts[rng.int(opts.length)];
  var ms = C.legalMoves(pos, pos.turn);
  for (var k = 0; k < ms.length; k++) { if (uci(ms[k]) === pick) return ms[k]; }
  return null;
}

function isPlausibleMistake(pos, m, side) {
  var p = pos.b[m.from];
  if (!p) return false;
  var f = fileOf(m.from), r = rankOf(m.from);
  if (p.t === "P") return (f === 0 || f === 7) && forward(m, side);
  if (p.t === "Q") return devMinors(pos, side) < 2;
  if (p.t === "N" || p.t === "B") return r !== homeRank(side);
  return false;
}
function humanMove(pos, rng, side) {
  var scores = U.engine.scoreMoves(pos, side, 2, U.engine.evaluateDevelop);
  if (!scores.length) return null;
  var best = scores[0].score;
  if (rng.next() < 0.3) {
    var weak = scores.filter(function (s) { return s.score > best - 1.0 && isPlausibleMistake(pos, s.move, side); });
    if (weak.length) return weak[rng.int(weak.length)].move;
  }
  var top = scores.filter(function (s) { return s.score >= best - 0.3; });
  return top[rng.int(top.length)].move;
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

function developTask(rng, level, side) {
  var maxPlies = 12, minPly = 6, bookPlies = 8;
  for (var attempt = 0; attempt < 4; attempt++) {
    var pos = C.fromStr(START_FEN);
    var played = [], ply = 0;
    while (pos && ply < maxPlies) {
      var m = (ply < bookPlies) ? bookMove(pos, played, rng) : null;
      if (!m) m = humanMove(pos, rng, pos.turn);
      if (!m) {
        var ms = C.legalMoves(pos, pos.turn);
        if (!ms.length) break;
        m = ms[rng.int(ms.length)];
      }
      pos = C.applyMove(pos, m); played.push(uci(m)); ply++;
      if (pos.turn === side && legalPos(pos) && ply >= minPly) {
        if (!(U.fenlog && U.fenlog.has(C.toFen(pos)))) {
          var acc = acceptance(pos, "develop", side, ACCEPT_DEPTH);
          if (acc) return finish(pos, "develop", level, rng.seed(), side, acc, "opening");
        }
      }
    }
  }
  return null;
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
        var acc = acceptance(sn.pos, mode, side, ACCEPT_DEPTH);
        /* 0.9: rng.seed() — вызов: в задаче число, не функция
           (воркер не клонирует функции). Как в developTask. */
        if (acc) return finish(sn.pos, mode, level, rng.seed(), side, acc, mode === "develop" ? "opening" : "middlegame");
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
  /* 0.8: права рокировки — в обычном порядке KQkq, иначе та же
     расстановка ложилась в журнал под вторым ключом. */
  var rights = "-";
  if (p[2] && p[2] !== "-") {
    var sw = swapCase(p[2]), ord = "";
    ["K", "Q", "k", "q"].forEach(function (ch) { if (sw.indexOf(ch) >= 0) ord += ch; });
    rights = ord || "-";
  }
  var ep = "-";
  if (p[3] && p[3] !== "-") ep = p[3][0] + (9 - (+p[3][1]));
  return ranks.join("/") + " " + turn + " " + rights + " " + ep + " 0 1";
}

var CERTIFIED = {
  develop: [
    "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
    "r1bqkbnr/pppp1ppp/2n2n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
    "rnbqkbnr/ppp1pppp/8/3p4/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 2",
    "rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3"
  ],
  hunt: [
    "6k1/8/6p1/3p3n/8/8/8/3QK3 w - - 0 1",
    "6k1/8/1p4p1/n2p3n/8/8/8/R2QK3 w - - 0 1",
    "6k1/8/6p1/3p3n/8/8/8/1R1QK3 w - - 0 1",
    "6k1/8/6p1/3p3n/8/8/8/R2QK3 w - - 0 1"
  ],
  shield: [
    "4r1k1/6p1/8/8/4N3/8/1P6/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4N3/8/1P1P4/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4R3/8/1P4PP/6K1 w - - 0 1",
    "6k1/6p1/2p5/8/1p6/2N5/6PP/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4B3/8/1P4PP/6K1 w - - 0 1",
    "4r1k1/6p1/8/8/4N3/8/1P4PP/6K1 w - - 0 1"
  ]
};

function bankTask(mode, level, seed, side) {
  var bank = CERTIFIED[mode];
  for (var b = 0; b < bank.length; b++) {
    var fen = side === O_ ? mirrorFen(bank[b]) : bank[b];
    var pos = C.fromStr(fen);
    if (!pos || !legalPos(pos)) continue;
    if (U.fenlog && U.fenlog.has(C.toFen(pos))) continue;
    var acc = acceptance(pos, mode, side, ACCEPT_DEPTH);
    if (acc) return finish(pos, mode, level, seed, side, acc, mode === "develop" ? "opening" : "middlegame");
  }
  return null;
}

/* Аварийный путь: сначала неиспользованная банковая, потом любая. */
function emergency(mode, level, seed, side) {
  var bank = CERTIFIED[mode];
  var b, fen, pos, acc;
  for (b = 0; b < bank.length; b++) {
    fen = side === O_ ? mirrorFen(bank[b]) : bank[b];
    pos = C.fromStr(fen);
    if (!pos || !legalPos(pos)) continue;
    if (U.fenlog && U.fenlog.has(C.toFen(pos))) continue;
    acc = acceptance(pos, mode, side, ACCEPT_DEPTH);
    if (acc) return finish(pos, mode, level, seed, side, acc, mode === "develop" ? "opening" : "middlegame");
  }
  for (b = 0; b < bank.length; b++) {
    fen = side === O_ ? mirrorFen(bank[b]) : bank[b];
    pos = C.fromStr(fen);
    if (!pos || !legalPos(pos)) continue;
    acc = acceptance(pos, mode, side, ACCEPT_DEPTH);
    if (acc) return finish(pos, mode, level, seed, side, acc, mode === "develop" ? "opening" : "middlegame");
  }
  fen = side === O_ ? mirrorFen(bank[0]) : bank[0];
  pos = C.fromStr(fen);
  var map = C.attackMap(pos);
  var sc = U.engine.scoreMoves(pos, side, ACCEPT_DEPTH);
  if (sc.length) acc = { good: [sc[0].move], traps: [], map: map, scores: sc, best: sc[0].score };
  else { var ms = C.legalMoves(pos, side); acc = { good: ms.slice(0, 1), traps: [], map: map, scores: [], best: 0 }; }
  return finish(pos, mode, level, seed, side, acc, "middlegame");
}

function makeTask(mode, level, seed, side) {
  side = side || U_;
  var rng = util.rng(seed);
  var t = null;
  try {
    if (mode === "develop") t = developTask(rng, level, side);
    else if (mode === "shield") t = taskFromGames(rng, level, side, mode, 20, 6, 40, 160);
    else t = taskFromGames(rng, level, side, mode, 20, 8, 40, 120);
  } catch (e) {
    /* 0.9: не глушим молча — иначе поломка прячется за банком. */
    console.warn("gen.makeTask:", mode, level, seed, e);
    t = null;
  }
  if (!t) t = bankTask(mode, level, seed, side);
  if (!t) t = emergency(mode, level, seed, side);
  return t;
}

/* ---------- Продолжение от реального хода ----------
   0.8: семя ответа считается из позиции после хода ребёнка, тропы,
   стороны, уровня и самого хода — тот же seed задачи и тот же ход
   дают то же продолжение (подпись вызова не менялась, воркер и
   синхронный путь совпадают). Пробуем до CONT_TRIES ответов;
   приём продолжения — без требования ловушек. Первый кандидат для
   охоты/щита прежний (сильный ход), поэтому старые продолжения
   сохраняются. Глубина/бюджеты/пороги не менялись. */
function contSeed(after, mode, side, level, playedMove) {
  return strSeed(C.toFen(after) + "|" + mode + "|" + side + "|" + level + "|" + uci(playedMove));
}
function nextStep(pos, mode, side, level, playedMove) {
  var after = C.applyMove(pos, playedMove);
  var en = opp(side);
  var rng = util.rng(contSeed(after, mode, side, level, playedMove));
  var ev = (mode === "develop") ? U.engine.evaluateDevelop : undefined;
  var cands = [];
  function push(m) {
    if (!m) return;
    for (var i = 0; i < cands.length; i++) {
      if (cands[i].from === m.from && cands[i].to === m.to && cands[i].promo === m.promo) return;
    }
    cands.push(m);
  }
  if (mode === "develop") push(humanMove(after, rng, en));
  var sc = U.engine.scoreMoves(after, en, 2, ev);
  for (var i = 0; i < sc.length && cands.length < CONT_TRIES; i++) push(sc[i].move);
  if (!cands.length) {
    var ms = C.legalMoves(after, en);
    push(ms[0] || null);
  }
  for (var c = 0; c < cands.length; c++) {
    var reply = cands[c];
    var p1 = C.applyMove(after, reply);
    if (!legalPos(p1)) continue;
    if (U.fenlog && U.fenlog.has(C.toFen(p1))) continue;
    var acc = acceptance(p1, mode, side, ACCEPT_DEPTH, true);
    if (!acc) continue;
    return { reply: reply, pos: p1, good: acc.good, traps: acc.traps, map: acc.map, scores: acc.scores, best: acc.best };
  }
  return null;
}

/* ---------- Наказание ---------- */
function punishMove(pos, childEval) {
  var b = U.engine.bestSearch(pos, ACCEPT_DEPTH);
  if (b) return b.move;
  var caps = C.legalMoves(pos, pos.turn).filter(function (m) { return m.capture; });
  return caps.length ? caps[0] : null;
}
function validate(mode, pos, side) {
  if (!legalPos(pos)) return null;
  return acceptance(pos, mode, side || U_, ACCEPT_DEPTH);
}

U.gen = {
  makeTask: makeTask, nextStep: nextStep, acceptance: acceptance,
  punishMove: punishMove, validate: validate,
  hangingSquares: hangingSquares, legalPos: legalPos, mirrorFen: mirrorFen,
  stepsTarget: stepsTarget, isDevMove: isDevMove
};
})();
