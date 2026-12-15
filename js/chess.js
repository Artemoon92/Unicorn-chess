/* ============================================================
   chess.js — ядро шахмат (§3–4). Пятый <script>.
   Позиция: {b: Array(64), turn:"u"|"o"}, клетка 0 = a8 (верх-лево),
   свои идут вверх (dir -1). Рокировки и прохода нет.
   Стартовые/промо-ряды выводятся из PAWN_DIR (не из PAWN_HOME),
   поэтому ходы корректны независимо от справочных данных.
   Карта атак считается один раз на позицию; ходы-кандидаты
   симулируются с пересчётом. Пины не исключаются из карты:
   «под боем» — интуитивное, легальность проверяется симуляцией.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
  var N = CFG.BOARD_SIZE;
  var DIR = CFG.PAWN_DIR;
  var HOME = {}, PROMO = {};
  [CFG.SIDE_U, CFG.SIDE_O].forEach(function (s) {
    HOME[s] = DIR[s] === -1 ? N - 2 : 1;
    PROMO[s] = DIR[s] === -1 ? 0 : N - 1;
  });

  var KN = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  var KG = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  var RD = [[1,0],[-1,0],[0,1],[0,-1]];
  var BD = [[1,1],[1,-1],[-1,1],[-1,-1]];

  function idx(f, r) { return r * N + f; }
  function fileOf(i) { return i % N; }
  function rankOf(i) { return Math.floor(i / N); }
  function inB(f, r) { return f >= 0 && f < N && r >= 0 && r < N; }
  function opponent(s) { return s === CFG.SIDE_U ? CFG.SIDE_O : CFG.SIDE_U; }
  function sqName(i) { return "abcdefgh"[fileOf(i)] + (N - rankOf(i)); }

  function emptyPos(turn) {
    return { b: new Array(N * N).fill(null), turn: turn || CFG.SIDE_U };
  }
  function clonePos(p) { return { b: p.b.slice(), turn: p.turn }; }
  function kingSq(pos, side) {
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (p && p.t === "K" && p.s === side) return i;
    }
    return -1;
  }
  function count(pos) {
    var n = 0;
    for (var i = 0; i < pos.b.length; i++) if (pos.b[i]) n++;
    return n;
  }

  /* ---------- Лучи: общий ходок для атак и ходов ---------- */
  function rays(pos, f, r, dirs, cb) {
    for (var d = 0; d < dirs.length; d++) {
      var nf = f + dirs[d][0], nr = r + dirs[d][1];
      while (inB(nf, nr)) {
        var to = idx(nf, nr), p = pos.b[to];
        if (cb(to, p) === false) break;
        if (p) break;
        nf += dirs[d][0]; nr += dirs[d][1];
      }
    }
  }
  function sliderDirs(t) {
    if (t === "R") return RD;
    if (t === "B") return BD;
    if (t === "Q") return RD.concat(BD);
    return null;
  }

  /* ---------- Атаки фигуры (пешка — только диагонали) ---------- */
  function pieceAttacks(pos, i) {
    var p = pos.b[i], out = [];
    if (!p) return out;
    var f = fileOf(i), r = rankOf(i), nf, nr, k;
    if (p.t === "P") {
      for (k = -1; k <= 1; k += 2) {
        nf = f + k; nr = r + DIR[p.s];
        if (inB(nf, nr)) out.push(idx(nf, nr));
      }
      return out;
    }
    if (p.t === "N" || p.t === "K") {
      var offs = p.t === "N" ? KN : KG;
      for (k = 0; k < offs.length; k++) {
        nf = f + offs[k][0]; nr = r + offs[k][1];
        if (inB(nf, nr)) out.push(idx(nf, nr));
      }
      return out;
    }
    rays(pos, f, r, sliderDirs(p.t), function (to) { out.push(to); return true; });
    return out;
  }

  /* ---------- Карта атак/защит: map[side][sq] = [источники] ----------
     Слайдер бьёт до первой занятой клетки включительно:
     враг там — взятие, свой — защита. */
  function attackMap(pos) {
    var map = { u: [], o: [] };
    for (var i = 0; i < N * N; i++) { map.u.push([]); map.o.push([]); }
    for (var s = 0; s < pos.b.length; s++) {
      var p = pos.b[s];
      if (!p) continue;
      var atk = pieceAttacks(pos, s);
      for (var a = 0; a < atk.length; a++) map[p.s][atk[a]].push(s);
    }
    return map;
  }

  /* ---------- Прямая атакованность (для шахов) ---------- */
  function isAttacked(pos, sq, by) {
    var f = fileOf(sq), r = rankOf(sq), k, nf, nr, p;
    var d = DIR[by];
    for (k = -1; k <= 1; k += 2) {
      nf = f + k; nr = r - d;
      if (inB(nf, nr)) {
        p = pos.b[idx(nf, nr)];
        if (p && p.s === by && p.t === "P") return true;
      }
    }
    for (k = 0; k < KN.length; k++) {
      nf = f + KN[k][0]; nr = r + KN[k][1];
      if (inB(nf, nr)) {
        p = pos.b[idx(nf, nr)];
        if (p && p.s === by && p.t === "N") return true;
      }
    }
    for (k = 0; k < KG.length; k++) {
      nf = f + KG[k][0]; nr = r + KG[k][1];
      if (inB(nf, nr)) {
        p = pos.b[idx(nf, nr)];
        if (p && p.s === by && p.t === "K") return true;
      }
    }
    var hit = false;
    rays(pos, f, r, RD, function (to, q) {
      if (q) { hit = q.s === by && (q.t === "R" || q.t === "Q"); return false; }
      return true;
    });
    if (hit) return true;
    rays(pos, f, r, BD, function (to, q) {
      if (q) { hit = q.s === by && (q.t === "B" || q.t === "Q"); return false; }
      return true;
    });
    return hit;
  }
  function inCheck(pos, side) {
    var k = kingSq(pos, side);
    return k >= 0 && isAttacked(pos, k, opponent(side));
  }

  /* ---------- Псевдо- и легальные ходы ---------- */
  function mk(from, to, target, promo, dbl) {
    return { from: from, to: to, capture: !!target, promo: promo || null, double: !!dbl };
  }
  function pseudoMoves(pos, i) {
    var p = pos.b[i], out = [];
    if (!p) return out;
    var f = fileOf(i), r = rankOf(i), nf, nr, to, q, k;
    var side = p.s, enemy = opponent(side);
    if (p.t === "P") {
      var d = DIR[side];
      nr = r + d;
      if (inB(f, nr) && !pos.b[idx(f, nr)]) {
        to = idx(f, nr);
        out.push(mk(i, to, null, rankOf(to) === PROMO[side] ? CFG.PROMOTE_TO : null));
        if (r === HOME[side]) {
          var to2 = idx(f, r + 2 * d);
          if (!pos.b[to2]) out.push(mk(i, to2, null, null, true));
        }
      }
      for (k = -1; k <= 1; k += 2) {
        nf = f + k; nr = r + d;
        if (inB(nf, nr)) {
          to = idx(nf, nr); q = pos.b[to];
          if (q && q.s === enemy) {
            out.push(mk(i, to, q, rankOf(to) === PROMO[side] ? CFG.PROMOTE_TO : null));
          }
        }
      }
      return out;
    }
    if (p.t === "N" || p.t === "K") {
      var offs = p.t === "N" ? KN : KG;
      for (k = 0; k < offs.length; k++) {
        nf = f + offs[k][0]; nr = r + offs[k][1];
        if (!inB(nf, nr)) continue;
        to = idx(nf, nr); q = pos.b[to];
        if (!q || q.s === enemy) out.push(mk(i, to, q));
      }
      return out;
    }
    rays(pos, f, r, sliderDirs(p.t), function (to2, q2) {
      if (!q2) { out.push(mk(i, to2, null)); return true; }
      if (q2.s === enemy) out.push(mk(i, to2, q2));
      return false;
    });
    return out;
  }

  // Очередь переходит к сопернику стороны, сделавшей ход,
  // независимо от устаревшего pos.turn — симуляция всегда консистентна.
  function applyMove(pos, m) {
    var b = pos.b.slice();
    var p = b[m.from];
    b[m.from] = null;
    b[m.to] = m.promo ? { t: m.promo, s: p.s } : p;
    return { b: b, turn: opponent(p.s) };
  }

  function legalFrom(pos, i) {
    var p = pos.b[i];
    if (!p) return [];
    var side = p.s, enemy = opponent(side);
    return pseudoMoves(pos, i).filter(function (m) {
      var after = applyMove(pos, m);
      var k = kingSq(after, side);
      return k < 0 || !isAttacked(after, k, enemy);
    });
  }
  function legalMoves(pos, side) {
    var out = [];
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (p && p.s === side) out = out.concat(legalFrom(pos, i));
    }
    return out;
  }
  function hasAnyMove(pos, side) {
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (p && p.s === side && legalFrom(pos, i).length) return true;
    }
    return false;
  }

  /* ---------- Симуляция + оценка (§4, §6) ----------
     victimGuarded — защитники жертвы ДО взятия («отомстят?»);
     moverSafe — пришедшая/взявшая фигура не под боем ПОСЛЕ;
     newlyAttacked — свои, оголившиеся после хода;
     hanging — свои под боем без защиты после хода. */
  function evaluateMove(pos, m, mapBefore) {
    var p = pos.b[m.from];
    var side = p.s, enemy = opponent(side);
    var mb = mapBefore || attackMap(pos);
    var victim = pos.b[m.to];
    var after = applyMove(pos, m);
    var ma = attackMap(after);
    var atk = ma[enemy][m.to], def = ma[side][m.to];
    var newly = [], hanging = [];
    for (var i = 0; i < after.b.length; i++) {
      var q = after.b[i];
      if (!q || q.s !== side) continue;
      var a = ma[enemy][i].length > 0, d = ma[side][i].length > 0;
      if (a && mb[enemy][i].length === 0) newly.push(i);
      if (a && !d) hanging.push(i);
    }
    return {
      move: m, side: side, capture: victim,
      victimGuarded: victim ? mb[enemy][m.to].length > 0 : false,
      attackedBy: atk, defendedBy: def,
      moverAttacked: atk.length > 0, moverGuarded: def.length > 0,
      moverSafe: atk.length === 0,
      newlyAttacked: newly, hanging: hanging,
      givesCheck: inCheck(after, enemy),
      pos: after, map: ma
    };
  }

  /* ---------- Сериализация для банка заготовок ---------- */
  function toStr(pos) {
    var s = "";
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      s += p ? (p.s === CFG.SIDE_U ? p.t : p.t.toLowerCase()) : ".";
    }
    return s + " " + pos.turn;
  }
  function fromStr(str) {
    var parts = String(str).trim().split(/\s+/);
    var body = parts[0];
    if (body.length !== N * N) return null;
    var pos = emptyPos(parts[1] === CFG.SIDE_O ? CFG.SIDE_O : CFG.SIDE_U);
    for (var i = 0; i < body.length; i++) {
      var c = body[i];
      if (c === ".") continue;
      var up = c.toUpperCase();
      if (CFG.PIECES.indexOf(up) < 0) return null;
      pos.b[i] = { t: up, s: c === up ? CFG.SIDE_U : CFG.SIDE_O };
    }
    return pos;
  }

  U.chess = {
    SIZE: N, idx: idx, fileOf: fileOf, rankOf: rankOf, inB: inB,
    sqName: sqName, opponent: opponent,
    emptyPos: emptyPos, clonePos: clonePos, kingSq: kingSq, count: count,
    pieceAttacks: pieceAttacks, attackMap: attackMap,
    isAttacked: isAttacked, inCheck: inCheck,
    pseudoMoves: pseudoMoves, legalFrom: legalFrom, legalMoves: legalMoves,
    hasAnyMove: hasAnyMove, applyMove: applyMove, evaluateMove: evaluateMove,
    toStr: toStr, fromStr: fromStr
  };
})();