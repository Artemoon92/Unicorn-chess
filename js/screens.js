/* ============================================================
   screens.js — оболочка и экраны (блок F + блок G, 0.6.2).
   0.6.2 (визуал, правка карты): открытки замков крупнее и со
   светлым паспарту (кремовая подложка + контрастная обводка) —
   тёмный арт (лава) больше не сливается с фоном региона; текущий
   замок — золотая пунктирная обводка паспарту (без внешнего
   кольца, резавшего углы и лезшего на соседей); карточка поднята
   выше холма-фона, чтобы не перекрываться. Масштаб карты — в css.
   0.6.1 (визуал, арты замков): квадратные непрозрачные открытки
   img/castles/<region>.png поверх векторной панорамы; имя/пороги/
   маршрут — вектором; нет файла/не загрузилась — векторный замок.
   0.6.0 (Э5 + блок C): пункт «4» в списке потоков; id/name и
   aria-labelledby у списков «Потоков»/«Очередь» (блок C закрыт).
   0.5.0 (чистка E): убрана пустышка gameMood и мёртвое подмигивание.
   Запасная векторная сцена (sceneSvg/catGlyph) оставлена как страховка.
   0.4.17: в «Родителям» панель «Замер скорости» (bench.js).
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util, E = util.el, S = util.svg, on = util.on;
var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
    LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4";
var app = null, screenEl = null, hudStars = null, hudStarEls = {}, navBtns = {};
var currentId = null, currentApi = null;
var gameHost = null, gameMounted = false, gameT0 = 0;
var gameHeroApi = null;
var toastBox = null;
var ctxSlot = null, statusSlot = null;
var mapClipSeq = 0;

function totalStars() {
  var s = U.save.state.stars || {};
  return (s.red || 0) + (s.blue || 0) + (s.green || 0);
}

/* ---------- Декоративная сцена (страховка) ---------- */
function sceneSvg() {
  var s = S("svg", { class: "scr-scene", viewBox: "0 0 960 220" });
  function a(t, at) { s.appendChild(S(t, at)); }
  function grp(at) { var n = S("g", at); s.appendChild(n); return n; }
  function ga(parent, t, at) { parent.appendChild(S(t, at)); }
  a("rect", { width: 960, height: 220, fill: "#CDBBF7" });
  a("circle", { cx: 110, cy: 56, r: 34, fill: "#FFE9A8", stroke: GOLD, "stroke-width": 5 });
  a("path", { d: "M0,150 Q240,100 480,145 Q720,190 960,140 L960,220 L0,220 Z", fill: "#8FE3D4" });
  a("path", { d: "M0,180 Q300,140 600,178 Q800,200 960,178 L960,220 L0,220 Z", fill: "#63CDBB" });
  a("path", { d: "M60,208 C240,196 400,180 560,186", fill: "none", stroke: GOLD, "stroke-width": 14, "stroke-linecap": "round" });
  function ogre(x, y, k, board) {
    var o = grp({ transform: "translate(" + x + "," + y + ") scale(" + k + ")" });
    ga(o, "ellipse", { cx: 0, cy: 0, rx: 26, ry: 22, fill: "#5A4470", stroke: INK, "stroke-width": 3 });
    ga(o, "ellipse", { cx: -24, cy: 4, rx: 8, ry: 12, fill: "#5A4470", stroke: INK, "stroke-width": 2.5 });
    ga(o, "ellipse", { cx: 24, cy: 4, rx: 8, ry: 12, fill: "#5A4470", stroke: INK, "stroke-width": 2.5 });
    ga(o, "circle", { cx: 0, cy: -30, r: 18, fill: "#6B5486", stroke: INK, "stroke-width": 3 });
    ga(o, "path", { d: "M-16,-40 L-24,-52 L-8,-46 Z", fill: "#6B5486", stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    ga(o, "path", { d: "M16,-40 L24,-52 L8,-46 Z", fill: "#6B5486", stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    ga(o, "circle", { cx: -6, cy: -32, r: 3, fill: GOLD });
    ga(o, "circle", { cx: 6, cy: -32, r: 3, fill: GOLD });
    ga(o, "path", { d: "M-7,-22 L-4,-16 L-1,-22 Z", fill: CREAM, stroke: INK, "stroke-width": 1.5 });
    ga(o, "path", { d: "M1,-22 L4,-16 L7,-22 Z", fill: CREAM, stroke: INK, "stroke-width": 1.5 });
    if (board) {
      var b = S("g", { transform: "translate(0,10)" });
      o.appendChild(b);
      ga(b, "rect", { x: -26, y: -14, width: 52, height: 34, rx: 3, fill: CREAM, stroke: INK, "stroke-width": 3 });
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          if ((r + c) % 2 === 0) continue;
          ga(b, "rect", { x: -22 + c * 11, y: -10 + r * 7, width: 11, height: 7, fill: "#b58863" });
        }
      }
      ga(o, "ellipse", { cx: -26, cy: 12, rx: 7, ry: 6, fill: "#6B5486", stroke: INK, "stroke-width": 2.5 });
      ga(o, "ellipse", { cx: 26, cy: 12, rx: 7, ry: 6, fill: "#6B5486", stroke: INK, "stroke-width": 2.5 });
    }
    return o;
  }
  var c = grp({ transform: "translate(660,30)" });
  ga(c, "rect", { x: -94, y: 74, width: 32, height: 116, rx: 4, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-102,78 L-78,44 L-54,78 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "rect", { x: 62, y: 74, width: 32, height: 116, rx: 4, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M54,78 L78,44 L102,78 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "rect", { x: -40, y: 44, width: 80, height: 146, rx: 6, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-52,48 L0,-12 L52,48 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "path", { d: "M0,-12 L0,-30", stroke: INK, "stroke-width": 3, "stroke-linecap": "round" });
  ga(c, "path", { d: "M0,-30 L22,-23 L0,-16 Z", fill: TURQ, stroke: INK, "stroke-width": 2.5 });
  ga(c, "path", { d: "M-15,102 L-15,80 A15,15 0 0 1 15,80 L15,102 Z", fill: LAVD, stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-9,102 L0,88 L9,102 Z", fill: ROSE, stroke: INK, "stroke-width": 2 });
  ga(c, "circle", { cx: 0, cy: 84, r: 8, fill: "#FFE8D6", stroke: INK, "stroke-width": 2 });
  ga(c, "path", { d: "M-8,80 Q0,72 8,80 L8,76 Q0,68 -8,76 Z", fill: "#F0A93C", stroke: INK, "stroke-width": 1.5 });
  ga(c, "path", { d: "M-5,74 L-3,68 L0,72 L3,68 L5,74 Z", fill: GOLD, stroke: INK, "stroke-width": 1.5 });
  ga(c, "circle", { cx: -3, cy: 84, r: 1.4, fill: INK });
  ga(c, "circle", { cx: 3, cy: 84, r: 1.4, fill: INK });
  ga(c, "path", { d: "M-14,190 L-14,168 A14,14 0 0 1 14,168 L14,190 Z", fill: LAVD, stroke: INK, "stroke-width": 3 });
  ogre(540, 168, 0.8, false);
  ogre(790, 168, 0.8, false);
  ogre(430, 158, 1.05, true);
  var h = grp({ transform: "translate(300,168)" });
  ga(h, "path", { d: "M18,6 C30,2 34,-8 32,-16", fill: "none", stroke: CREAM, "stroke-width": 7, "stroke-linecap": "round" });
  ga(h, "path", { d: "M24,2 L30,-2 M30,-8 L34,-12", stroke: LAV, "stroke-width": 4, "stroke-linecap": "round" });
  ga(h, "ellipse", { cx: 0, cy: 8, rx: 20, ry: 15, fill: CREAM, stroke: INK, "stroke-width": 3 });
  h.appendChild(catGlyph(0, -14, 14));
  return s;
}
function mountScene(host) {
  var SRC = ["img/siege.jpg", "img/siege.jpeg", "img/siege.png", "img/siege.JPG", "siege.jpg"];
  var img = E("img", { class: "scr-scene", alt: "Единорого-кот встречает огра с шахматной доской у замка, в окне принцесса" });
  var i = 0;
  function tryNext() {
    if (i >= SRC.length) {
      if (img.parentNode) img.parentNode.replaceChild(sceneSvg(), img);
      return;
    }
    img.setAttribute("src", SRC[i++]);
  }
  img.addEventListener("error", tryNext);
  tryNext();
  host.appendChild(img);
}
function princessSvg(v) {
  var dresses = [ROSE, TURQ, LAV], hairs = ["#F0A93C", "#7C5FD3", "#F06292"];
  var s = S("svg", { class: "scr-princess", viewBox: "0 0 100 120" });
  s.appendChild(S("path", { d: "M50,44 C24,44 20,74 26,96 L74,96 C80,74 76,44 50,44 Z", fill: hairs[v % 3], stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
  s.appendChild(S("path", { d: "M50,58 L74,104 L26,104 Z", fill: dresses[v % 3], stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
  s.appendChild(S("circle", { cx: 50, cy: 42, r: 18, fill: "#FFE8D6", stroke: INK, "stroke-width": 3 }));
  s.appendChild(S("path", { d: "M38,28 L42,18 L50,26 L58,18 L62,28 Z", fill: GOLD, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
  s.appendChild(S("circle", { cx: 44, cy: 42, r: 2.6, fill: INK }));
  s.appendChild(S("circle", { cx: 56, cy: 42, r: 2.6, fill: INK }));
  s.appendChild(S("path", { d: "M45,49 Q50,54 55,49", fill: "none", stroke: INK, "stroke-width": 2.2, "stroke-linecap": "round" }));
  return s;
}
function modeIcon(id) {
  var s = S("svg", { class: "scr-mode-icon", viewBox: "0 0 40 40" });
  if (id === "flag") {
    s.appendChild(S("path", { d: "M10,4 L10,36", stroke: INK, "stroke-width": 3, "stroke-linecap": "round", fill: "none" }));
    s.appendChild(S("path", { d: "M12,6 L32,12 L12,18 Z", fill: LAV, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
  } else if (id === "sword") {
    s.appendChild(S("path", { d: "M20,4 L25,14 L25,26 L15,26 L15,14 Z", fill: TURQ, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    s.appendChild(S("path", { d: "M10,26 L30,26 L30,31 L10,31 Z", fill: GOLD, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    s.appendChild(S("path", { d: "M17,31 L23,31 L23,37 L17,37 Z", fill: ROSE, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
  } else if (id === "shield") {
    s.appendChild(S("path", { d: "M20,4 L34,10 C34,26 28,34 20,37 C12,34 6,26 6,10 Z", fill: ROSE, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    s.appendChild(S("path", { d: "M20,12 L20,28 M13,18 L27,18", stroke: CREAM, "stroke-width": 3, "stroke-linecap": "round" }));
  } else {
    s.appendChild(S("path", { d: "M6,14 C6,8 14,6 20,6 C26,6 34,8 34,14 C34,22 28,28 20,28 C12,28 6,22 6,14 Z", fill: LAV, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    s.appendChild(S("circle", { cx: 14, cy: 16, r: 3, fill: CREAM, stroke: INK, "stroke-width": 1.5 }));
    s.appendChild(S("circle", { cx: 26, cy: 16, r: 3, fill: CREAM, stroke: INK, "stroke-width": 1.5 }));
  }
  return s;
}
function catGlyph(x, y, r) {
  var g = S("g", { transform: "translate(" + x + "," + y + ")" });
  g.appendChild(S("path", { d: "M" + (-r * .7) + "," + (-r * .4) + " L" + (-r * .9) + "," + (-r * 1.3) + " L" + (-r * .1) + "," + (-r * .8) + " Z", fill: CREAM, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
  g.appendChild(S("path", { d: "M" + (r * .7) + "," + (-r * .4) + " L" + (r * .9) + "," + (-r * 1.3) + " L" + (r * .1) + "," + (-r * .8) + " Z", fill: CREAM, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
  g.appendChild(S("circle", { cx: 0, cy: 0, r: r, fill: CREAM, stroke: INK, "stroke-width": 2.5 }));
  g.appendChild(S("path", { d: "M-4," + (-r * .8) + " L0," + (-r * 1.9) + " L4," + (-r * .8) + " Z", fill: GOLD, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
  g.appendChild(S("circle", { cx: -r * .35, cy: 0, r: 2.2, fill: INK }));
  g.appendChild(S("circle", { cx: r * .35, cy: 0, r: 2.2, fill: INK }));
  return g;
}

/* ---------- Карта замков: 7 регионов ---------- */
function castleMapSvg(justIds) {
  var s = S("svg", { class: "scr-castlemap", viewBox: "0 0 960 420" });
  function ga(parent, t, at) { parent.appendChild(S(t, at)); }
  function txt(parent, x, y, str, size, fill, op) {
    var t = S("text", { x: x, y: y, "text-anchor": "middle", "font-size": size, "font-weight": 700, fill: fill || INK, opacity: op == null ? 1 : op });
    t.textContent = str;
    parent.appendChild(t);
  }
  var W = 960 / 7, BASE = 300;
  var styles = {
    forest:   { wall: "#F3FFF4", roof: "#4CAF6D" },
    sea:      { wall: "#FFFFFF", roof: "#4ECDC4" },
    mountain: { wall: "#F3E7FF", roof: "#A78BFA" },
    snow:     { wall: "#FFFFFF", roof: "#C6D0E0" },
    lava:     { wall: "#5A4470", roof: "#F06292" },
    flower:   { wall: "#FFF0F5", roof: "#F06292" },
    candy:    { wall: "#FFFDF7", roof: "#EFA93B" }
  };
  CFG.CASTLE_REGIONS.forEach(function (rg, i) {
    var x0 = i * W;
    ga(s, "rect", { x: x0, y: 0, width: W, height: BASE, fill: rg.sky });
    ga(s, "path", { d: "M" + x0 + "," + BASE + " Q" + (x0 + W / 2) + "," + (BASE - 40) + " " + (x0 + W) + "," + BASE + " L" + (x0 + W) + ",420 L" + x0 + ",420 Z", fill: rg.ground });
    var cx = x0 + W / 2;
    if (rg.id === "forest") {
      ga(s, "path", { d: "M" + (x0 + 22) + "," + (BASE + 52) + " l11,-28 l11,28 Z", fill: rg.accent });
      ga(s, "rect", { x: x0 + 31, y: BASE + 52, width: 4, height: 10, fill: "#8C5A2B" });
      ga(s, "path", { d: "M" + (x0 + W - 44) + "," + (BASE + 64) + " l12,-30 l12,30 Z", fill: rg.accent, opacity: .8 });
      ga(s, "rect", { x: x0 + W - 34, y: BASE + 64, width: 4, height: 10, fill: "#8C5A2B" });
    } else if (rg.id === "sea") {
      ga(s, "path", { d: "M" + (x0 + 14) + "," + (BASE + 40) + " q14,-9 28,0 q14,9 28,0 q14,-9 28,0", fill: "none", stroke: rg.accent, "stroke-width": 4, "stroke-linecap": "round" });
      ga(s, "path", { d: "M" + (x0 + 28) + "," + (BASE + 64) + " q14,-9 28,0 q14,9 28,0", fill: "none", stroke: rg.accent, "stroke-width": 4, "stroke-linecap": "round", opacity: .7 });
    } else if (rg.id === "mountain") {
      ga(s, "path", { d: "M" + (x0 + 8) + "," + BASE + " L" + (x0 + 48) + "," + (BASE - 84) + " L" + (x0 + 88) + "," + BASE + " Z", fill: rg.accent, opacity: .55 });
      ga(s, "path", { d: "M" + (x0 + 38) + "," + (BASE - 64) + " L" + (x0 + 48) + "," + (BASE - 84) + " L" + (x0 + 58) + "," + (BASE - 64) + " Z", fill: "#FFFFFF" });
      ga(s, "path", { d: "M" + (x0 + 74) + "," + BASE + " L" + (x0 + 112) + "," + (BASE - 64) + " L" + (x0 + 132) + "," + BASE + " Z", fill: rg.accent, opacity: .4 });
    } else if (rg.id === "snow") {
      [[26, 36], [60, 22], [100, 44], [118, 28], [80, 60]].forEach(function (p) {
        ga(s, "circle", { cx: x0 + p[0], cy: p[1], r: 3, fill: "#FFFFFF", opacity: .9 });
      });
      ga(s, "circle", { cx: x0 + 34, cy: BASE + 48, r: 12, fill: "#FFFFFF" });
      ga(s, "circle", { cx: x0 + W - 38, cy: BASE + 60, r: 16, fill: "#FFFFFF" });
    } else if (rg.id === "lava") {
      ga(s, "path", { d: "M" + (x0 + 20) + "," + (BASE + 30) + " l18,12 l-10,14 l22,12", fill: "none", stroke: rg.accent, "stroke-width": 4, "stroke-linecap": "round" });
      ga(s, "path", { d: "M" + (x0 + W - 34) + "," + (BASE + 40) + " l-16,14 l12,16", fill: "none", stroke: rg.accent, "stroke-width": 4, "stroke-linecap": "round" });
      ga(s, "circle", { cx: x0 + 52, cy: BASE + 68, r: 4, fill: GOLD });
      ga(s, "circle", { cx: x0 + W - 56, cy: BASE + 78, r: 3, fill: GOLD });
    } else if (rg.id === "flower") {
      [[30, BASE + 42], [W - 34, BASE + 60]].forEach(function (p) {
        var fx = x0 + p[0], fy = p[1];
        [[0, -8], [8, 0], [0, 8], [-8, 0]].forEach(function (o) {
          ga(s, "circle", { cx: fx + o[0], cy: fy + o[1], r: 5, fill: rg.accent, opacity: .85 });
        });
        ga(s, "circle", { cx: fx, cy: fy, r: 4, fill: GOLD });
      });
    } else {
      ga(s, "circle", { cx: x0 + 32, cy: BASE + 40, r: 9, fill: rg.accent });
      ga(s, "path", { d: "M" + (x0 + 32) + "," + (BASE + 49) + " L" + (x0 + 32) + "," + (BASE + 66), stroke: "#FFFDF7", "stroke-width": 3, "stroke-linecap": "round" });
      ga(s, "circle", { cx: x0 + W - 36, cy: BASE + 56, r: 7, fill: ROSE });
      ga(s, "path", { d: "M" + (x0 + W - 36) + "," + (BASE + 63) + " L" + (x0 + W - 36) + "," + (BASE + 76), stroke: "#FFFDF7", "stroke-width": 3, "stroke-linecap": "round" });
    }
    txt(s, cx, 26, rg.name, 13, INK, .75);
  });
  var d = "M" + (W / 2) + ",318";
  for (var i = 1; i < CFG.CASTLES.length; i++) {
    var prev = (i - 1) * W + W / 2, cur = i * W + W / 2;
    var mid = (prev + cur) / 2, dy = (i % 2 ? -18 : 18);
    d += " Q" + mid + "," + (318 + dy) + " " + cur + ",318";
  }
  ga(s, "path", { d: d, fill: "none", stroke: GOLD, "stroke-width": 5, "stroke-dasharray": "10 8", "stroke-linecap": "round", opacity: .9 });
  var done = U.save.state.castlesDone;
  CFG.CASTLES.forEach(function (c, i) {
    var rg = CFG.CASTLE_REGIONS[i], st = styles[rg.id];
    var cx = i * W + W / 2;
    var rescued = i < done, next = i === done;
    var g = S("g", { class: "map-castle" + (rescued ? " rescued" : "") + (justIds.indexOf(c.id) >= 0 ? " map-pop" : ""), opacity: rescued || next ? 1 : .55 });
    s.appendChild(g);
    /* векторный замок — страховка, пока открытка не загрузилась */
    var vb = S("g"); g.appendChild(vb);
    ga(vb, "rect", { x: cx - 44, y: BASE - 70, width: 15, height: 70, rx: 3, fill: st.wall, stroke: INK, "stroke-width": 2.5 });
    ga(vb, "path", { d: "M" + (cx - 48) + "," + (BASE - 70) + " L" + (cx - 36) + "," + (BASE - 92) + " L" + (cx - 25) + "," + (BASE - 70) + " Z", fill: st.roof, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    ga(vb, "rect", { x: cx + 29, y: BASE - 70, width: 15, height: 70, rx: 3, fill: st.wall, stroke: INK, "stroke-width": 2.5 });
    ga(vb, "path", { d: "M" + (cx + 25) + "," + (BASE - 70) + " L" + (cx + 36) + "," + (BASE - 92) + " L" + (cx + 48) + "," + (BASE - 70) + " Z", fill: st.roof, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    ga(vb, "rect", { x: cx - 28, y: BASE - 96, width: 56, height: 96, rx: 4, fill: st.wall, stroke: INK, "stroke-width": 3 });
    ga(vb, "path", { d: "M" + (cx - 37) + "," + (BASE - 96) + " L" + cx + "," + (BASE - 150) + " L" + (cx + 37) + "," + (BASE - 96) + " Z", fill: st.roof, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    ga(vb, "path", { d: "M" + cx + "," + (BASE - 150) + " L" + cx + "," + (BASE - 172), stroke: INK, "stroke-width": 3, "stroke-linecap": "round" });
    ga(vb, "path", { d: "M" + cx + "," + (BASE - 172) + " L" + (cx + 18) + "," + (BASE - 165) + " L" + cx + "," + (BASE - 158) + " Z", fill: rescued ? TURQ : rg.accent, stroke: INK, "stroke-width": 2 });
    ga(vb, "path", { d: "M" + (cx - 11) + "," + (BASE - 40) + " L" + (cx - 11) + "," + (BASE - 60) + " A11,11 0 0 1 " + (cx + 11) + "," + (BASE - 60) + " L" + (cx + 11) + "," + (BASE - 40) + " Z", fill: LAVD, stroke: INK, "stroke-width": 2.5 });
    if (rescued) {
      ga(vb, "path", { d: "M" + (cx - 7) + "," + (BASE - 40) + " L" + cx + "," + (BASE - 52) + " L" + (cx + 7) + "," + (BASE - 40) + " Z", fill: ROSE, stroke: INK, "stroke-width": 1.5 });
      ga(vb, "circle", { cx: cx, cy: BASE - 56, r: 6, fill: "#FFE8D6", stroke: INK, "stroke-width": 1.5 });
      ga(vb, "path", { d: "M" + (cx - 4) + "," + (BASE - 62) + " L" + (cx - 2) + "," + (BASE - 66) + " L" + cx + "," + (BASE - 63) + " L" + (cx + 2) + "," + (BASE - 66) + " L" + (cx + 4) + "," + (BASE - 62) + " Z", fill: GOLD, stroke: INK, "stroke-width": 1 });
    }
    ga(vb, "path", { d: "M" + (cx - 10) + "," + BASE + " L" + (cx - 10) + "," + (BASE - 16) + " A10,10 0 0 1 " + (cx + 10) + "," + (BASE - 16) + " L" + (cx + 10) + "," + BASE + " Z", fill: LAVD, stroke: INK, "stroke-width": 2.5 });
    /* открытка с артом: крупнее, со светлым паспарту (чтобы тёмный
       арт не сливался с фоном), поднята выше холма-фона. Текущий
       замок — золотая пунктирная обводка паспарту. */
    var card = S("g", { visibility: "hidden" }); g.appendChild(card);
    var cid = "cmclip" + (++mapClipSeq);
    var cp = S("clipPath", { id: cid });
    cp.appendChild(S("rect", { x: cx - 64, y: BASE - 182, width: 128, height: 128, rx: 8 }));
    s.appendChild(cp);
    var matAttrs = { x: cx - 70, y: BASE - 188, width: 140, height: 140, rx: 12, fill: CREAM, stroke: next ? GOLD : INK, "stroke-width": next ? 3.5 : 3 };
    if (next) matAttrs["stroke-dasharray"] = "6 6";
    card.appendChild(S("rect", matAttrs));
    var im = S("image", { x: cx - 64, y: BASE - 182, width: 128, height: 128, href: "img/castles/" + rg.id + ".png", preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#" + cid + ")" });
    card.appendChild(im);
    im.addEventListener("load", function () { vb.setAttribute("visibility", "hidden"); card.setAttribute("visibility", "visible"); });
    im.addEventListener("error", function () { card.setAttribute("visibility", "hidden"); vb.setAttribute("visibility", "visible"); });
    /* медальон спасённой принцессы в углу открытки */
    if (rescued) {
      ga(g, "circle", { cx: cx + 52, cy: BASE - 170, r: 14, fill: "#FFE8D6", stroke: INK, "stroke-width": 2.5 });
      ga(g, "path", { d: "M" + (cx + 46) + "," + (BASE - 174) + " L" + (cx + 49) + "," + (BASE - 180) + " L" + (cx + 52) + "," + (BASE - 175) + " L" + (cx + 55) + "," + (BASE - 180) + " L" + (cx + 58) + "," + (BASE - 174) + " Z", fill: GOLD, stroke: INK, "stroke-width": 1.5 });
      ga(g, "circle", { cx: cx + 49, cy: BASE - 168, r: 1.6, fill: INK });
      ga(g, "circle", { cx: cx + 55, cy: BASE - 168, r: 1.6, fill: INK });
      ga(g, "path", { d: "M" + (cx + 49) + "," + (BASE - 164) + " Q" + (cx + 52) + "," + (BASE - 161) + " " + (cx + 55) + "," + (BASE - 164), fill: "none", stroke: INK, "stroke-width": 1.5, "stroke-linecap": "round" });
    }
    ga(g, "rect", { x: cx - 36, y: BASE + 12, width: 72, height: 24, rx: 12, fill: rescued ? "#3DC96F" : (next ? GOLD : "#FFFDF7"), stroke: INK, "stroke-width": 2 });
    if (rescued) {
      txt(g, cx, BASE + 29, "спасён", 12, INK);
    } else {
      txt(g, cx - 22, BASE + 29, String(c.need.red), 12, CFG.STAR_HEX.red);
      txt(g, cx, BASE + 29, String(c.need.blue), 12, CFG.STAR_HEX.blue);
      txt(g, cx + 22, BASE + 29, String(c.need.green), 12, CFG.STAR_HEX.green);
    }
  });
  return s;
}
function rescueEligible() {
  var done = [];
  U.save.update(function (s) {
    while (s.castlesDone < CFG.CASTLES.length) {
      var c = CFG.CASTLES[s.castlesDone];
      var st = s.stars;
      if (st.red < c.need.red || st.blue < c.need.blue || st.green < c.need.green) break;
      s.castlesDone++;
      s.princesses.push({ v: (s.castlesDone - 1) % 3, t: Date.now() });
      done.push({ id: c.id, name: c.name });
    }
  });
  return done;
}

/* ---------- Тосты ---------- */
function toast(text) {
  if (!toastBox) return;
  var t = E("div", { class: "scr-toast", text: text });
  toastBox.appendChild(t);
  setTimeout(function () { t.classList.add("out"); }, 2200);
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2600);
}

/* ---------- Герой рядом с доской ---------- */
function ensureGameHero() {
  if (gameHeroApi || !gameHost) return;
  var slot = gameHost.querySelector(".game-hero");
  if (!slot) return;
  slot.textContent = "";
  gameHeroApi = U.wardrobe.mountHero(slot, "joy");
  if (U.game && U.game.setHeroApi) U.game.setHeroApi(gameHeroApi);
}

/* ---------- Панель ---------- */
function updateHud() {
  var st = U.save.state.stars || {};
  if (hudStarEls.red) hudStarEls.red.textContent = st.red || 0;
  if (hudStarEls.blue) hudStarEls.blue.textContent = st.blue || 0;
  if (hudStarEls.green) hudStarEls.green.textContent = st.green || 0;
  if (navBtns.achievements && U.achievements) {
    navBtns.achievements.textContent = "Награды · " + U.achievements.earned() + "/" + U.achievements.total;
  }
  Object.keys(navBtns).forEach(function (id) {
    navBtns[id].classList.toggle("active", id === currentId);
  });
}
function placeGameHud(ctx, status) {
  if (ctxSlot && ctx) ctxSlot.appendChild(ctx);
  if (statusSlot && status) statusSlot.appendChild(status);
}
function syncBarGame() {
  var inGame = currentId === "game";
  if (ctxSlot) ctxSlot.style.display = inGame ? "" : "none";
  if (statusSlot) statusSlot.style.display = inGame ? "" : "none";
}
function buildShell() {
  app.textContent = "";
  var bar = E("div", { class: "scr-bar" });
  var row1 = E("div", { class: "scr-bar-row" });
  var nav = E("div", { class: "scr-nav" });
  [["modes", "Задачи"], ["wardrobe", "Гардероб"], ["achievements", "Награды"],
   ["castle", "Карта"], ["parents", "Родителям"]].forEach(function (n) {
    var b = E("button", { class: "btn scr-navbtn", type: "button", text: n[1] });
    b.addEventListener("click", function () { U.audio.play("click"); show(n[0]); });
    navBtns[n[0]] = b;
    nav.appendChild(b);
  });
  row1.appendChild(nav);
  var snd = E("button", { class: "btn scr-sound", type: "button", text: "🔊" });
  row1.appendChild(snd);
  bar.appendChild(row1);
  var row2 = E("div", { class: "scr-bar-row scr-bar-row2" });
  ctxSlot = E("div", { class: "scr-bar-ctx" });
  statusSlot = E("div", { class: "scr-bar-status" });
  var starsSlot = E("div", { class: "scr-bar-stars" });
  hudStars = E("div", { class: "scr-stars-hud" });
  ["red", "blue", "green"].forEach(function (color) {
    var chip = E("span", { class: "scr-star-chip", dataset: { color: color }, text: "0" });
    hudStarEls[color] = chip;
    hudStars.appendChild(chip);
  });
  starsSlot.appendChild(hudStars);
  row2.appendChild(ctxSlot);
  row2.appendChild(statusSlot);
  row2.appendChild(starsSlot);
  bar.appendChild(row2);
  screenEl = E("div", { class: "scr-screen" });
  toastBox = E("div", { class: "scr-toasts" });
  app.appendChild(bar);
  app.appendChild(screenEl);
  app.appendChild(toastBox);
  U.audio.init(snd);
}

/* ---------- Экраны ---------- */
function scrTitle() {
  var w = E("div", { class: "scr-title" });
  mountScene(w);
  var heroBox = E("div", { class: "scr-title-hero" });
  var hero = U.wardrobe.mountHero(heroBox, "joy");
  w.appendChild(heroBox);
  w.appendChild(E("h1", { text: "Единорого-коты спасают принцессу" }));
  w.appendChild(E("p", { class: "scr-lead", text: "Проверь доску — и шаг за шагом к сундуку!" }));
  var row = E("div", { class: "scr-row" });
  var play = E("button", { class: "btn big go", type: "button", text: "Играть" });
  on(play, "click", function () { U.audio.play("click"); show("modes"); });
  row.appendChild(play);
  w.appendChild(row);
  return { el: w, destroy: function () { hero.destroy(); } };
}
function scrModes() {
  var st = U.save.state;
  var w = E("div", { class: "scr-modes" });
  mountScene(w);
  w.appendChild(E("h2", { text: "Выбери тропу" }));
  var grid = E("div", { class: "scr-modegrid" });
  U.modes.list.forEach(function (m) {
    var open = U.modes.isUnlocked(m.id, st);
    var md = st.modes[m.id];
    var card = E("button", { type: "button", class: "scr-mode" + (open ? "" : " locked") });
    card.appendChild(modeIcon(m.icon));
    card.appendChild(E("div", { class: "scr-mode-title", text: m.title }));
    card.appendChild(E("div", { class: "scr-mode-kid", text: m.kid }));
    var meta;
    if (open) {
      meta = "уровень " + md.level + " · решено " + md.solved;
    } else if (m.unlock && m.unlock.castle != null) {
      meta = "нужно: спасти первый замок";
    } else {
      meta = "нужно: " + Object.keys(m.unlock).map(function (k) {
        return U.modes.get(k).kid + " " + Math.min(st.modes[k].missions, m.unlock[k]) + "/" + m.unlock[k];
      }).join(" · ");
    }
    card.appendChild(E("div", { class: "scr-mode-meta", text: meta }));
    on(card, "click", function () {
      if (!U.modes.isUnlocked(m.id, U.save.state)) { U.audio.play("hint"); return; }
      U.audio.play("click");
      var fresh = U.save.state.modes[m.id];
      var hadTask = !!U.game.state().task;
      U.save.update(function (s) { s.currentMode = m.id; });
      show("game");
      if (hadTask) U.game.start(m.id, fresh.level, null);
    });
    grid.appendChild(card);
  });
  w.appendChild(grid);
  var left = CFG.TRAIL_LENGTH - st.trail;
  var trail = E("div", { class: "scr-trailbar" });
  var track = E("div", { class: "trail-track" });
  var fill = E("div", { class: "trail-fill" });
  fill.style.width = Math.round(st.trail / CFG.TRAIL_LENGTH * 100) + "%";
  track.appendChild(fill);
  for (var i = 1; i < CFG.TRAIL_LENGTH; i++) {
    var tick = E("span", { class: "trail-tick" });
    tick.style.left = (i / CFG.TRAIL_LENGTH * 100) + "%";
    track.appendChild(tick);
  }
  trail.appendChild(track);
  trail.appendChild(E("span", { class: "scr-trail-label", text: "до сундука " + left + " " + util.plural(left, "шаг", "шага", "шагов") }));
  w.appendChild(trail);
  return { el: w };
}
function scrCastle() {
  var st = U.save.state;
  var just = rescueEligible();
  var justIds = just.map(function (c) { return c.id; });
  var w = E("div", { class: "scr-castle" });
  w.appendChild(castleMapSvg(justIds));
  var head = E("div", { class: "scr-castle-head" });
  head.appendChild(E("h2", { text: "Карта замков" }));
  head.appendChild(E("div", { class: "scr-castle-chip", text: "Замков: " + st.castlesDone + " из " + CFG.CASTLES.length }));
  ["red", "blue", "green"].forEach(function (color) {
    head.appendChild(E("div", { class: "scr-castle-chip star-" + color, text: "★ " + (st.stars[color] || 0) }));
  });
  w.appendChild(head);
  if (!st.princesses.length) {
    w.appendChild(E("p", { class: "scr-lead", text: "Пока пусто. Набери звёзды всех трёх цветов — и первый замок откроется." }));
  } else {
    var g = E("div", { class: "scr-princesses" });
    st.princesses.forEach(function (p, i) {
      var c = E("div", { class: "scr-pcard" });
      c.appendChild(princessSvg(p.v));
      c.appendChild(E("div", { class: "scr-pname", text: U.rewards.princessName(p.v) }));
      c.appendChild(E("div", { class: "scr-pnum", text: "спасение " + (i + 1) }));
      g.appendChild(c);
    });
    w.appendChild(g);
  }
  if (just.length) {
    U.audio.play("fanfare");
    U.fx.confetti();
    just.forEach(function (c) {
      toast("Замок спасён: " + c.name + "!");
    });
    if (U.achievements) U.achievements.track();
    updateHud();
  }
  return { el: w };
}

/* ---------- Панель производительности (блок G) ---------- */
function perfBlock() {
  var box = E("div", { class: "scr-perf" });
  box.appendChild(E("h3", { text: "Производительность" }));
  box.appendChild(E("p", { class: "scr-note", text: "Задачи считает фоновый поток, чтобы доска не замирала. На слабом устройстве (нетбук) оставь «Авто» и очередь 1: одно ядро считает, второе рисует." }));
  var conf = U.pool.getConfig();
  var statsLine = E("div", { class: "scr-perf-stats" });
  function refreshStats() {
    var s = U.pool.stats();
    statsLine.textContent = "Потоков: " + s.workers + (s.available ? "" : " (запасной счёт)") +
      " · занято: " + s.busy + " · готово в очереди: " + s.ready +
      " · ждут: " + s.waiting;
  }
  function row(labelText, control) {
    var r = E("div", { class: "scr-perf-row" });
    var lbl = E("span", { class: "scr-perf-label", text: labelText });
    if (control.id) {
      lbl.id = control.id + "-label";
      control.setAttribute("aria-labelledby", lbl.id);
    }
    r.appendChild(lbl);
    r.appendChild(control);
    box.appendChild(r);
    return r;
  }
  var selW = E("select", { class: "scr-perf-select", id: "perf-workers", name: "perf-workers" });
  [["auto", "Авто"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]].forEach(function (o) {
    selW.appendChild(E("option", { value: o[0], text: o[1] }));
  });
  selW.value = String(conf.workers);
  on(selW, "change", function () {
    U.pool.setConfig({ workers: selW.value === "auto" ? "auto" : +selW.value });
    refreshStats();
  });
  row("Потоков", selW);
  var selQ = E("select", { class: "scr-perf-select", id: "perf-queue", name: "perf-queue" });
  [["0", "0"], ["1", "1"], ["2", "2"]].forEach(function (o) {
    selQ.appendChild(E("option", { value: o[0], text: o[1] }));
  });
  selQ.value = String(conf.queue);
  on(selQ, "change", function () {
    U.pool.setConfig({ queue: +selQ.value });
    refreshStats();
  });
  row("Очередь готовых задач", selQ);
  var btnP = E("button", { class: "btn scr-perf-toggle", type: "button" });
  function paintP() { btnP.textContent = "Предгенерация: " + (U.pool.getConfig().pregen ? "вкл" : "выкл"); }
  paintP();
  on(btnP, "click", function () {
    U.pool.setConfig({ pregen: !U.pool.getConfig().pregen });
    paintP(); refreshStats();
  });
  row("Считать заранее", btnP);
  box.appendChild(statsLine);
  refreshStats();
  return box;
}

function scrParents() {
  var st = U.save.state, s = st.stats;
  var acc = s.moves ? Math.round(s.safe / s.moves * 100) : 0;
  var w = E("div", { class: "scr-parents" });
  w.appendChild(E("h2", { text: "Уголок родителей" }));
  w.appendChild(E("p", { class: "scr-lead", text: "Тренажёр тренирует не правила, а привычку: выбрал → проверил → пошёл. Подсказка в начале каждой задачи заблокирована и открывается после первой ошибки. Ресурса здоровья нет: ребёнок ошибается сколько нужно и учится. Звёзды трёх цветов копятся за задачи каждого типа; замок открывается при наборе всех трёх. Сундук с предметом — каждые несколько задач." }));
  var tbl = E("div", { class: "scr-stats" });
  [["Ходов", s.moves], ["Безопасных", s.safe], ["Зевков", s.blunders],
   ["Точность", acc + "%"], ["Подсказок", s.hint], ["Взятий", s.captures],
   ["Съедено огров", st.eaten], ["Звёзд", totalStars()],
   ["Сундуков", st.chests], ["Замков", st.castlesDone],
   ["Принцесс", st.princesses.length], ["Время", util.fmtTime(s.timeSec)],
   ["Сессий", s.sessions]].forEach(function (r) {
    var cell = E("div", { class: "scr-stat" });
    cell.appendChild(E("b", { text: String(r[1]) }));
    cell.appendChild(E("span", { text: r[0] }));
    tbl.appendChild(cell);
  });
  w.appendChild(tbl);
  w.appendChild(E("h3", { text: "Что тренирует каждая тропа" }));
  U.modes.list.forEach(function (m) {
    w.appendChild(E("p", { class: "scr-note", text: m.title + ". " + m.goal + " " + U.modes.ogreGoal(m.id) }));
  });
  w.appendChild(perfBlock());
  if (U.bench && U.bench.mountPanel) U.bench.mountPanel(w);
  var reset = E("button", { class: "btn danger", type: "button", text: "Сбросить прогресс" });
  var armed = false;
  on(reset, "click", function () {
    if (!armed) { armed = true; reset.textContent = "Точно стереть всё?"; return; }
    U.save.reset();
    armed = false;
    reset.textContent = "Сбросить прогресс";
    U.wardrobe.refreshAll();
    if (gameHeroApi) gameHeroApi.refresh();
    updateHud();
    show("parents");
    toast("Прогресс сброшен");
  });
  w.appendChild(reset);
  if (!U.save.available()) {
    w.appendChild(E("p", { class: "scr-note", text: "Браузер запретил localStorage — прогресс живёт только до закрытия вкладки." }));
  }
  return { el: w };
}

function wrapApi(fn) {
  var host = E("div", { class: "scr-host" });
  var api = fn(host);
  return {
    el: host,
    destroy: function () { if (api && api.destroy) api.destroy(); }
  };
}

/* ---------- Навигация ---------- */
function leaveGameTime() {
  if (currentId === "game" && gameT0) {
    var sec = Math.round((util.now() - gameT0) / 1000);
    gameT0 = 0;
    if (sec > 0) U.save.update(function (s) { s.stats.timeSec += sec; });
  }
}
function show(id) {
  leaveGameTime();
  if (currentApi && currentApi.destroy) currentApi.destroy();
  currentApi = null;
  util.offAll();
  screenEl.textContent = "";
  currentId = id;
  if (id === "game") {
    if (!gameMounted) {
      U.game.mount(gameHost);
      gameMounted = true;
    }
    screenEl.appendChild(gameHost);
    ensureGameHero();
    gameT0 = util.now();
    var st = U.save.state;
    if (!U.game.state().task) {
      U.game.start(st.currentMode, st.modes[st.currentMode].level, null);
    }
  } else {
    var made;
    if (id === "modes") made = scrModes();
    else if (id === "wardrobe") made = wrapApi(U.wardrobe.mountScreen);
    else if (id === "achievements") made = wrapApi(U.achievements.mountScreen);
    else if (id === "castle") made = scrCastle();
    else if (id === "parents") made = scrParents();
    else made = scrTitle();
    screenEl.appendChild(made.el);
    currentApi = made;
  }
  syncBarGame();
  updateHud();
  window.scrollTo(0, 0);
}
function init(root) {
  if (app) return;
  app = root;
  gameHost = E("div", { class: "scr-gamehost" });
  buildShell();
  if (U.pool && U.pool.init) U.pool.init();
  U.game.setHooks({
    solved: function () { updateHud(); },
    blunder: function () { updateHud(); }
  });
  U.achievements.setOnUnlock(function (a) {
    toast("Награда: " + a.title + (a.tierName ? " — " + a.tierName + "!" : "!"));
    updateHud();
    if (gameHeroApi) gameHeroApi.refresh();
  });
  show(U.save.state.stats.moves ? "modes" : "title");
}
U.screens = {
  init: init,
  show: show,
  toast: toast,
  placeGameHud: placeGameHud,
  current: function () { return currentId; }
};
})();
