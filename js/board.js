/* ============================================================
   board.js — доска 8×8, спрайты, ввод (§4, §11). Седьмой <script>.
   Чистый вид+ввод: легальность/оценку дают chess/gen, доска рисует
   и сообщает намерения через onCell. Спрайты — SVG в коде.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, C = U.chess, util = U.util;
  var N = C.SIZE, U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
  var S = util.svg, E = util.el;
  var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", GOLDD = "#EFA93B",
      ROSE = "#FF8FAB", LAV = "#A78BFA", TURQ = "#4ECDC4", LAVS = "#E9DDFB",
      OBODY = "#5A4470", OBAND = "#6B5486";

  /* ---------- Примитивы спрайтов ---------- */
  function pth(d, fill, sw) {
    return S("path", { d: d, fill: fill, stroke: INK, "stroke-width": sw || 3, "stroke-linejoin": "round" });
  }
  function lin(d, color, sw) {
    return S("path", { d: d, fill: "none", stroke: color, "stroke-width": sw, "stroke-linecap": "round" });
  }
  function rct(x, y, w, h, rx, fill) {
    return S("rect", { x: x, y: y, width: w, height: h, rx: rx, fill: fill, stroke: INK, "stroke-width": 3 });
  }
  function cir(cx, cy, r, fill, sw) {
    return S("circle", { cx: cx, cy: cy, r: r, fill: fill, stroke: sw ? INK : "none", "stroke-width": sw || 0 });
  }
  function tail(g) {
    g.appendChild(S("path", { d: "M70,78 Q84,74 82,62 Q80,56 73,59", fill: "none", stroke: LAV, "stroke-width": 5, "stroke-linecap": "round" }));
  }
  function horn(g, x, y, h, w) {
    g.appendChild(pth("M" + (x - w) + "," + y + " L" + x + "," + (y - h) + " L" + (x + w) + "," + y + " Z", GOLD, 2.5));
    g.appendChild(lin("M" + (x - w * .55) + "," + (y - h * .32) + " L" + (x + w * .55) + "," + (y - h * .42) +
      " M" + (x - w * .35) + "," + (y - h * .62) + " L" + (x + w * .35) + "," + (y - h * .7), GOLDD, 2));
  }
  function ears(g, x1, x2, y, s) {
    [x1, x2].forEach(function (x) {
      g.appendChild(pth("M" + (x - 5 * s) + "," + (y + 6 * s) + " L" + x + "," + (y - 9 * s) + " L" + (x + 5 * s) + "," + (y + 6 * s) + " Z", CREAM, 2.5));
      g.appendChild(S("path", { d: "M" + (x - 2 * s) + "," + (y + 3 * s) + " L" + x + "," + (y - 4 * s) + " L" + (x + 2 * s) + "," + (y + 3 * s) + " Z", fill: ROSE }));
    });
  }
  function face(g, x, y, own, s) {
    var dx = 7 * s, r = 3.2 * s;
    if (own) {
      g.appendChild(cir(x - dx, y, r, INK));
      g.appendChild(cir(x + dx, y, r, INK));
      g.appendChild(cir(x - dx + 1, y - 1, 1.1 * s, "#fff"));
      g.appendChild(cir(x + dx + 1, y - 1, 1.1 * s, "#fff"));
      g.appendChild(lin("M" + x + "," + (y + 6 * s) + " Q" + (x - 3 * s) + "," + (y + 10 * s) + " " + (x - 7 * s) + "," + (y + 8 * s) +
        " M" + x + "," + (y + 6 * s) + " Q" + (x + 3 * s) + "," + (y + 10 * s) + " " + (x + 7 * s) + "," + (y + 8 * s), INK, 2));
      g.appendChild(S("circle", { cx: x - 12 * s, cy: y + 6 * s, r: 3 * s, fill: ROSE, opacity: .5 }));
      g.appendChild(S("circle", { cx: x + 12 * s, cy: y + 6 * s, r: 3 * s, fill: ROSE, opacity: .5 }));
    } else {
      g.appendChild(lin("M" + (x - 12 * s) + "," + (y - 7 * s) + " L" + (x - 2 * s) + "," + (y - 3 * s) +
        " M" + (x + 12 * s) + "," + (y - 7 * s) + " L" + (x + 2 * s) + "," + (y - 3 * s), INK, 3));
      g.appendChild(cir(x - dx, y + s, r, GOLD));
      g.appendChild(cir(x + dx, y + s, r, GOLD));
      g.appendChild(cir(x - dx, y + s, 1.4 * s, INK));
      g.appendChild(cir(x + dx, y + s, 1.4 * s, INK));
      g.appendChild(lin("M" + (x - 8 * s) + "," + (y + 11 * s) + " Q" + x + "," + (y + 17 * s) + " " + (x + 8 * s) + "," + (y + 11 * s), INK, 2.5));
      g.appendChild(pth("M" + (x - 4 * s) + "," + (y + 13 * s) + " L" + x + "," + (y + 8 * s) + " L" + (x + 4 * s) + "," + (y + 13 * s) + " Z", CREAM, 1.5));
    }
  }

  /* ---------- Силуэты: каждая фигура узнаваема ---------- */
  function buildSymbol(side, t) {
    var own = side === U_;
    var body = own ? CREAM : OBODY, band = own ? LAVS : OBAND;
    var g = S("symbol", { id: side + "-" + CFG.PIECE_NAMES[t], viewBox: "0 0 100 100" });
    if (own) tail(g);

    if (t === "P") {
      g.appendChild(pth("M40,66 C40,58 38,52 42,46 L58,46 C62,52 60,58 60,66 Z", body));
      g.appendChild(rct(36, 63, 28, 7, 3.5, band));
      g.appendChild(rct(26, 78, 48, 12, 6, body));
      if (own) ears(g, 39, 61, 26, 1);
      g.appendChild(cir(50, 34, 15, body, 3));
      if (own) horn(g, 50, 20, 14, 5);
      face(g, 50, 34, own, 1);

    } else if (t === "N") {
      g.appendChild(pth("M34,82 C33,66 36,58 32,50 C28,44 26,38 30,33 C34,28 40,26 44,22 C47,18 52,15 58,16 C66,17 72,24 73,33 C74,44 70,52 70,62 C70,70 71,76 72,82 Z", body));
      g.appendChild(rct(22, 82, 56, 10, 5, body));
      if (own) {
        [[70, 26, 7, ROSE], [72, 38, 7, LAV], [71, 50, 6, TURQ]].forEach(function (m) {
          g.appendChild(cir(m[0], m[1], m[2], m[3], 2));
        });
      } else {
        g.appendChild(pth("M70,24 L80,20 L74,32 Z", OBAND, 2));
        g.appendChild(pth("M72,38 L82,36 L74,46 Z", OBAND, 2));
      }
      g.appendChild(pth("M52,18 L50,7 L60,14 Z", body, 2.5));
      if (own) horn(g, 47, 18, 17, 5);
      else g.appendChild(pth("M46,18 L40,6 L52,15 Z", OBAND, 2.5));
      if (own) {
        g.appendChild(cir(44, 31, 3.5, INK));
        g.appendChild(cir(45.2, 29.8, 1.2, "#fff"));
        g.appendChild(S("circle", { cx: 40, cy: 40, r: 3, fill: ROSE, opacity: .5 }));
      } else {
        g.appendChild(lin("M38,25 L48,28", INK, 3));
        g.appendChild(cir(44, 32, 3.4, GOLD));
        g.appendChild(cir(44, 32, 1.5, INK));
        g.appendChild(pth("M28,45 L31,50 L34,45 Z", CREAM, 1.5));
      }
      g.appendChild(cir(30, 40, 1.5, INK));
      g.appendChild(lin("M27,44 Q31,47 35,45", INK, 2));

    } else if (t === "B") {
      g.appendChild(pth("M38,62 C38,54 34,48 36,44 L64,44 C66,48 62,54 62,62 Z", body));
      g.appendChild(rct(34, 60, 32, 7, 3.5, band));
      g.appendChild(rct(24, 78, 52, 12, 6, body));
      if (own) ears(g, 36, 64, 30, .9);
      g.appendChild(pth("M50,12 C62,22 66,33 62,44 L38,44 C34,33 38,22 50,12 Z", body));
      g.appendChild(lin("M50,20 L50,32", INK, 2.5));
      if (own) horn(g, 50, 13, 12, 4);
      else g.appendChild(cir(50, 10, 4, band, 2.5));
      face(g, 50, 38, own, .85);

    } else if (t === "R") {
      g.appendChild(pth("M34,36 C34,52 32,62 28,76 L72,76 C68,62 66,52 66,36 Z", body));
      g.appendChild(pth("M28,36 L28,22 L38,22 L38,29 L45,29 L45,22 L55,22 L55,29 L62,29 L62,22 L72,22 L72,36 Z", band));
      g.appendChild(rct(22, 76, 56, 12, 6, body));
      if (own) {
        ears(g, 33, 67, 22, .85);
        horn(g, 50, 22, 14, 5);
      } else {
        g.appendChild(pth("M40,36 L44,44 L48,36 Z", CREAM, 2));
        g.appendChild(pth("M52,36 L56,44 L60,36 Z", CREAM, 2));
      }
      face(g, 50, 52, own, 1);

    } else if (t === "Q") {
      g.appendChild(pth("M34,38 C34,54 30,64 26,78 L74,78 C70,64 66,54 66,38 Z", body));
      g.appendChild(rct(22, 78, 56, 12, 6, body));
      if (own) ears(g, 30, 70, 34, .9);
      g.appendChild(pth("M30,36 L34,18 L42,30 L50,12 L58,30 L66,18 L70,36 Z", band));
      [[34, 16], [50, 10], [66, 16]].forEach(function (b) {
        g.appendChild(cir(b[0], b[1], 3.2, own ? GOLD : OBAND, 2));
      });
      face(g, 50, 54, own, 1);

    } else {
      g.appendChild(pth("M34,38 C34,54 30,64 26,78 L74,78 C70,64 66,54 66,38 Z", body));
      g.appendChild(rct(22, 78, 56, 12, 6, body));
      if (own) ears(g, 30, 70, 34, .9);
      g.appendChild(pth("M32,36 L36,24 L64,24 L68,36 Z", band));
      g.appendChild(lin("M50,8 L50,22 M43,15 L57,15", own ? INK : LAVS, 4));
      face(g, 50, 54, own, 1);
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
    var s = S("svg", { class: "brd-fig" + (cls ? " " + cls : ""), viewBox: "0 0 100 100" });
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

    var pos = null, moves = [], ghostM = null, interactive = true, drag = null;

    function center(i) { return [C.fileOf(i) * 64 + 32, C.rankOf(i) * 64 + 32]; }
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

    function down(e) {
      if (!interactive || !pos) return;
      var cell = e.target.closest ? e.target.closest(".brd-cell") : null;
      if (!cell) return;
      var i = +cell.dataset.i, p = pos.b[i];
      drag = { from: i, x: e.clientX, y: e.clientY, moved: false, el: null, own: !!(p && p.s === pos.turn) };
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
        clearGhost(); clearDots();
        cells.forEach(function (c, i) {
          var old = c.querySelector(".brd-fig");
          if (old && old.parentNode) old.parentNode.removeChild(old);
          c.classList.remove("sel", "target", "hint");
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
      mark: function (o) {
        cells.forEach(function (c) { c.classList.remove("target", "hint"); });
        if (o && o.target >= 0) cells[o.target].classList.add("target");
        if (o && o.hint >= 0) cells[o.hint].classList.add("hint");
      },
      setInteractive: function (b) { interactive = !!b; },
      destroy: function () {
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