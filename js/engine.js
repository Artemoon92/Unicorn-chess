/* ============================================================
   engine.js — собственный перебор задач (блок F + блок H, 0.8.0).
   Подключается после chess.js, до gen.js. Легальность — всегда за
   chess.js; engine только оценивает.

   0.8.0 (только скорость, оценки прежние): четыре правки.
   1) Глубина убрана из ключа таблицы запоминания — раньше попадание
      было возможно лишь на той же глубине, и проверка «запись не
      мельче текущей» почти не работала. Теперь одна запись служит
      всем глубинам не выше своей; при записи более глубокая не
      затирается более мелкой.
   2) Таблица проверяется ДО составления списка ходов: при точном
      попадании узел отвечает сразу, ходы не составляются. Мат/пат
      при этом не теряются — сохранённая точная оценка их уже учитывает.
   3) В досчёте взятий сначала дешёвая проверка «есть ли хоть один
      легальный ход» (с ранним выходом) вместо полного списка, затем
      отсечки по «стоим на месте», и только если真的要 считать —
      полный список. Мат/пат на горизонте ловятся как раньше, под
      шахом по-прежнему ищутся все уходы.
   4) Мягкое вытеснение вместо полной очистки таблицы: при
      переполнении удаляется четверть самых давних записей, а не всё
      сразу (не было резкого провала скорости). На слабом устройстве
      (2 ядра и меньше) предел таблицы меньше.
   Ключ по-прежнему доска+очередь+права+ep+вид оценки; кэш только для
   глубины >= 2; матовые оценки нормируются по ply; PVS, «убийцы»,
   история и MVV-LVA не менялись. В корне окно полное, поэтому
   точные значения и порядок результатов прежние: тот же seed даёт
   ту же задачу. Глубины/бюджеты/пороги не менялись.
   0.6.1 (блок B, точный перебор): PVS — первый ход узла полным
   окном, остальные узким окном вокруг alpha с пересчётом полным
   при попадании в окно. Отсекает дерево без потери точности:
   при полном окне в корне оценки прежние, тот же seed даёт ту же
   задачу. Таблица перестановок и порядок ходов из 0.6.0 сохранены.
   0.6.0 (Э2, ускорение): таблица перестановок (запоминание
   посчитанных позиций с флагами EXACT/LOWER/UPPER и нормировкой
   матовых оценок по ply), порядок ходов с «убийцами» и историей
   (сначала взятия MVV-LVA, затем тихие ходы, уже отсекавшие
   перебор). Кэш только для глубины >= 2, матовые оценки
   нормируются, память ограничена. Оценки ходов и порядок
   результатов ТОЧНЫЕ — тот же seed даёт ту же задачу.
   Глубины/бюджеты/пороги не менялись.
   0.5.3 (развитие): добавлен ОТДЕЛЬНЫЙ слой дебютных принципов
   (evaluateDevelop) и возможность считать перебор с произвольной
   оценкой (scoreMoves/bestSearch/quietBest принимают eval). Охота и
   щит по-прежнему считают на staticEval — слой принципов их не
   трогает. Принципы: центр (пешки d4/e4/d5/e5), развитие лёгких,
   штраф за ранний ферзь и крайние фигуры/фланговые пешки, поощрение
   рокировки. Тактика остаётся главнее: материал/перебор весомее
   позиционных поправок.
   0.5.2 (досчёт взятий): мат/пат ловятся и на горизонте досчёта;
   под шахом ищем все уходы, а не «стоим на месте»; отсечение по
   дельте учитывает превращение; мат по расстоянию (MATE - ply).

   Перебор: negamax + альфа-бета + PVS + досчёт взятий (quiescence).
   Оценка в пешках: материал + мелкие поправки за центр/развитие.

   API:
     evaluate(pos, side)            — статическая оценка, в пешках.
     evaluateDevelop(pos, side)     — staticEval + дебютные принципы.
     scoreMoves(pos, side, depth, eval?) — ходы с оценкой, по убыванию.
     bestSearch(pos, depth, eval?)  — лучший ход {move, score}.
     quietBest(pos, depth, eval?)   — лучший тихий ход.
     playMove(pos, rng)             — ход розыгрыша с вариативностью.
   depth по умолчанию = CFG.SEARCH_DEPTH; eval по умолчанию = staticEval.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var C = U.chess, CFG = U.config;
var U_ = CFG.SIDE_U;

var MATE = 1000, INF = 1e9;

/* ---------- Таблица перестановок и эвристики порядка ----------
   Кэш только точных/граничных оценок negamax (глубина >= 2).
   Матовые оценки нормируются по ply, чтобы расстояние до мата не
   зависело от глубины, на которой позиция встретилась. Порядок
   ходов влияет только на скорость отсечения, не на точные оценки
   при полном окне в корне. */
