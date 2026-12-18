/* ============================================================
   engine.js — мост к vendored js-chess-engine v1.0.3 (UMD)
   плюс СОБСТВЕННЫЙ перебор (блок F). Подключается после
   chess.js и vendor/js-chess-engine.js, до gen.js.

   Мост (как раньше): движок-ассистент/оракул для розыгрыша и
   дифф-тестов. НЕ авторитет легальности: каждый ход сверяется с
   нашим chess.legalMoves; при расхождении — null.

   Блок F: свой перебор negamax + альфа-бета + досчёт взятий
   (quiescence), работает БЕЗ библиотеки. Оценка в пешках:
   материал + мелкие поправки за центр/развитие. Мат/пат ловятся
   по отсутствию легальных ходов. Досчёт взятий убирает «эффект
   горизонта»: даровая фигура, которую отберут в размене, больше
   не считается даровой.

   Новое API:
     evaluate(pos, side)          — статическая оценка, в пешках.
     scoreMoves(pos, side, depth) — все ходы стороны с оценкой
                                    после перебора, по убыванию.
     bestSearch(pos, depth)       — лучший ход {move, score}.
     quietBest(pos, depth)        — лучший тихий ход (для ответа
                                    огра во 2-м шаге охоты).
     playMove(pos, rng)           — ход розыгрыша с вариативностью
                                    (иногда случайный, иногда слабо).
   depth по умолчанию = CFG.SEARCH_DEPTH; генератор может звать
   с меньшей глубиной для скорости проверки.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var C = U.chess, util = U.util, CFG = U.config;
var LIB_NAME = "js-chess-engine";
var U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;

function lib() { return window[LIB_NAME] || null; }

function available() {
  var L = lib();
  return !!(L && typeof L.Game === "function");
}

/* Диагностика для консоли: что именно нашлось в библиотеке. */
function info() {
  var L = lib();
  if (!L) return { lib: false, ready: false };
  var p = L.Game && L.Game.prototype;
  function has(n) { return !!(p && typeof p[n] === "function"); }
  return {
    lib: true, ready: available(),
    move: has("move"), moves: has("moves"), aiMove: has("aiMove"),
    exportFEN: has("exportFEN"), exportJson: has("exportJson")
  };
}

/* ---------- Клетки: наши индексы ↔ 'E2' движка ---------- */
function fromSq(s) {
  s = String(s).toUpperCase();
  var f = "ABCDEFGH".indexOf(s[0]);
  var r = 8 - (+s[1]);
  return C.inB(f, r) ? C.idx(f, r) : -1;
}

function makeGame(pos) {
  if (!available()) return null;
  var L = lib();
  var fen = C.toFen(pos);
  var g = null;
  try { g = new L.Game(fen); } catch (err) { return null; }
  if (!g || typeof g.exportFEN !== "function") return null;
  try {
    var got = String(g.exportFEN()).split(" ");
    var want = fen.split(" ");
    if (got[0] !== want[0] || got[1] !== want[1]) return null;
  } catch (err) { return null; }
  return g;
}

function seeded(rng, fn) {
  if (!rng) return fn();
  var orig = Math.random;
  Math.random = function () { return rng.next(); };
  try { return fn(); } finally { Math.random = orig; }
}

function clampLevel(level) {
  var n = Math.floor(+level);
  if (!isFinite(n)) n = 1;
  return util.clamp(n, 0, 4);
}

function parseReply(rep) {
  if (!rep || typeof rep !== "object") return null;
  var keys = Object.keys(rep);
  if (keys.length !== 1) return null;
  var from = fromSq(keys[0]);
  var to = fromSq(rep[keys[0]]);
  if (from < 0 || to < 0) return null;
  return { from: from, to: to };
}

function ourMove(pos, ft) {
  if (!ft) return null;
  var ms = C.legalMoves(pos, pos.turn);
  for (var i = 0; i < ms.length; i++) {
    if (ms[i].from === ft.from && ms[i].to === ft.to) return ms[i];
  }
  return null;
}

function bestMove(pos, level, rng) {
  var g = makeGame(pos);
  if (!g || typeof g.aiMove !== "function") return null;
  var lv = clampLevel(level);
  var rep = null;
  try {
    rep = seeded(rng, function () { return g.aiMove(lv); });
  } catch (err) { return null; }
  return ourMove(pos, parseReply(rep));
}

function quietMove(pos, level, rng) {
  var m = bestMove(pos, level, rng);
  return m && !m.capture ? m : null;
}

function moves(pos) {
  var g = makeGame(pos);
  if (!g || typeof g.moves !== "function") return null;
  var raw = null;
  try { raw = g.moves(); } catch (err) { return null; }
  if (!raw || typeof raw !== "object") return null;
  var out = [];
  Object.keys(raw).forEach(function (k) {
    var from = fromSq(k);
    var tos = raw[k];
    if (from < 0 || !Array.isArray(tos)) return;
    tos.forEach(function (t) {
      var to = fromSq(t);
      if (to >= 0) out.push({ from: from, to: to });
    });
  });
  return out;
}

function status(pos) {
  var g = makeGame(pos);
  if (!g || typeof g.exportJson !== "function") return null;
  try {
    var s = g.exportJson();
    var mate = !!s.checkMate;
    return {
      check: !!s.check,
      mate: mate,
      stalemate: !mate && !!s.isFinished
    };
  } catch (err) { return null; }
}

/* ============================================================
   Блок F: собственный перебор.
   ============================================================ */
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

/* Досчёт взятий до «тихой» позиции: убирает эффект горизонта. */
function quiesce(pos, alpha, beta, qd) {
  var side = pos.turn;
  var stand = staticEval(pos, side);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (qd <= 0) return alpha;
  var ms = C.legalMoves(pos, side).filter(function (m) { return m.capture; });
  orderMoves(pos, ms);
  var best = stand;
  for (var i = 0; i < ms.length; i++) {
    var m = ms[i];
    /* отсечение по дельте: заведомо не дотянет до alpha */
    if (stand + victimVal(pos, m) + 1 < alpha) continue;
    var sc = -quiesce(C.applyMove(pos, m), -beta, -alpha, qd - 1);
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
  if (depth <= 0) return quiesce(pos, alpha, beta, 8);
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
  available: available, info: info,
  bestMove: bestMove, quietMove: quietMove,
  moves: moves, status: status,
  evaluate: staticEval, scoreMoves: scoreMoves,
  bestSearch: bestSearch, quietBest: quietBest, playMove: playMove
};
})();
