/* ============================================================
   engine.js — мост к vendored js-chess-engine v1.0.3 (UMD).
   Подключается после chess.js и vendor/js-chess-engine.js,
   до gen.js. Движок — ассистент/оракул: розыгрыш партий,
   тихий ответ огра, дифф-тесты. НЕ авторитет легальности:
   каждый ход движка сверяется с нашим chess.legalMoves;
   при расхождении или ошибке — null, генератор откатывается
   на свою эвристику. Без DOM, таймеров и звука; синхронно.
   API v1 сверен с реальным dist-файлом: конструктор Game(FEN),
   moves() → карта ходов, aiMove(level) → {FROM:TO}, уровни 0–4,
   exportFEN/exportJson (setFen/getFen/status в v1 НЕТ).
   Math.random движка подменяется сидовым rng ТОЛЬКО на время
   вызова (try/finally) — иначе ломается «Ещё раз».
   Рабочий бюджет генерации — уровни 1–2.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var C = U.chess, util = U.util;
var LIB_NAME = "js-chess-engine";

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

/* ---------- Партия движка из нашей позиции ----------
   Конструктор v1 принимает FEN. Контроль: доска и очередь в
   exportFEN обязаны совпасть с нашими — иначе оракулу нельзя
   доверять, возвращаем null. */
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

/* ---------- Сидовая подмена Math.random на время вызова ---------- */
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

/* Ответ aiMove: объект вида {E2: 'E4'} → наши индексы. */
function parseReply(rep) {
  if (!rep || typeof rep !== "object") return null;
  var keys = Object.keys(rep);
  if (keys.length !== 1) return null;
  var from = fromSq(keys[0]);
  var to = fromSq(rep[keys[0]]);
  if (from < 0 || to < 0) return null;
  return { from: from, to: to };
}

/* Сверка с НАШИМИ правилами: движок не авторитет легальности. */
function ourMove(pos, ft) {
  if (!ft) return null;
  var ms = C.legalMoves(pos, pos.turn);
  for (var i = 0; i < ms.length; i++) {
    if (ms[i].from === ft.from && ms[i].to === ft.to) return ms[i];
  }
  return null;
}

/* ---------- Лучший ход движка (наш объект хода с флагами) ----------
   На мате/пате движок бросает ошибку — ловим и возвращаем null. */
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

/* ---------- Лучший ТИХИЙ ход движка ----------
   Библиотека отдаёт только один лучший ход. Если он тихий —
   берём его; если взятие — null: тихий ответ огра подбирает
   gen своим перебором (как в 0.2.1), позиция не искажается. */
function quietMove(pos, level, rng) {
  var m = bestMove(pos, level, rng);
  return m && !m.capture ? m : null;
}

/* ---------- Легальные ходы движка (для дифф-тестов) ----------
   moves() без аргумента в v1 → карта {FROM: [TO, ...]}. */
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

/* ---------- Статус глазами движка (для дифф-тестов) ----------
   v1: exportJson даёт check/checkMate/isFinished; отдельного
   поля пата нет — пат = игра окончена, но не мат. */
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

U.engine = {
  available: available, info: info,
  bestMove: bestMove, quietMove: quietMove,
  moves: moves, status: status
};
})();