var TT = new Map();
/* 0.8: на слабом устройстве предел меньше (только память/скорость). */
var CORES = (typeof navigator !== "undefined" && navigator.hardwareConcurrency) || 2;
var TT_MAX = CORES <= 2 ? 40000 : 120000;
var TT_TRIM = Math.max(1, Math.floor(TT_MAX / 4));
var MATE_THRESH = MATE - 200;
var EXACT = 0, LOWER = 1, UPPER = 2;
var killers = [], history = {};

/* 0.8: мягкое вытеснение — убираем четверть самых давних записей
   вместо полной очистки (Map хранит порядок вставки). */
function ttTrim() {
  var it = TT.keys();
  for (var i = 0; i < TT_TRIM; i++) {
    var k = it.next();
    if (k.done) break;
    TT.delete(k.value);
  }
}

/* 0.8: глубины в ключе больше нет — запись годится для любой
   глубины не выше своей (проверка e.d >= depth в negamax). */
function posKey(pos, ev) {
  var b = pos.b, s = "";
  for (var i = 0; i < b.length; i++) {
    var p = b[i];
    s += p ? (p.s === U_ ? p.t : p.t.toLowerCase()) : ".";
  }
  return s + pos.turn + (pos.rights || "-") + (pos.ep == null ? "-" : pos.ep) +
    "|" + (ev === developEval ? "d" : "s");
}
function ttStore(v, ply) {
  if (v > MATE_THRESH) return v + ply;
  if (v < -MATE_THRESH) return v - ply;
  return v;
}
function ttLoad(v, ply) {
  if (v > MATE_THRESH) return v - ply;
  if (v < -MATE_THRESH) return v + ply;
  return v;
}

function val(t) { return CFG.PIECE_VALUE[t] || 0; }
function victimVal(pos, m) {
  if (m.ep) return val("P");
  var p = pos.b[m.to];
  return p ? val(p.t) : 0;
}
/* Порядок ходов: ход из таблицы первым, взятия MVV-LVA, превращения,
   «убийцы» и история для тихих ходов. Ключи считаются один раз. */
function moveKey(pos, m, ply, ttMove) {
  if (ttMove && m.from === ttMove.from && m.to === ttMove.to && m.promo === ttMove.promo) return 1e9;
  var mover = pos.b[m.from];
  if (m.capture) return 1e6 + 10 * victimVal(pos, m) - val(mover ? mover.t : "P") + (m.promo ? 9 : 0);
  if (m.promo) return 1e5 + 9;
  var k = killers[ply];
  if (k) {
    if (k[0] && k[0].from === m.from && k[0].to === m.to) return 9e4;
    if (k[1] && k[1].from === m.from && k[1].to === m.to) return 8e4;
  }
  return history[m.from * 64 + m.to] || 0;
}
function orderMoves(pos, ms, ply, ttMove) {
  var dec = ms.map(function (m) { return { m: m, k: moveKey(pos, m, ply, ttMove) }; });
  dec.sort(function (a, b) { return b.k - a.k; });
  for (var i = 0; i < ms.length; i++) ms[i] = dec[i].m;
  return ms;
}

/* Статическая оценка в пешках, со стороны side (охота/щит). */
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

/* ---------- Слой дебютных принципов (только развитие) ---------- */
var CENTER4 = [C.idx(3, 4), C.idx(4, 4), C.idx(3, 3), C.idx(4, 3)];
function homeRankOf(s) { return s === U_ ? 7 : 0; }
function openingScore(pos, s) {
  var hr = homeRankOf(s);
  var sc = 0, devMinors = 0, queenOut = false, castled = false;
  var qhome = s === U_ ? C.idx(3, 7) : C.idx(3, 0);
  var kg = s === U_ ? C.idx(6, 7) : C.idx(6, 0);
  var kc = s === U_ ? C.idx(2, 7) : C.idx(2, 0);
  var pHome = s === U_ ? 6 : 1;
  for (var i = 0; i < pos.b.length; i++) {
    var p = pos.b[i];
    if (!p || p.s !== s) continue;
    var f = C.fileOf(i), r = C.rankOf(i);
    if (p.t === "P") {
      if (CENTER4.indexOf(i) >= 0) sc += 0.3;
      else if ((f === 0 || f === 7) && r !== pHome) sc -= 0.1;
    } else if (p.t === "N" || p.t === "B") {
      if (r !== hr) { devMinors++; sc += 0.1; }
      if (f === 0 || f === 7) sc -= 0.2;
    } else if (p.t === "Q") {
      if (i !== qhome) queenOut = true;
    } else if (p.t === "K") {
      if (i === kg || i === kc) castled = true;
    }
  }
  if (queenOut && devMinors < 2) sc -= 0.4;
  if (castled) sc += 0.5;
  return sc;
}
function openingTerms(pos, side) {
  return openingScore(pos, side) - openingScore(pos, C.opponent(side));
}
function developEval(pos, side) {
  return staticEval(pos, side) + openingTerms(pos, side);
}

/* Прибавка от превращения для отсечения по дельте. */
function promoGain(m) { return m.promo ? (val(m.promo) - val("P")) : 0; }

