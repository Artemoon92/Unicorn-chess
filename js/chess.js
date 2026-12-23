/* ============================================================
   chess.js — ядро шахмат (§3–4). Пятый <script>.
   0.6.1 (блок B): предпосчитанные таблицы атак/ходов коня, короля
   и пешки (KN_T/KG_T/PAWN_T/PAWN_A). Строятся один раз из тех же
   смещений и в том же порядке, что и обход, — множества и порядок
   клеток идентичны, оценки и задачи не меняются; на каждый вызов
   исчезают проверки границ и циклы смещений. Слайдеры и логика
   хода/отката (Э1) не тронуты. Таблицы только читаются.
   0.6.0 (Э1, ускорение): клетки королей запоминаются в позиции
   (поле k), легальность и флаг шаха проверяются ходом с откатом на
   одной доске без копии массива и без повторного поиска короля.
   Порядок ходов, поля хода и внешнее поведение не изменились —
   тот же seed даёт ту же задачу. Публичный applyMove по-прежнему
   возвращает независимую позицию.
   0.5.0 (чистка E, раунд 0.5): из fromStr убрана переходная
   legacy-ветка (64 клетки + сторона) — gen.js и банк давно на
   FEN; fromStr теперь просто вызывает fromFen. Правила, карта
   атак и оценка ходов без изменений.
   0.3.0: полные правила НАТИВО — рокировка, взятие на проходе,
   промо, шах/мат/пат. Движок-оракул НЕ авторитет легальности:
   ядро самодостаточно. CFG.CASTLING/EN_PASSANT больше не
   читаются (флаги уберём на шаге config 0.3.0).
   Позиция: {b: Array(64), turn:"u"|"o", rights, ep, half, full}.
   Клетка 0 = a8 (верх-лево), свои идут вверх (dir -1).
   rights — строка FEN-вида ("KQkq"/"-"), ep — индекс клетки
   или null, half/full — счётчики FEN. Ряды выводятся из
   PAWN_DIR, не из PAWN_HOME.
   Ход: {from,to,capture,promo,double,ep,castle,check}.
   capture — булев (контракт board/modes/gen), castle "K"/"Q"/null,
   check заполняется в legalFrom на готовой симуляции.
   Карта атак считается один раз на позицию: слайдер до первой
   занятой включительно (защита), пешка только диагонали, пины
   не исключаются — легальность проверяется симуляцией.
   evaluateMove flag-aware: ep-жертва — соседняя пешка.
   Сериализация: toFen/fromFen (w/b ↔ u/o), toStr = toFen.
   fromStr: только FEN (gen.js и банк на FEN); legacy-ветка
   64 клетки удалена в 0.5.0 (чистка E).
   Промо — авто-ферзь CFG.PROMOTE_TO, недопромо не генерируем.
   Ничьи 50 ходов/повтором не считаем: не цель тренажёра.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
  var N = CFG.BOARD_SIZE;
  var DIR = CFG.PAWN_DIR;
  var U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
  var HOME = {}, PROMO = {};
  [U_, O_].forEach(function (s) {
    HOME[s] = DIR[s] === -1 ? N - 2 : 1;
    PROMO[s] = DIR[s] === -1 ? 0 : N - 1;
  });
  /* Ряд пропущенной клетки двойного хода ВРАГА: свои берут ep
     на ряду 2 (после двойного огра), огры — на ряду 5. */
  var EP_RANK = {};
  EP_RANK[U_] = HOME[O_] + DIR[O_];
  EP_RANK[O_] = HOME[U_] + DIR[U_];

  var KN = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  var KG = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  var RD = [[1,0],[-1,0],[0,1],[0,-1]];
  var BD = [[1,1],[1,-1],[-1,1],[-1,-1]];

  /* ---------- Таблицы атак/ходов (блок B) ----------
     Тот же порядок, что и обход смещений; только чтение. */
  var KN_T = [], KG_T = [], PAWN_T = { u: [], o: [] }, PAWN_A = { u: [], o: [] };
  (function () {
    for (var sq = 0; sq < N * N; sq++) {
      var f = fileOf(sq), r = rankOf(sq), k, nf, nr;
      var kn = [], kg = [];
      for (k = 0; k < KN.length; k++) { nf = f + KN[k][0]; nr = r + KN[k][1]; if (inB(nf, nr)) kn.push(idx(nf, nr)); }
      for (k = 0; k < KG.length; k++) { nf = f + KG[k][0]; nr = r + KG[k][1]; if (inB(nf, nr)) kg.push(idx(nf, nr)); }
      KN_T[sq] = kn; KG_T[sq] = kg;
      [U_, O_].forEach(function (s) {
        var d = DIR[s], pa = [], aa = [];
        for (var t = -1; t <= 1; t += 2) { nf = f + t; nr = r + d; if (inB(nf, nr)) pa.push(idx(nf, nr)); }
        for (t = -1; t <= 1; t += 2) { nf = f + t; nr = r - d; if (inB(nf, nr)) aa.push(idx(nf, nr)); }
        PAWN_T[s][sq] = pa; PAWN_A[s][sq] = aa;
      });
    }
  })();

  function idx(f, r) { return r * N + f; }
  function fileOf(i) { return i % N; }
  function rankOf(i) { return Math.floor(i / N); }
  function inB(f, r) { return f >= 0 && f < N && r >= 0 && r < N; }
  function opponent(s) { return s === U_ ? O_ : U_; }
  function sqName(i) { return "abcdefgh"[fileOf(i)] + (N - rankOf(i)); }

  /* Угловая клетка → право, которое гаснет при уходе ладьи
     или взятии на этой клетке. */
  var CORNER = {};
  CORNER[idx(7, N - 1)] = "K";
  CORNER[idx(0, N - 1)] = "Q";
  CORNER[idx(7, 0)] = "k";
  CORNER[idx(0, 0)] = "q";

  function emptyPos(turn) {
    return {
      b: new Array(N * N).fill(null),
      turn: turn || U_,
      rights: "-", ep: null, half: 0, full: 1,
      k: { u: -1, o: -1 }
    };
  }
  function clonePos(p) {
    return {
      b: p.b.slice(), turn: p.turn,
      rights: p.rights || "-", ep: p.ep == null ? null : p.ep,
      half: p.half || 0, full: p.full || 1,
      k: p.k ? { u: p.k.u, o: p.k.o } : null
    };
  }
  function kingSq(pos, side) {
    if (pos.k) return pos.k[side];
    var k = { u: -1, o: -1 };
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (p && p.t === "K") k[p.s] = i;
    }
    pos.k = k;
    return k[side];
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
    var p = pos.b[i];
    if (!p) return [];
    if (p.t === "P") return PAWN_T[p.s][i];
    if (p.t === "N") return KN_T[i];
    if (p.t === "K") return KG_T[i];
    var out = [];
    rays(pos, fileOf(i), rankOf(i), sliderDirs(p.t), function (to) { out.push(to); return true; });
    return out;
  }

  /* ---------- Карта атак/защит: map[side][sq] = [источники] ----------
     Слайдер бьёт до первой занятой клетки включительно:
     враг там — взятие, свой — защита. Семантика 0.2.1 сохранена. */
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

  /* ---------- Прямая атакованность (шахи, связки, рокировка) ----------
     Каждая линия просматривается ОТДЕЛЬНО с немедленным выходом.
     Общий накопитель на все линии недопустим: своя фигура на
     следующей линии сбивала уже найденную атаку и шах пропадал. */
  function sliderHit(pos, f, r, dirs, by, types) {
    for (var d = 0; d < dirs.length; d++) {
      var nf = f + dirs[d][0], nr = r + dirs[d][1];
      while (inB(nf, nr)) {
        var q = pos.b[idx(nf, nr)];
        if (q) {
          if (q.s === by && types.indexOf(q.t) >= 0) return true;
          break;
        }
        nf += dirs[d][0]; nr += dirs[d][1];
      }
    }
    return false;
  }
  function isAttacked(pos, sq, by) {
    var k, p;
    var pa = PAWN_A[by][sq];
    for (k = 0; k < pa.length; k++) { p = pos.b[pa[k]]; if (p && p.s === by && p.t === "P") return true; }
    var kn = KN_T[sq];
    for (k = 0; k < kn.length; k++) { p = pos.b[kn[k]]; if (p && p.s === by && p.t === "N") return true; }
    var kg = KG_T[sq];
    for (k = 0; k < kg.length; k++) { p = pos.b[kg[k]]; if (p && p.s === by && p.t === "K") return true; }
    if (sliderHit(pos, fileOf(sq), rankOf(sq), RD, by, "RQ")) return true;
    return sliderHit(pos, fileOf(sq), rankOf(sq), BD, by, "BQ");
  }
  function inCheck(pos, side) {
    var k = kingSq(pos, side);
    return k >= 0 && isAttacked(pos, k, opponent(side));
  }

  /* ---------- Ходы ---------- */
  function mk(from, to, target) {
    return {
      from: from, to: to, capture: !!target,
      promo: null, double: false, ep: false, castle: null, check: false
    };
  }

  /* Рокировка: права + ладья на месте + пусто между + король не
     под шахом + транзитные клетки не биты. Клетка b ферзевого
     фланга должна быть только пустой. Финальную клетку короля
     дополнительно перепроверяет симуляция в legalFrom. */
  function castleMoves(pos, i) {
    var p = pos.b[i], out = [];
    var side = p.s, enemy = opponent(side);
    var hr = DIR[side] === -1 ? N - 1 : 0;
    if (i !== idx(4, hr)) return out;
    if (isAttacked(pos, i, enemy)) return out;
    var kChar = side === U_ ? "K" : "k";
    var qChar = side === U_ ? "Q" : "q";
    if (pos.rights.indexOf(kChar) >= 0) {
      var rh = idx(7, hr), f1 = idx(5, hr), g1 = idx(6, hr);
      var rk = pos.b[rh];
      if (rk && rk.s === side && rk.t === "R" &&
          !pos.b[f1] && !pos.b[g1] &&
          !isAttacked(pos, f1, enemy) && !isAttacked(pos, g1, enemy)) {
        var mk1 = mk(i, g1, null);
        mk1.castle = "K";
        out.push(mk1);
      }
    }
    if (pos.rights.indexOf(qChar) >= 0) {
      var ra = idx(0, hr), d1 = idx(3, hr), c1 = idx(2, hr), b1 = idx(1, hr);
      var rq = pos.b[ra];
      if (rq && rq.s === side && rq.t === "R" &&
          !pos.b[d1] && !pos.b[c1] && !pos.b[b1] &&
          !isAttacked(pos, d1, enemy) && !isAttacked(pos, c1, enemy)) {
        var mq1 = mk(i, c1, null);
        mq1.castle = "Q";
        out.push(mq1);
      }
    }
    return out;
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
        var mp = mk(i, to, null);
        if (rankOf(to) === PROMO[side]) mp.promo = CFG.PROMOTE_TO;
        out.push(mp);
        if (r === HOME[side]) {
          var to2 = idx(f, r + 2 * d);
          if (!pos.b[to2]) {
            var md = mk(i, to2, null);
            md.double = true;
            out.push(md);
          }
        }
      }
      for (k = -1; k <= 1; k += 2) {
        nf = f + k; nr = r + d;
        if (inB(nf, nr)) {
          to = idx(nf, nr); q = pos.b[to];
          if (q && q.s === enemy) {
            var mc = mk(i, to, q);
            if (rankOf(to) === PROMO[side]) mc.promo = CFG.PROMOTE_TO;
            out.push(mc);
          }
        }
      }
      /* Взятие на проходе: цель — пропущенная клетка двойного
         хода ВРАГА, жертва — его пешка рядом с нашей. Вскрытый
         шах по горизонтали ловит симуляция в legalFrom. */
      if (pos.ep != null) {
        var er = rankOf(pos.ep), ef = fileOf(pos.ep);
        if (er === r + d && er === EP_RANK[side] &&
            Math.abs(ef - f) === 1 && !pos.b[pos.ep]) {
          var capSq = idx(ef, r);
          var vp = pos.b[capSq];
          if (vp && vp.s === enemy && vp.t === "P") {
            var me = mk(i, pos.ep, vp);
            me.ep = true;
            out.push(me);
          }
        }
      }
      return out;
    }
    if (p.t === "N" || p.t === "K") {
      var targets = p.t === "N" ? KN_T[i] : KG_T[i];
      for (k = 0; k < targets.length; k++) {
        to = targets[k]; q = pos.b[to];
        if (!q || q.s === enemy) out.push(mk(i, to, q));
      }
      if (p.t === "K") out = out.concat(castleMoves(pos, i));
      return out;
    }
    rays(pos, f, r, sliderDirs(p.t), function (to2, q2) {
      if (!q2) { out.push(mk(i, to2, null)); return true; }
      if (q2.s === enemy) out.push(mk(i, to2, q2));
      return false;
    });
    return out;
  }

  /* ---------- Применение хода: полная модель ---------- */
  function stripRights(rights, chars) {
    var out = "";
    for (var i = 0; i < rights.length; i++) {
      if (rights[i] === "-" || chars.indexOf(rights[i]) >= 0) continue;
      out += rights[i];
    }
    return out || "-";
  }

  // Очередь переходит к сопернику стороны, сделавшей ход,
  // независимо от устаревшего pos.turn — симуляция консистентна.
  function applyMove(pos, m) {
    var b = pos.b.slice();
    var p = b[m.from];
    var side = p.s;
    var rights = pos.rights || "-";
    var ep = null;
    var half = (pos.half || 0) + 1;
    b[m.from] = null;
    if (m.ep) {
      b[idx(fileOf(m.to), rankOf(m.from))] = null;
      b[m.to] = p;
    } else {
      b[m.to] = m.promo ? { t: m.promo, s: side } : p;
    }
    if (m.castle) {
      var hr = rankOf(m.from);
      if (m.castle === "K") {
        b[idx(5, hr)] = b[idx(7, hr)];
        b[idx(7, hr)] = null;
      } else {
        b[idx(3, hr)] = b[idx(0, hr)];
        b[idx(0, hr)] = null;
      }
    }
    /* ep-клетка ставится после любого двойного хода (классический
       FEN), даже если брать на проходе некому. */
    if (m.double) ep = idx(fileOf(m.from), (rankOf(m.from) + rankOf(m.to)) / 2);
    if (p.t === "P" || m.capture) half = 0;
    if (p.t === "K") rights = stripRights(rights, side === U_ ? "KQ" : "kq");
    if (p.t === "R" && CORNER[m.from]) rights = stripRights(rights, CORNER[m.from]);
    if (CORNER[m.to]) rights = stripRights(rights, CORNER[m.to]);
    var kk = { u: kingSq(pos, U_), o: kingSq(pos, O_) };
    if (p.t === "K") kk[side] = m.to;
    return {
      b: b, turn: opponent(side), rights: rights, ep: ep,
      half: half, full: (pos.full || 1) + (side === O_ ? 1 : 0),
      k: kk
    };
  }

  /* ---------- Легальность: симуляция + флаг шаха ---------- */
  /* Ход с откатом на одной доске: легальность и флаг шаха без
     копии массива и без повторного поиска короля. Клетки королей
     берём из кэша позиции; доска всегда возвращается в исходное
     состояние. Порядок и поля ходов прежние. */
  function tryMove(pos, m, side, enemy, ks, ek, wantCheck) {
    var b = pos.b, from = m.from, to = m.to;
    var mover = b[from], taken = b[to];
    var epSq = -1, epPiece = null, rookFrom = -1, rookTo = -1, rookPiece = null;
    b[from] = null;
    if (m.ep) {
      epSq = idx(fileOf(to), rankOf(from));
      epPiece = b[epSq];
      b[epSq] = null;
      b[to] = mover;
    } else {
      b[to] = m.promo ? { t: m.promo, s: side } : mover;
    }
    if (m.castle) {
      var hr = rankOf(from);
      if (m.castle === "K") { rookFrom = idx(7, hr); rookTo = idx(5, hr); }
      else { rookFrom = idx(0, hr); rookTo = idx(3, hr); }
      rookPiece = b[rookFrom];
      b[rookTo] = rookPiece;
      b[rookFrom] = null;
    }
    var kAfter = mover.t === "K" ? to : ks;
    var legal = kAfter >= 0 && !isAttacked(pos, kAfter, enemy);
    if (legal && wantCheck) {
      var ekAfter = to === ek ? -1 : ek;
      m.check = ekAfter >= 0 && isAttacked(pos, ekAfter, side);
    }
    b[from] = mover;
    b[to] = taken;
    if (epSq >= 0) b[epSq] = epPiece;
    if (rookFrom >= 0) { b[rookFrom] = rookPiece; b[rookTo] = null; }
    return legal;
  }
  function legalFrom(pos, i) {
    var p = pos.b[i];
    if (!p) return [];
    var side = p.s, enemy = opponent(side);
    var ks = kingSq(pos, side), ek = kingSq(pos, enemy);
    var ms = pseudoMoves(pos, i), out = [];
    for (var j = 0; j < ms.length; j++) {
      var m = ms[j];
      if (tryMove(pos, m, side, enemy, ks, ek, true)) out.push(m);
    }
    return out;
  }
  function legalMoves(pos, side) {
    var enemy = opponent(side);
    var ks = kingSq(pos, side), ek = kingSq(pos, enemy);
    var out = [];
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (!p || p.s !== side) continue;
      var ms = pseudoMoves(pos, i);
      for (var j = 0; j < ms.length; j++) {
        var m = ms[j];
        if (tryMove(pos, m, side, enemy, ks, ek, true)) out.push(m);
      }
    }
    return out;
  }
  function hasAnyMove(pos, side) {
    var enemy = opponent(side);
    var ks = kingSq(pos, side), ek = kingSq(pos, enemy);
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (!p || p.s !== side) continue;
      var ms = pseudoMoves(pos, i);
      for (var j = 0; j < ms.length; j++) {
        if (tryMove(pos, ms[j], side, enemy, ks, ek, false)) return true;
      }
    }
    return false;
  }

  /* ---------- Симуляция + оценка (§4, §6) ----------
     Контракт полей 0.2.1 сохранён. Flag-aware: для ep жертва —
     соседняя пешка (capture-объект и victimGuarded от её клетки);
     при рокировке hanging/newlyAttacked учитывают ладью через
     пересчёт карты. victimGuarded — защитники жертвы ДО взятия;
     moverSafe — пришедшая фигура не под боем ПОСЛЕ; hanging —
     свои под боем без защиты после хода. */
  function evaluateMove(pos, m, mapBefore) {
    var p = pos.b[m.from];
    var side = p.s, enemy = opponent(side);
    var mb = mapBefore || attackMap(pos);
    var victimSq = m.ep ? idx(fileOf(m.to), rankOf(m.from)) : m.to;
    var victim = pos.b[victimSq];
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
      victimGuarded: victim ? mb[enemy][victimSq].length > 0 : false,
      attackedBy: atk, defendedBy: def,
      moverAttacked: atk.length > 0, moverGuarded: def.length > 0,
      moverSafe: atk.length === 0,
      newlyAttacked: newly, hanging: hanging,
      givesCheck: inCheck(after, enemy),
      pos: after, map: ma
    };
  }

  /* ---------- Статус стороны очереди ---------- */
  function status(pos) {
    var check = inCheck(pos, pos.turn);
    var has = hasAnyMove(pos, pos.turn);
    return { check: check, mate: check && !has, stalemate: !check && !has };
  }

  /* ---------- FEN ---------- */
  function toFen(pos) {
    var rows = [];
    for (var r = 0; r < N; r++) {
      var row = "", empty = 0;
      for (var f = 0; f < N; f++) {
        var p = pos.b[idx(f, r)];
        if (!p) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        row += p.s === U_ ? p.t : p.t.toLowerCase();
      }
      if (empty) row += empty;
      rows.push(row);
    }
    var ep = pos.ep == null ? "-" : sqName(pos.ep);
    return rows.join("/") + " " + (pos.turn === U_ ? "w" : "b") + " " +
      (pos.rights || "-") + " " + ep + " " + (pos.half || 0) + " " + (pos.full || 1);
  }

  /* Принимает 1–6 полей: доска обязательна, остальное с дефолтами
     (turn u, rights "-", ep "-", half 0, full 1) — банк хранит
     только доску. Очередь понимает и w/b, и u/o. Валидация
     структурная; смысловую легальность проверяет gen.legalPos. */
  function fromFen(str) {
    var parts = String(str).trim().split(/\s+/);
    var rows = parts[0].split("/");
    if (rows.length !== N) return null;
    var pos = emptyPos(parts[1] === "b" || parts[1] === O_ ? O_ : U_);
    for (var r = 0; r < N; r++) {
      var f = 0;
      for (var k = 0; k < rows[r].length; k++) {
        var c = rows[r][k];
        if (c >= "1" && c <= "8") { f += +c; continue; }
        var up = c.toUpperCase();
        if (CFG.PIECES.indexOf(up) < 0 || f >= N) return null;
        var sd = c === up ? U_ : O_;
        pos.b[idx(f, r)] = { t: up, s: sd };
        if (up === "K") pos.k[sd] = idx(f, r);
        f++;
      }
      if (f !== N) return null;
    }
    if (parts[2] && parts[2] !== "-") {
      if (!/^[KQkq]+$/.test(parts[2])) return null;
      pos.rights = parts[2];
    }
    if (parts[3] && parts[3] !== "-") {
      if (parts[3].length !== 2) return null;
      var ef = "abcdefgh".indexOf(parts[3][0]);
      var er = N - (+parts[3][1]);
      if (!inB(ef, er)) return null;
      if (er !== EP_RANK[U_] && er !== EP_RANK[O_]) return null;
      pos.ep = idx(ef, er);
    }
    if (parts[4] != null) {
      var h = +parts[4];
      if (!isFinite(h) || h < 0) return null;
      pos.half = h;
    }
    if (parts[5] != null) {
      var fu = +parts[5];
      if (!isFinite(fu) || fu < 1) return null;
      pos.full = fu;
    }
    return pos;
  }

  /* Разбор позиции: только FEN (gen.js и банк на FEN с блока F).
     Переходная legacy-ветка «64 клетки + сторона» удалена в 0.5.0
     (чистка E); fromStr оставлен как имя-обёртка над fromFen. */
  function fromStr(str) {
    return fromFen(str);
  }

  U.chess = {
    SIZE: N, idx: idx, fileOf: fileOf, rankOf: rankOf, inB: inB,
    sqName: sqName, opponent: opponent,
    emptyPos: emptyPos, clonePos: clonePos, kingSq: kingSq, count: count,
    pieceAttacks: pieceAttacks, attackMap: attackMap,
    isAttacked: isAttacked, inCheck: inCheck,
    pseudoMoves: pseudoMoves, legalFrom: legalFrom, legalMoves: legalMoves,
    hasAnyMove: hasAnyMove, applyMove: applyMove, evaluateMove: evaluateMove,
    status: status, toFen: toFen, fromFen: fromFen,
    toStr: toFen, fromStr: fromStr
  };
})();
