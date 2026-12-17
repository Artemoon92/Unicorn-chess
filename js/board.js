/* ============================================================
   board.js — доска 8×8, спрайты, ввод (§4, §11). Седьмой <script>.
   Чистый вид+ввод: легальность/оценку дают chess/gen, доска рисует
   и сообщает намерения через onCell. Спрайты — утончённые
   классические силуэты стаунтона; конь — профиль с потоком гривы,
   мордой с ноздрёй и ртом, хохолком и вогнутым пьедесталом.
   Блок B: метки последнего хода на двух клетках, плавный ход и
   взятие временной копией (180 и 220 мс), чистая отмена анимации
   при рестарте; вся геометрия берётся по фактическим клеткам,
   поэтому будущий переворот доски ничего не сломает.
============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util;
var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
var S = util.svg, E = util.el;
/* Тайминги блока B: тихий ход и взятие временной копией.
   Игра согласуется через колбэки и миллисекунды не знает. */
var MOVE_MS = 180, CAPTURE_MS = 220, CAP_SETTLE = 120;
/* ---------- Утончённый силуэт: общие приёмы ----------
   Обводка 3 держит форму на любом фоне, гравировка 2.2 даёт
   детали. Корпуса с талией, база из плиты и раструба. */
function buildSymbol(side, t) {
  var own = side === U_;
  var fill = own ? "#ffffff" : "#1a1a1a";
  var outline = own ? "#1a1a1a" : "#000000";
  var det = own ? "#1a1a1a" : "#ffffff";
  var g = S("symbol", { id: side + "-" + CFG.PIECE_NAMES[t], viewBox: "0 0 100 100" });
  function P(d, f, sw) {
    g.appendChild(S("path", {
      d: d, fill: f || fill, stroke: outline, "stroke-width": sw || 3,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));
  }
  function L(d, sw, color) {
    g.appendChild(S("path", {
      d: d, fill: "none", stroke: color || det, "stroke-width": sw || 2.2,
      "stroke-linecap": "round"
    }));
  }
  function C_(cx, cy, r) {
    g.appendChild(S("circle", { cx: cx, cy: cy, r: r, fill: fill, stroke: outline, "stroke-width": 3 }));
  }
  function BASE() {
    P("M34,74 L66,74 L68,79 L32,79 Z");
    P("M31,79 L69,79 Q72,83 70,86 L30,86 Q28,83 31,79 Z");
  }
  if (t === "P") {
    C_(50, 30, 8.5);
    P("M44,38 L56,38 L58,42 L42,42 Z");
    P("M45,42 C45,50 41,58 38,74 L62,74 C59,58 55,50 55,42 Z");
    BASE();
  } else if (t === "R") {
    P("M34,22 L40,22 L40,29 L46,29 L46,22 L54,22 L54,29 L60,29 L60,22 L66,22 L66,38 L34,38 Z");
    P("M38,38 C38,50 37,60 35,74 L65,74 C63,60 62,50 62,38 Z");
    P("M36,40 L64,40 L64,45 L36,45 Z");
    L("M39,56 L61,56");
    BASE();
  } else if (t === "N") {
    /* Голова и шея одним силуэтом: морда влево, грива потоком. */
    P("M36,66 C34,58 35,52 39,47 C35,46 31,45 29,42 C25,41 22,38 22,34 C22,29 25,26 29,24 C33,20 37,16 41,12 L44,7 L47,13 C56,9 66,14 71,22 C76,30 77,42 75,52 C74,58 73,62 72,66 Q53,70 36,66 Z");
    /* Насечки гривы по внутреннему краю дуги */
    L("M52,10 L49,16");
    L("M60,13 L56,19");
    L("M67,18 L62,24");
    L("M72,26 L67,31");
    L("M75,36 L70,40");
    /* Глаз: бровь-дуга с крючком */
    L("M39,24 Q43,20 47,23");
    L("M42,25 Q43,27 45,27");
    /* Ноздря и рот */
    L("M26,33 L29,30");
    L("M26,39 Q30,41 34,38");
    /* Скула: дуга от щеки к горлу */
    L("M52,27 Q55,37 46,42");
    /* Пьедестал: валик, талия с раструбом, кольцо */
    P("M35,64 Q53,68 71,64 L70,68 Q53,72 36,68 Z");
    P("M40,68 C40,72 33,74 33,78 C33,81 37,82 42,82 L64,82 C69,82 73,81 73,78 C73,74 66,72 66,68 Z");
    P("M31,82 L75,82 Q78,83 77,85 Q76,86 73,86 L33,86 Q30,86 29,85 Q28,83 31,82 Z");
  } else if (t === "B") {
    C_(50, 12, 3.2);
    P("M50,16 C57,24 60,31 60,38 C60,46 55,50 50,50 C45,50 40,46 40,38 C40,31 43,24 50,16 Z");
    L("M47,27 L54,34");
    P("M41,50 L59,50 L61,55 L39,55 Z");
    P("M43,55 C43,62 40,68 38,74 L62,74 C60,68 57,62 57,55 Z");
    BASE();
  } else if (t === "Q") {
    [[32, 26], [41, 20], [50, 16], [59, 20], [68, 26]].forEach(function (b) { C_(b[0], b[1], 2.6); });
    P("M32,29 L37,42 L41,23 L46,41 L50,19 L54,41 L59,23 L63,42 L68,29 L66,45 L34,45 Z");
    P("M35,45 C35,56 32,64 30,74 L70,74 C68,64 65,56 65,45 Z");
    L("M36,52 L64,52");
    L("M34,60 L66,60");
    BASE();
  } else {
    P("M47,6 L53,6 L53,12 L59,12 L59,18 L53,18 L53,26 L47,26 L47,18 L41,18 L41,12 L47,12 Z");
    P("M36,40 C36,31 42,26 50,26 C58,26 64,31 64,40 C64,44 60,46 50,46 C40,46 36,44 36,40 Z");
    P("M34,46 C34,57 31,65 29,74 L71,74 C69,65 66,57 66,46 Z");
    L("M35,54 L65,54");
    BASE();
  }
  return g;
}
function spriteDefs() {
  var root = S("svg", { width: 0, height: 0, style: "position:absolute", "aria-hidden": "true" });
  var defs = S("defs");
  root.appendChild(defs);
  [U_, O_].forEach(function (side) {
    CFG.PIECES.forEach(function (t) { defs.appendChild(buildSymbol(side, t)); });
  });
  return root;
}
function figSvg(side, t, cls) {
  var s = S("svg", { class: "brd-fig " + (cls ? " " + cls : ""), viewBox: "0 0 100 100" });
  s.appendChild(S("use", { href: "#" + side + "-" + CFG.PIECE_NAMES[t] }));
  return s;
}
/* ---------- Монтирование доски ---------- */
function mount(container, opts) {
  var onCell = (opts && opts.onCell) || function () {};
  container.textContent = "";
  container.appendChild(spriteDefs());
  var wrap = E("div", { class: "brd" });
  var grid = E("div", { class: "brd-grid" });
  var cells = [];
  for (var i = 0; i < N * N; i++) {
    var f = C.fileOf(i), r = C.rankOf(i);
    var cell = E("div", {
      class: "brd-cell " + (((f + r) % 2 === 0) ? "light" : "dark"),
      dataset: { i: i, f: "abcdefgh"[f], r: String(N - r) }
    });
    cells.push(cell);
    grid.appendChild(cell);
  }
  var lines = S("svg", { class: "brd-lines", viewBox: "0 0 512 512" });
  var ld = S("defs");
  [["brd-ar", "#FF5A5F"], ["brd-ag", "#3DC96F"]].forEach(function (m) {
    var mk = S("marker", {
      id: m[0], viewBox: "0 0 10 10", refX: 9, refY: 5,
      markerWidth: 14, markerHeight: 14, markerUnits: "userSpaceOnUse", orient: "auto"
    });
    mk.appendChild(S("path", { d: "M0,0 L10,5 L0,10 Z", fill: m[1] }));
    ld.appendChild(mk);
  });
  lines.appendChild(ld);
  wrap.appendChild(grid);
  wrap.appendChild(lines);
  container.appendChild(wrap);
  var pos = null, moves = [], ghostM = null, interactive = true, drag = null, anim = null;
  /* Центр клетки в системе линий (0..512): по фактическим размерам
     клеток, а не по буквам и цифрам — переворот доски не сломает. */
  function center(i) {
    var el = cells[i];
    var gw = grid.offsetWidth || 512, gh = grid.offsetHeight || 512;
    return [(el.offsetLeft + el.offsetWidth / 2) / gw * 512,
            (el.offsetTop + el.offsetHeight / 2) / gh * 512];
  }
  /* Центр клетки в пикселях обёртки: для временной копии. */
  function centerPx(i) {
    var el = cells[i];
    return [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2];
  }
  function cellAt(x, y) {
    var rect = grid.getBoundingClientRect();
    var f = Math.floor((x - rect.left) / rect.width * N);
    var r = Math.floor((y - rect.top) / rect.height * N);
    return C.inB(f, r) ? C.idx(f, r) : -1;
  }
  function clearDots() {
    cells.forEach(function (c) { c.classList.remove("dot", "cap"); });
  }
  function clearGhost() {
    if (!ghostM) return;
    cells[ghostM.from].classList.remove("ghosted");
    var g = cells[ghostM.to].querySelector(".brd-fig.ghost");
    if (g && g.parentNode) g.parentNode.removeChild(g);
    cells[ghostM.to].classList.remove("ghostring");
    ghostM = null;
  }
  /* Отмена анимации: копий и таймеров не остаётся. Вызывается
     сама при любой перерисовке и при уничтожении доски. */
  function cancelAnim() {
    if (!anim) return;
    clearTimeout(anim.t1); clearTimeout(anim.t2);
    if (anim.el && anim.el.parentNode) anim.el.parentNode.removeChild(anim.el);
    if (anim.srcEl) anim.srcEl.style.visibility = "";
    anim = null;
  }
  function down(e) {
    if (!interactive || !pos) return;
    var cell = e.target.closest ? e.target.closest(".brd-cell") : null;
    if (!cell) return;
    var i = +cell.dataset.i, p = pos.b[i];
    drag = { from: i, x: e.clientX, y: e.clientY, moved: false, el: null, own: !!(p && p.s === pos.turn) };
    /* Нажал свою фигуру — сразу выбор и кружки ходов.
       Без этого перетаскивание не работало: фигура тащилась,
       но игра не знала, откуда она идёт. */
    if (drag.own) onCell(i);
    if (grid.setPointerCapture) { try { grid.setPointerCapture(e.pointerId); } catch (err) {} }
  }
  function move(e) {
    if (!drag || !drag.own) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
      drag.moved = true;
      var p = pos.b[drag.from];
      drag.el = figSvg(p.s, p.t, "dragfig");
      wrap.appendChild(drag.el);
      cells[drag.from].classList.add("ghosted");
    }
    if (drag.moved && drag.el) {
      var rect = wrap.getBoundingClientRect();
      drag.el.style.left = (e.clientX - rect.left) + "px";
      drag.el.style.top = (e.clientY - rect.top) + "px";
    }
  }
  function up(e) {
    if (!drag) return;
    var d = drag;
    drag = null;
    if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
    cells[d.from].classList.remove("ghosted");
    var to = d.moved ? cellAt(e.clientX, e.clientY) : d.from;
    if (to >= 0) onCell(to);
  }
  grid.addEventListener("pointerdown", down);
  grid.addEventListener("pointermove", move);
  grid.addEventListener("pointerup", up);
  grid.addEventListener("pointercancel", up);
  var api = {
    render: function (p) {
      pos = p;
      cancelAnim();
      clearGhost(); clearDots();
      cells.forEach(function (c, i) {
        var old = c.querySelector(".brd-fig");
        if (old && old.parentNode) old.parentNode.removeChild(old);
        c.classList.remove("sel", "target", "hint", "kit-atk", "kit-def");
        var pc = p.b[i];
        if (pc) c.appendChild(figSvg(pc.s, pc.t));
      });
    },
    setMoves: function (ms) {
      clearDots();
      moves = ms || [];
      moves.forEach(function (m) {
        cells[m.to].classList.add("dot");
        if (m.capture) cells[m.to].classList.add("cap");
      });
    },
    select: function (i) {
      cells.forEach(function (c) { c.classList.remove("sel"); });
      if (i >= 0) cells[i].classList.add("sel");
    },
    /* Последний ход: оливковые метки на клетках откуда и куда.
       Живут между перерисовками; игра гасит их через last(null)
       при рестарте и новой задаче. */
    last: function (m) {
      cells.forEach(function (c) { c.classList.remove("last-move"); });
      if (!m) return;
      cells[m.from].classList.add("last-move");
      cells[m.to].classList.add("last-move");
    },
    /* Плавный ход: временная копия едет с клетки на клетку, исходная
       фигура на это время спрятана. При взятии в момент удара жертва
       усаживается и растворяется, игра получает удар (impact) для
       крошек и звука, затем готово (done). cbs = {impact, done}. */
    animate: function (m, piece, captured, cbs) {
      cancelAnim();
      var fromCell = cells[m.from], toCell = cells[m.to];
      var srcEl = fromCell.querySelector(".brd-fig");
      var el = figSvg(piece.s, piece.t, "moving");
      var w = fromCell.offsetWidth * 0.875;
      el.style.width = w + "px";
      el.style.height = w + "px";
      var a = centerPx(m.from), b = centerPx(m.to);
      el.style.left = a[0] + "px";
      el.style.top = a[1] + "px";
      el.style.transform = "translate(-50%,-50%)";
      wrap.appendChild(el);
      if (srcEl) srcEl.style.visibility = "hidden";
      void el.offsetWidth; /* закрепить старт, чтобы переход пошёл отсюда */
      var ms = captured ? CAPTURE_MS : MOVE_MS;
      el.style.transitionDuration = ms + "ms";
      el.style.transform = "translate(-50%,-50%) translate(" + (b[0] - a[0]) + "px," + (b[1] - a[1]) + "px)";
      anim = { el: el, srcEl: srcEl, t1: 0, t2: 0 };
      function finish() {
        anim = null;
        if (el.parentNode) el.parentNode.removeChild(el);
        if (srcEl) srcEl.style.visibility = "";
        if (cbs && cbs.done) cbs.done();
      }
      anim.t1 = setTimeout(function () {
        if (captured) {
          var victim = toCell.querySelector(".brd-fig:not(.moving)");
          if (victim) victim.classList.add("captured");
          if (cbs && cbs.impact) cbs.impact();
          anim.t2 = setTimeout(finish, CAP_SETTLE);
        } else {
          finish();
        }
      }, ms);
    },
    ghost: function (m) {
      clearGhost();
      ghostM = m;
      cells[m.from].classList.add("ghosted");
      var p = pos.b[m.from];
      var g = figSvg(p.s, p.t, "ghost");
      g.style.position = "absolute";
      g.style.left = "50%";
      g.style.top = "50%";
      g.style.transform = "translate(-50%,-50%)";
      cells[m.to].appendChild(g);
      cells[m.to].classList.add("ghostring");
    },
    clearGhost: clearGhost,
    lines: function (to, atk, def) {
      while (lines.childNodes.length > 1) lines.removeChild(lines.lastChild);
      var tc = center(to);
      function draw(srcs, color, marker) {
        (srcs || []).forEach(function (s) {
          var sc = center(s);
          var dx = tc[0] - sc[0], dy = tc[1] - sc[1], len = Math.hypot(dx, dy) || 1;
          var ex = tc[0] - dx / len * 26, ey = tc[1] - dy / len * 26;
          lines.appendChild(S("line", {
            x1: sc[0], y1: sc[1], x2: ex, y2: ey,
            stroke: color, "stroke-width": 5, "stroke-linecap": "round",
            "marker-end": "url(#" + marker + ")"
          }));
        });
      }
      draw(atk, "#FF5A5F", "brd-ar");
      draw(def, "#3DC96F", "brd-ag");
    },
    clearLines: function () {
      while (lines.childNodes.length > 1) lines.removeChild(lines.lastChild);
    },
    /* Карта Подсказки Котика: красное кольцо — клетку бьют огры,
       зелёное — защищают свои. Классы живут на клетках, поэтому
       видны и под фигурами; снимаются в render() при любом
       применении позиции. Пустой аргумент очищает карту. */
    threats: function (m) {
      cells.forEach(function (c, i) {
        c.classList.remove("kit-atk", "kit-def");
        if (!m) return;
        if (m[O_][i] && m[O_][i].length) c.classList.add("kit-atk");
        if (m[U_][i] && m[U_][i].length) c.classList.add("kit-def");
      });
    },
    mark: function (o) {
      cells.forEach(function (c) { c.classList.remove("target", "hint"); });
      if (o && o.target >= 0) cells[o.target].classList.add("target");
      if (o && o.hint >= 0) cells[o.hint].classList.add("hint");
    },
    setInteractive: function (b) { interactive = !!b; },
    destroy: function () {
      cancelAnim();
      grid.removeEventListener("pointerdown", down);
      grid.removeEventListener("pointermove", move);
      grid.removeEventListener("pointerup", up);
      grid.removeEventListener("pointercancel", up);
      container.textContent = "";
    }
  };
  return api;
}
U.board = { mount: mount };
})();