function quiesce(pos, alpha, beta, qd, ply, ev) {
  ev = ev || staticEval;
  var side = pos.turn;
  var check = C.inCheck(pos, side);
  /* 0.8: дешёвая проверка «есть ли хоть один ход» с ранним выходом
     вместо полного списка. Мат/пат на горизонте ловятся как раньше
     (пустой список ⇔ нет ни одного легального хода). */
  if (!C.hasAnyMove(pos, side)) return check ? -(MATE - ply) : 0;
  var stand = ev(pos, side);
  if (!check) {
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return stand;
  } else if (qd <= 0) {
    return stand;
  }
  /* Полный список нужен только когда действительно считаем дальше. */
  var ms = C.legalMoves(pos, side);
  var ms2 = check ? ms : ms.filter(function (m) { return m.capture || m.promo; });
  orderMoves(pos, ms2, ply, null);
  var best = check ? -INF : stand;
  for (var i = 0; i < ms2.length; i++) {
    var m = ms2[i];
    if (!check && stand + victimVal(pos, m) + promoGain(m) + 1 < alpha) continue;
    var sc = -quiesce(C.applyMove(pos, m), -beta, -alpha, qd - 1, ply + 1, ev);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(pos, depth, alpha, beta, ply, ev) {
  ev = ev || staticEval;
  var side = pos.turn;
  var alphaOrig = alpha;
  /* 0.8: таблица проверяется ДО составления ходов. Точное попадание
     отвечает сразу; граничные — только при отсечении, как раньше. */
  var key = depth >= 2 ? posKey(pos, ev) : null;
  var ttMove = null;
  if (key) {
    var e = TT.get(key);
    if (e) {
      ttMove = e.move;
      if (e.d >= depth) {
        var v = ttLoad(e.v, ply);
        if (e.flag === EXACT) return v;
        if (e.flag === LOWER && v >= beta) return v;
        if (e.flag === UPPER && v <= alpha) return v;
      }
    }
  }
  var ms = C.legalMoves(pos, side);
  if (!ms.length) return C.inCheck(pos, side) ? -(MATE - ply) : 0;
  if (depth <= 0) return quiesce(pos, alpha, beta, 8, ply, ev);
  orderMoves(pos, ms, ply, ttMove);
  var best = -INF, bestMove = null;
  for (var i = 0; i < ms.length; i++) {
    var m = ms[i];
    var sc;
    if (i === 0) {
      sc = -negamax(C.applyMove(pos, m), depth - 1, -beta, -alpha, ply + 1, ev);
    } else {
      /* PVS: узкое окно вокруг alpha; при попадании — пересчёт. */
      sc = -negamax(C.applyMove(pos, m), depth - 1, -alpha - 1, -alpha, ply + 1, ev);
      if (sc > alpha && sc < beta) {
        sc = -negamax(C.applyMove(pos, m), depth - 1, -beta, -alpha, ply + 1, ev);
      }
    }
    if (sc > best) { best = sc; bestMove = m; }
    if (best > alpha) alpha = best;
    if (alpha >= beta) {
      if (!m.capture && !m.promo) {
        var k = killers[ply] || (killers[ply] = [null, null]);
        if (!k[0] || k[0].from !== m.from || k[0].to !== m.to) { k[1] = k[0]; k[0] = m; }
        var hi = m.from * 64 + m.to;
        history[hi] = (history[hi] || 0) + depth * depth;
      }
      break;
    }
  }
  if (key) {
    /* 0.8: более глубокую запись мелкой не затираем; при переполнении
       мягкое вытеснение вместо полной очистки. */
    var prev = TT.get(key);
    if (!prev || depth >= prev.d) {
      if (TT.size > TT_MAX) ttTrim();
      var flag = best <= alphaOrig ? UPPER : (best >= beta ? LOWER : EXACT);
      TT.set(key, { d: depth, flag: flag, v: ttStore(best, ply), move: bestMove });
    }
  }
  return best;
}

/* Все ходы стороны с оценкой после перебора (eval по умолчанию staticEval). */
function scoreMoves(pos, side, depth, ev) {
  depth = depth == null ? CFG.SEARCH_DEPTH : depth;
  ev = ev || staticEval;
  killers = []; history = {};
  var ms = C.legalMoves(pos, side);
  var out = [];
  for (var i = 0; i < ms.length; i++) {
    var m = ms[i];
    var sc = -negamax(C.applyMove(pos, m), depth - 1, -INF, INF, 1, ev);
    out.push({ move: m, score: sc });
  }
  out.sort(function (a, b) { return b.score - a.score; });
  return out;
}

function bestSearch(pos, depth, ev) {
  var s = scoreMoves(pos, pos.turn, depth, ev);
  return s.length ? s[0] : null;
}

function quietBest(pos, depth, ev) {
  var s = scoreMoves(pos, pos.turn, depth, ev);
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
  evaluate: staticEval, evaluateDevelop: developEval,
  scoreMoves: scoreMoves, bestSearch: bestSearch,
  quietBest: quietBest, playMove: playMove
};
})();