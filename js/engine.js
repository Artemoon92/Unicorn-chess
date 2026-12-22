/* ============================================================
   engine.js — собственный перебор задач (блок F, 0.5.2).
   Подключается после chess.js, до gen.js. Легальность — всегда за
   chess.js; engine только оценивает.

   0.5.2 (досчёт взятий): мат/пат ловятся и на горизонте досчёта
   (раньше там считался только материал — пат выглядел выигрышем,
   мат — просто взятием). Под шахом «стоять на месте» нельзя:
   ищем все уходы от шаха, а не только взятия. Отсечение по дельте
   учитывает прибавку от превращения; тихие превращения тоже
   досчитываются. Мат оценивается по расстоянию (MATE - ply).

   Перебор: negamax + альфа-бета + досчёт взятий (quiescence).
   Оценка в пешках: материал + мелкие поправки за центр/развитие.
   Мат/пат ловятся по отсутствию легальных ходов. Досчёт взятий
   убирает «эффект горизонта»: даровая фигура, которую отберут
   в размене, больше не считается даровой.

   API:
     evaluate(pos, side)          — статическая оценка, в пешках.
     scoreMoves(pos, side, depth) — все ходы стороны с оценкой
                                    после перебора, по убыванию.
     bestSearch(pos, depth)       — лучший ход {move, score}.
     quietBest(pos, depth)        — лучший тихий ход (ответ огра
                                    во 2-м шаге охоты).
     playMove(pos, rng)           — ход розыгрыша с вариативностью
                                    (иногда случайный, иногда слабо).
   depth по умолчанию = CFG.SEARCH_DEPTH; генератор может звать
   с меньшей глубиной для скорости проверки.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var C = U.chess, CFG = U.config;
var U_ = CFG.SIDE_U;

var MATE = 1000, INF = 1e9;

function val(t) { return CFG.PIECE_VALUE[t] || 0; }
function victimVal(pos, m) {
  if (m.ep) return val("P");
  var p = pos.b[m.to];
  return p ? val(p.t) : 0;
}
/* Порядок ходов: взятия первыми (дорогая жертва — дешёвый атакующий). */
function orderMoves(pos, ms) {
  function key(m) {
    var mover = pos.b[m.from];
    return (m.capture ? 10 * victimVal(pos, m) - val(mover ? mover.t : "P") : 0) + (m.promo ? 9 : 0);
  }
  ms.sort(function (a, b) { return key(b) - key(a); });
  return ms;
}

/* Статическая оценка в пешках, со стороны side. */
function staticEval(pos, side) {
  var s = 0;
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (!p) continue;
    var v = val(p.t);
    var f = C.fileOf(i), r = C.rankOf(i);
    if (p.t === "N" || p.t === "B") {
      if (f >= 2 && f <= 5) v += 0.1;
      if (r >= 2 && r <= 5) v += 0.1;
      var home = p.s === U_ ? 7 : 0;
      if (r !== home) v += 0.1;
    } else if (p.t === "P") {
      if (r >= 2 && r <= 5) v += 0.05;
    }
    s += (p.s === side) ? v : -v;
  }
  return s;
}

/* Прибавка от превращения для отсечения по дельте. */
function promoGain(m) { return m.promo ? (val(m.promo) - val("P")) : 0; }

/* Досчёт до «тихой» позиции (0.5.2):
   — мат/пат ловятся и здесь, а не только в переборе;
   — под шахом «стоять на месте» нельзя: ищем все уходы;
   — без шаха — stand-pat + взятия/превращения с отсечением по дельте. */
function quiesce(pos, alpha, beta, qd, ply) {
  var side = pos.turn;
  var ms = C.legalMoves(pos, side);
  if (!ms.length) return C.inCheck(pos, side) ? -(MATE - ply) : 0;
  var check = C.inCheck(pos, side);
  var stand = staticEval(pos, side);
  if (!check) {
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return stand;
  } else if (qd <= 0) {
    /* Предел продления шахов: статическая оценка как приближение. */
    return stand;
  }
  var ms2 = check ? ms : ms.filter(function (m) { return m.capture || m.promo; });
  orderMoves(pos, ms2);
  var best = check ? -INF : stand;
  for (var i = 0; i < ms2.length; i++) {
    var m = ms2[i];
    /* Отсечение по дельте (без шаха): заведомо не дотянет до alpha. */
    if (!check && stand + victimVal(pos, m) + promoGain(m) + 1 < alpha) continue;
    var sc = -quiesce(C.applyMove(pos, m), -beta, -alpha, qd - 1, ply + 1);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(pos, depth, alpha, beta, ply) {
  var side = pos.turn;
  var ms = C.legalMoves(pos, side);
  if (!ms.length) return C.inCheck(pos, side) ? -(MATE - ply) : 0;
  if (depth <= 0) return quiesce(pos, alpha, beta, 8, ply);
  orderMoves(pos, ms);
  var best = -INF;
  for (var i = 0; i < ms.length; i++) {
    var sc = -negamax(C.applyMove(pos, ms[i]), depth - 1, -beta, -alpha, ply + 1);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/* Все ходы стороны (side === pos.turn) с оценкой после перебора. */
function scoreMoves(pos, side, depth) {
  depth = depth == null ? CFG.SEARCH_DEPTH : depth;
  var ms = C.legalMoves(pos, side);
  var out = [];
  for (var i = 0; i < ms.length; i++) {
    var m = ms[i];
    var sc = -negamax(C.applyMove(pos, m), depth - 1, -INF, INF, 1);
    out.push({ move: m, score: sc });
  }
  out.sort(function (a, b) { return b.score - a.score; });
  return out;
}

function bestSearch(pos, depth) {
  var s = scoreMoves(pos, pos.turn, depth);
  return s.length ? s[0] : null;
}

function quietBest(pos, depth) {
  var s = scoreMoves(pos, pos.turn, depth);
  for (var i = 0; i < s.length; i++) if (!s[i].move.capture) return s[i];
  return null;
}

/* Ход розыгрыша с вариативностью: иногда случайный, иногда слабо. */
function playMove(pos, rng) {
  var s = scoreMoves(pos, pos.turn, 2);
  if (!s.length) return null;
  function rnd() { return rng ? rng.next() : Math.random(); }
  var r = rnd();
  if (r < CFG.OGRE_VAR_WEAK) {
    var k = Math.max(1, Math.floor(s.length / 3));
    return s[s.length - 1 - Math.floor(rnd() * k)].move;
  }
  if (r < CFG.OGRE_VAR_WEAK + CFG.OGRE_VAR_RANDOM) {
    return s[Math.floor(rnd() * s.length)].move;
  }
  var top = s.filter(function (x) { return x.score >= s[0].score - 0.1; });
  return top[Math.floor(rnd() * top.length)].move;
}

U.engine = {
  evaluate: staticEval, scoreMoves: scoreMoves,
  bestSearch: bestSearch, quietBest: quietBest, playMove: playMove
};
})();
