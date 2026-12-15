/* ============================================================
gen.js — генерация задач и ходы огра (§6). Шестой <script>.
Мотивы случайные: координаты жертв, приманок, атакующих и
скелетов выбираются из пулов, наполнитель добирает плотность
до рампы ВСЕГДА и не создаёт случайных зевков и лишних даровых
взятий. Каждая задача: легальна, с реальной угрозой и решением.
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
/* ---------- Наполнение: средняя зона, без случайных зевков ----------
   Вызывается всегда, не только при повторах.
   Базовые запреты: шахи, огр бьёт свою, своя под боем.
   Правила режима (rules):
   hunt   — не ставить фигуры, бьющие жертву, и не создавать
            новые даровые взятия (огр под боем без защиты);
   shield — свои не должны случайно защитить висящую фигуру. */
function addFiller(rng, pos, target, keep, rules) {
rules = rules || {};
var types = ["P", "P", "N", "B", "R"];
var guard = 0;
while (C.count(pos) < target + 2 && guard++ < 160) {
var f = rng.int(N), r = 2 + rng.int(4);
var i = C.idx(f, r);
if (pos.b[i] || keep.indexOf(i) >= 0) continue;
var t = rng.pick(types);
var s = rng.chance(0.5) ? U_ : O_;
pos.b[i] = { t: t, s: s };
var bad = C.inCheck(pos, U_) || C.inCheck(pos, O_);
if (!bad && s === O_) {
var atk = C.pieceAttacks(pos, i), k;
for (k = 0; k < atk.length; k++) {
var q = pos.b[atk[k]];
if (q && q.s === U_) { bad = true; break; }
}
// новый огр под боем без защиты = лишнее даровое взятие
if (!bad && rules.mode === "hunt" &&
C.isAttacked(pos, i, U_) && !C.isAttacked(pos, i, O_)) bad = true;
} else if (!bad && s === U_ && C.isAttacked(pos, i, O_)) {
pos.b[i] = null; continue;
}
// фигура не должна менять судьбу клетки-мотива
if (!bad && rules.victim != null && C.pieceAttacks(pos, i).indexOf(rules.victim) >= 0) bad = true;
if (!bad && rules.hang && s === U_) {
var pa = C.pieceAttacks(pos, i), h;
for (h = 0; h < rules.hang.length; h++) {
if (pa.indexOf(rules.hang[h]) >= 0) { bad = true; break; }
}
}
if (bad) { pos.b[i] = null; continue; }
}
return pos;
}
/* ---------- Мотивы: случайные отношения фигур ---------- */
/* Развитие: дебютный скелет + слон-ловушка против двойного хода пешки. */
function buildDevelop(rng, ramp) {
var pos = C.emptyPos(U_), keep = [];
function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
var ukf = rng.pick([3, 4]);
var okf = rng.pick([3, 4]);
put(pos, ukf, 7, "K", U_); K(ukf, 7);
put(pos, okf, 0, "K", O_); K(okf, 0);
// Пешка урока и слон огров, бьющий её двойной ход
var pf = rng.pick([2, 3, 4, 5]);
var bf = rng.chance(0.5) && C.inB(pf + 3, 1) ? pf + 3 : pf - 3;
if (!C.inB(bf, 1)) bf = pf + 3;
put(pos, pf, 6, "P", U_); K(pf, 6);
put(pos, bf, 1, "B", O_); K(bf, 1);
var sign = pf > bf ? 1 : -1;
for (var rf = bf + sign, rr = 2; C.inB(rf, rr); rf += sign, rr++) K(rf, rr);
// Конь урока и тихая клетка развития
var nf = rng.pick([1, 2, 5, 6]);
var gf = nf + (nf < 4 ? 1 : -1);
put(pos, nf, 7, "N", U_); K(nf, 7);
K(gf, 5);
// Пешечная стенка: 2–4 пешки на исходном ряду
var wall = rng.int(3) + 2, placed = 0;
var files = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
for (var wi = 0; wi < files.length && placed < wall; wi++) {
var wf = files[wi];
if (wf === pf || keep.indexOf(C.idx(wf, 6)) >= 0) continue;
put(pos, wf, 6, "P", U_); K(wf, 6); placed++;
}
// При guard тихая клетка должна защищаться пешкой
if (ramp.guard) {
var dc = rng.shuffle([gf - 1, gf + 1]);
for (var di = 0; di < dc.length; di++) {
var df = dc[di];
if (C.inB(df, 6) && !pos.b[C.idx(df, 6)] && keep.indexOf(C.idx(df, 6)) < 0) {
put(pos, df, 6, "P", U_); K(df, 6); break;
}
}
}
// Вторая своя фигура для вариантов
if (rng.chance(0.6)) {
var c2 = [1, 2, 5, 6].filter(function (f) {
return f !== nf && keep.indexOf(C.idx(f, 7)) < 0;
});
if (c2.length) { var nf2 = rng.pick(c2); put(pos, nf2, 7, rng.chance(0.5) ? "B" : "N", U_); K(nf2, 7); }
}
// Огр давит на центр конём (не достаёт до своих рядов 6–7)
if (rng.chance(0.7)) {
var pkf = rng.int(6) + 1, pkr = 2 + rng.int(2);
if (!pos.b[C.idx(pkf, pkr)]) { put(pos, pkf, pkr, "N", O_); K(pkf, pkr); }
}
if (ramp.sneaky) {
var sf = rng.pick([1, 2, 5, 6]);
if (!pos.b[C.idx(sf, 2)]) { put(pos, sf, 2, "N", O_); K(sf, 2); }
}
return { pos: pos, keep: keep, rules: {} };
}
/* Охота: ферзь, даровая жертва на вертикали, защищённая приманка на диагонали. */
function buildHunt(rng, ramp) {
var pos = C.emptyPos(U_), keep = [];
function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
var ukf = rng.pick([3, 4]);
var okf = rng.pick([5, 6]);
put(pos, ukf, 7, "K", U_); K(ukf, 7);
put(pos, okf, 0, "K", O_); K(okf, 0);
var qf = rng.pick([2, 3, 4, 5]);
while (qf === ukf) qf = rng.pick([2, 3, 4, 5]);
put(pos, qf, 7, "Q", U_); K(qf, 7);
// Даровая жертва на вертикали ферзя
var vr = rng.chance(0.5) ? 3 : 4;
var victim = C.idx(qf, vr);
put(pos, qf, vr, rng.pick(["P", "N", "B"]), O_); K(qf, vr);
for (var vy = vr + 1; vy <= 6; vy++) K(qf, vy);
// Защищённая приманка на диагонали ферзя
var options = [], ks = rng.shuffle([2, 3, 4]);
for (var ki = 0; ki < ks.length; ki++) {
var k = ks[ki];
[1, -1].forEach(function (sd) {
if (C.inB(qf + sd * k, 7 - k)) options.push([qf + sd * k, 7 - k, sd]);
});
}
if (!options.length) return { pos: pos, keep: keep, rules: { mode: "hunt", victim: victim } };
var d = rng.pick(options);
put(pos, d[0], d[1], rng.chance(0.5) ? "N" : "B", O_); K(d[0], d[1]);
// Клетки диагонали между ферзём и приманкой держим пустыми.
// ВНИМАНИЕ: условие цикла простое и ограничено сверху числом k,
// здесь уже был бесконечный цикл из-за приоритета операций.
for (var pi = 1; pi < 7 - d[1]; pi++) {
K(qf + d[2] * pi, 7 - pi);
}
// Защитник приманки — пешка огров
var dps = rng.shuffle([d[0] - 1, d[0] + 1]), defended = false;
for (var dsi = 0; dsi < dps.length; dsi++) {
var dpf = dps[dsi], dpr = d[1] - 1;
if (C.inB(dpf, dpr) && !pos.b[C.idx(dpf, dpr)]) {
put(pos, dpf, dpr, "P", O_); K(dpf, dpr); defended = true; break;
}
}
if (!defended) return { pos: pos, keep: keep, rules: { mode: "hunt", victim: victim } };
// Вторая пара: ладья с края и ещё одна защищённая приманка
if (ramp.traps > 1) {
var cf = rng.pick([0, 7]);
put(pos, cf, 7, "R", U_); K(cf, 7);
put(pos, cf, 3, "N", O_); K(cf, 3);
for (var cy = 4; cy <= 6; cy++) K(cf, cy);
var cpf = cf === 0 ? 1 : 6;
put(pos, cpf, 2, "P", O_); K(cpf, 2);
}
if (ramp.sneaky) {
var snf = rng.pick([1, 2, 3, 4, 5, 6]);
if (!pos.b[C.idx(snf, 2)]) { put(pos, snf, 2, "N", O_); K(snf, 2); }
}
return { pos: pos, keep: keep, rules: { mode: "hunt", victim: victim } };
}
/* Щит: свой конь в центре под боем ладьи/ферзя, ложное спасение под пешкой. */
function buildShield(rng, ramp) {
var pos = C.emptyPos(U_), keep = [];
function K(f, r) { if (C.inB(f, r)) keep.push(C.idx(f, r)); }
var ukf = rng.pick([5, 6]);
var okf = rng.pick([5, 6]);
put(pos, ukf, 7, "K", U_); K(ukf, 7);
put(pos, okf, 0, "K", O_); K(okf, 0);
// Висящая фигура
var hf = rng.pick([2, 3, 4, 5]);
var hr = rng.chance(0.5) ? 3 : 4;
var hang = C.idx(hf, hr);
put(pos, hf, hr, "N", U_); K(hf, hr);
// Атакующий по вертикали
var ar = okf === hf ? 1 : 0;
put(pos, hf, ar, rng.pick(["R", "Q"]), O_); K(hf, ar);
for (var ry = ar + 1; ry < hr; ry++) K(hf, ry);
// Пешка огров, создающая клетку ложного спасения
var tps = hr === 4
? [[hf, 1], [hf + 1, 2], [hf - 1, 2]]
: [[hf + 1, 1], [hf - 1, 1]];
tps = rng.shuffle(tps);
for (var ti = 0; ti < tps.length; ti++) {
var tf = tps[ti][0], tr = tps[ti][1];
if (C.inB(tf, tr) && !pos.b[C.idx(tf, tr)]) {
put(pos, tf, tr, "P", O_); K(tf, tr); break;
}
}
// Дополнительная приманка-пешка
if (ramp.traps > 1) {
var xf = rng.int(6) + 1;
if (xf !== hf && !pos.b[C.idx(xf, 1)]) { put(pos, xf, 1, "P", O_); K(xf, 1); }
}
if (ramp.sneaky) {
var snf = rng.pick([1, 2, 3, 4, 5, 6]);
if (!pos.b[C.idx(snf, 2)]) { put(pos, snf, 2, "N", O_); K(snf, 2); }
}
return { pos: pos, keep: keep, rules: { mode: "shield", hang: [hang] } };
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
addFiller(rng, built.pos, ramp.pieces, built.keep, built.rules);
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