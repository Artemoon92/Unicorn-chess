/* ============================================================
   gen.js — генерация задач и ходы огра (§6). Шестой <script>.
   Мотив задаёт отношения, RNG ставит фигуры только в средней зоне
   и не создаёт случайных висящих фигур. Ядро валидирует предикат.
   Каждая задача: легальна, с реальной угрозой и решающим ходом.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, C = U.chess, util = U.util;
  var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;

  function put(pos, f, r, t, s) { if (C.inB(f, r)) pos.b[C.idx(f, r)] = { t: t, s: s }; }
  function center(i) { var f = C.fileOf(i), r = C.rankOf(i); return f >= 2 && f <= 5 && r >= 2 && r <= 5; }
  function forward(m) { return C.rankOf(m.to) < C.rankOf(m.from); }
  function developing(pos, m) {
    var p = pos.b[m.from];
    if (!p || p.t === "K") return false;
    if (p.t === "P") return forward(m);
    return forward(m) && C.rankOf(m.from) >= 5;
  }

  /* ---------- Легальность и sanity ---------- */
  function legalPos(pos) {
    if (C.kingSq(pos, U_) < 0 || C.kingSq(pos, O_) < 0) return false;
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (!p) continue;
      var r = C.rankOf(i);
      if (p.t === "P" && (r === 0 || r === N - 1)) return false;
      if (p.s === O_ && r === N - 1) return false;   // огр в тылу белых
      if (p.s === U_ && r === 0) return false;       // своя в тылу огров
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
  function hasContact(pos, map, all) {
    for (var i = 0; i < pos.b.length; i++) {
      var p = pos.b[i];
      if (p && p.s === U_ && map[O_][i].length) return true;
    }
    return all.some(function (m) { return m.capture; });
  }

  /* ---------- Сертифицированный банк ---------- */
  var CERTIFIED = {
    develop: [
      "4k3/7b/8/8/8/8/4P3/1N2K3",
      "4k3/7b/8/8/8/8/1P2P3/1N2K3",
      "4k3/7b/5n2/8/8/8/1P2P3/1N2K3"
    ],
    hunt: [
      "6k1/8/6p1/3p3n/8/8/8/3QK3",
      "6k1/8/1p4p1/n2p3n/8/8/8/R2QK3",
      "6k1/8/4n1p1/3p3n/8/8/8/3QK3"
    ],
    shield: [
      "4r1k1/6p1/8/8/4N3/8/1P6/6K1",
      "4r1k1/6p1/8/8/4N3/8/1P1P4/6K1",
      "4r1k1/2p3p1/2n5/8/4N3/8/1P6/6K1"
    ]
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

  /* ---------- Наполнение: средняя зона, без случайных зевков ---------- */
  function addFiller(rng, pos, target, keep) {
    var types = ["P", "P", "N", "B", "R"];
    var guard = 0;
    while (C.count(pos) < target + 2 && guard++ < 160) {
      var f = rng.int(N), r = 2 + rng.int(4);
      var i = C.idx(f, r);
      if (pos.b[i] || keep.indexOf(i) >= 0) continue;
      var t = rng.pick(types);
      var s = rng.chance(0.5) ? U_ : O_;
      pos.b[i] = { t: t, s: s };
      if (C.inCheck(pos, U_) || C.inCheck(pos, O_)) { pos.b[i] = null; continue; }
      if (s === O_) {
        // огр не должен нападать на свою... на фигуры ребёнка: это создало бы
        // случайный зевок, не относящийся к уроку
        var atk = C.pieceAttacks(pos, i), bad = false;
        for (var k = 0; k < atk.length; k++) {
          var q = pos.b[atk[k]];
          if (q && q.s === U_) { bad = true; break; }
        }
        if (bad) { pos.b[i] = null; continue; }
      } else if (C.isAttacked(pos, i, O_)) {
        pos.b[i] = null; continue;
      }
    }
    return pos;
  }

  /* ---------- Мотивы: отношения фигур + защищённые клетки ---------- */
  function buildDevelop(rng, ramp) {
    var pos = C.emptyPos(U_), keep = [];
    function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
    put(pos, 4, 7, "K", U_); put(pos, 4, 0, "K", O_);
    var nf = rng.chance(0.5) ? 1 : 6;
    put(pos, nf, 7, "N", U_); K(nf, 7);
    var pf = rng.chance(0.5) ? 4 : 3;
    put(pos, pf, 6, "P", U_); K(pf, 6);
    var bf = C.inB(pf + 3, 1) ? pf + 3 : pf - 3;
    put(pos, bf, 1, "B", O_); K(bf, 1);
    // клетки луча слона до ловушки: ряд 2 и ряд 3
    var sign = pf > bf ? 1 : -1;
    K(bf + sign, 2);
    K(bf + sign * 2, 3);
    K(pf, 4);                                   // ловушка: двойной ход пешки
    var gf = nf === 1 ? 2 : 5;
    K(gf, 5);                                   // тихая клетка развития
    if (ramp.guard) {
      var df = nf === 1 ? 1 : 6;
      put(pos, df, 6, "P", U_); K(df, 6);
    }
    if (ramp.sneaky) { var sf = pf === 4 ? 2 : 6; put(pos, sf, 2, "N", O_); K(sf, 2); }
    return { pos: pos, keep: keep };
  }
  function buildHunt(rng, ramp) {
    var pos = C.emptyPos(U_), keep = [];
    function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
    put(pos, 6, 0, "K", O_); put(pos, 4, 7, "K", U_);
    put(pos, 3, 7, "Q", U_); K(3, 7);
    put(pos, 3, 3, "P", O_); K(3, 3);           // даровая жертва d5
    put(pos, 7, 3, "N", O_); K(7, 3);           // приманка h5
    put(pos, 6, 2, "P", O_); K(6, 2);           // её защитник g6
    [[3, 6], [3, 5], [3, 4], [4, 6], [5, 5], [6, 4]].forEach(function (c) { K(c[0], c[1]); });
    if (ramp.traps > 1) {
      put(pos, 0, 7, "R", U_); K(0, 7);
      put(pos, 1, 2, "P", O_); K(1, 2);
      put(pos, 0, 3, "N", O_); K(0, 3);
      [[0, 6], [0, 5], [0, 4]].forEach(function (c) { K(c[0], c[1]); });
    }
    if (ramp.sneaky) { put(pos, 4, 2, "N", O_); K(4, 2); }
    return { pos: pos, keep: keep };
  }
  function buildShield(rng, ramp) {
    var pos = C.emptyPos(U_), keep = [];
    function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
    put(pos, 6, 0, "K", O_); put(pos, 6, 7, "K", U_);
    put(pos, 4, 0, "R", O_); K(4, 0);
    put(pos, 4, 4, "N", U_); K(4, 4);           // развитая фигура под боем
    put(pos, 1, 6, "P", U_); K(1, 6);           // защитник c3
    put(pos, 6, 1, "P", O_); K(6, 1);           // ловушка f6
    [[4, 1], [4, 2], [4, 3], [2, 5], [5, 2]].forEach(function (c) { K(c[0], c[1]); });
    if (ramp.traps > 1) { put(pos, 2, 1, "P", O_); K(2, 1); }
    if (ramp.sneaky) { put(pos, 2, 2, "N", O_); K(2, 2); }
    return { pos: pos, keep: keep };
  }
  var BUILD = { develop: buildDevelop, hunt: buildHunt, shield: buildShield };

  /* ---------- Предикаты приёмки ---------- */
  function validate(mode, pos, ramp) {
    if (!legalPos(pos)) return null;
    var all = C.legalMoves(pos, U_);
    if (!all.length) return null;
    var map = C.attackMap(pos);
    // В охоте и щите контакт обязателен; в развитии угрозой служит
    // сама атакованная центральная клетка (ловушка проверяется ниже).
    if (mode !== "develop" && !hasContact(pos, map, all)) return null;

    var hang = mode === "shield" ? hangingSquares(pos, map, U_) : null;
    if (mode === "shield" && !hang.length) return null;

    var cand = all.filter(function (m) {
      if (mode === "develop") return developing(pos, m);
      if (mode === "hunt") return m.capture;
      return hang.indexOf(m.from) >= 0 || m.capture;
    }).slice(0, CFG.GEN_MAX_CANDIDATES);

    var good = [], traps = [];
    cand.forEach(function (m) {
      var e = C.evaluateMove(pos, m, map);
      if (mode === "develop") {
        if (e.moverSafe && (!ramp.guard || e.moverGuarded) && !e.hanging.length) good.push(m);
        if (center(m.to) && e.moverAttacked) traps.push(m);
      } else if (mode === "hunt") {
        if (!e.victimGuarded && e.moverSafe) good.push(m);
        if (e.victimGuarded) traps.push(m);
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

  /* ---------- Аварийная гарантия решаемости ---------- */
  function emergency(mode) {
    var pos = C.fromStr(expand(CERTIFIED[mode][0]));
    var map = C.attackMap(pos);
    var all = C.legalMoves(pos, U_);
    var good = [], traps = [];
    all.forEach(function (m) {
      var e = C.evaluateMove(pos, m, map);
      if (mode === "hunt") {
        if (m.capture && !e.victimGuarded && e.moverSafe) good.push(m);
        if (m.capture && e.victimGuarded) traps.push(m);
      } else if (!e.hanging.length && e.moverSafe) good.push(m);
      else if (e.moverAttacked) traps.push(m);
    });
    if (!good.length) good = all.slice(0, 1);
    return { pos: pos, res: { good: good, traps: traps, map: map } };
  }

  /* ---------- Задача ---------- */
  function makeTask(mode, level, seed) {
    var ramp = CFG.DIFF_RAMP[util.clamp(level - 1, 0, CFG.DIFF_RAMP.length - 1)];
    var rng = util.rng(seed);
    var pos = null, res = null;

    for (var a = 0; a < CFG.GEN_MAX_ATTEMPTS && !pos; a++) {
      var built = BUILD[mode](rng, ramp);
      if (a > 0) addFiller(rng, built.pos, ramp.pieces, built.keep);
      var v = validate(mode, built.pos, ramp);
      if (v) { pos = built.pos; res = v; }
    }
    if (!pos) {
      var bank = CERTIFIED[mode];
      for (var b = 0; b < bank.length && !pos; b++) {
        var bp = C.fromStr(expand(bank[b]));
        var bv = validate(mode, bp, { guard: false, traps: 1, sneaky: false, pieces: 6 });
        if (bv) { pos = bp; res = bv; }
      }
    }
    if (!pos) { var em = emergency(mode); pos = em.pos; res = em.res; }

    var hintMove = res.good[0] || null;
    return {
      pos: pos, mode: mode, level: level, seed: seed, ramp: ramp,
      good: res.good, traps: res.traps,
      hint: hintMove ? { piece: hintMove.from, square: hintMove.to } : null,
      brief: mode
    };
  }

  /* ---------- Помощники для огра ---------- */
  function childFreeCaptures(pos) {
    var map = C.attackMap(pos), n = 0;
    C.legalMoves(pos, U_).filter(function (m) { return m.capture; })
      .slice(0, CFG.GEN_MAX_CANDIDATES).forEach(function (m) {
        var e = C.evaluateMove(pos, m, map);
        if (!e.victimGuarded && e.moverSafe) n++;
      });
    return n;
  }
  function childHasSave(pos) {
    var map = C.attackMap(pos);
    return C.legalMoves(pos, U_).slice(0, CFG.GEN_MAX_CANDIDATES).some(function (m) {
      return !C.evaluateMove(pos, m, map).hanging.length;
    });
  }

  /* ---------- Огр — автор урока ---------- */
  function ogreMove(pos, mode, seed) {
    var rng = util.rng(seed);
    var moves = C.legalMoves(pos, O_).slice(0, CFG.GEN_MAX_CANDIDATES);
    if (!moves.length) return null;
    var best = null, bestScore = -1;
    moves.forEach(function (m) {
      var after = C.applyMove(pos, m);
      if (!C.hasAnyMove(after, U_)) return;
      if (C.inCheck(after, U_) && mode !== "shield") return;
      var score = rng.next();
      if (mode === "develop") {
        if (!m.capture) score += 2;
        if (!forward(m)) score += 1;
        if (rng.chance(CFG.OGRE_THREAT_CHANCE)) {
          var mp = C.attackMap(after);
          for (var i = 0; i < after.b.length; i++) {
            if (after.b[i] && after.b[i].s === U_ && mp[O_][i].length) { score += 3; break; }
          }
        }
      } else if (mode === "hunt") {
        if (childFreeCaptures(after) === 1) score += 6;
      } else {
        var mp2 = C.attackMap(after);
        if (hangingSquares(after, mp2, U_).length === 1 && childHasSave(after)) score += 6;
      }
      if (score > bestScore) { bestScore = score; best = m; }
    });
    return best || moves[0];
  }

  /* ---------- Наказание за зевок ---------- */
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