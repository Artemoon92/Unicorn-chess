/* ============================================================
   screens.js — оболочка и экраны (блок F + блок G + блок H, 0.8.0).
   0.8.0 (раунд 0.8, блок H — рейтинг и звания): в шапке новый чип
   «иконка звания + число общего рейтинга» (перед звёздами), на
   титуле крупный значок с числом и полным названием звания, в
   «Родителям» — панель рейтинга: общий, звание, рейтинг и
   подобранный уровень каждой тропы, рейтинг текущей задачи,
   таблица наград/штрафов по уровням и лестница званий. Общий
   рейтинг = среднее трёх базовых троп (эксперт своего не имеет).
   Звание считается от текущего числа и может понизиться.
   Карточка эксперта в меню троп больше не показывает свой
   устаревший уровень: уровень берётся из выпавшей тропы, старт
   задачи идёт без явного уровня (его подбирает рейтинг).
   0.6.3 (визуал, карта сеткой + без принцесс): карта замков —
   адаптивная сетка карточек в несколько рядов (без горизонтальной
   прокрутки и без налезания на соседние регионы); карточка =
   арт-открытка (векторная страховка) + имя + статус/пороги;
   текущий замок в золотой пунктирной рамке. Принцессы убраны
   из игры: нет ряда принцесс, статистики «Принцесс», push в
   rescueEligible; спасение замков и прогресс сохраняются.
   0.6.2 (визуал): открытки со светлым паспарту, выше холма-фона.
   0.6.1 (визуал, арты замков): открытки img/castles/<region>.png.
   0.6.0 (Э5 + блок C): пункт «4»; id/name/aria-labelledby списков.
   0.5.0 (чистка E): убрана пустышка gameMood и подмигивание.
   Запасная векторная сцена (sceneSvg/catGlyph) — страховка.
   0.4.17: панель «Замер скорости» (bench.js).
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util, E = util.el, S = util.svg, on = util.on;
var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
    LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4";
var CASTLE_STYLES = {
  forest:   { wall: "#F3FFF4", roof: "#4CAF6D" },
  sea:      { wall: "#FFFFFF", roof: "#4ECDC4" },
  mountain: { wall: "#F3E7FF", roof: "#A78BFA" },
  snow:     { wall: "#FFFFFF", roof: "#C6D0E0" },
  lava:     { wall: "#5A4470", roof: "#F06292" },
  flower:   { wall: "#FFF0F5", roof: "#F06292" },
  candy:    { wall: "#FFFDF7", roof: "#EFA93B" }
};
var app = null, screenEl = null, hudStars = null, hudStarEls = {}, navBtns = {};
var hudRating = null, hudRatingIcon = null, hudRatingNum = null, hudRatingShort = null;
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

/* ---------- Рейтинг мастерства (блок H, 0.8) ----------
   Общий = среднее трёх базовых троп. Звание — от текущего числа,
   без поблажек: просел рейтинг — звание ниже. Ничего не запирает. */
function ratingOf(id) {
  var r = U.save.state.rating || {};
  var v = r[id];
  return (typeof v === "number" && isFinite(v)) ? v : CFG.RATING_START;
}
function ratingOverall() {
  var sum = 0;
  CFG.RATING_MODES.forEach(function (id) { sum += ratingOf(id); });
  return Math.round(sum / CFG.RATING_MODES.length);
}
function ratingTitle(r) {
  var list = CFG.RATING_TITLES, t = list[0];
  for (var i = 0; i < list.length; i++) if (r >= list[i].at) t = list[i];
  return t;
}
function ratingNext(r) {
  var list = CFG.RATING_TITLES;
  for (var i = 0; i < list.length; i++) if (r < list[i].at) return list[i];
  return null;
}
/* Значок звания: пешка/конь с цифрой разряда, звезда, корона,
   корона со звездой, единорог. Стиль как у прочих значков. */
function ratingIconSvg(t, big) {
  var s = S("svg", {
    class: "scr-rating-svg" + (big ? " scr-rating-big" : ""),
    viewBox: "0 0 40 40", "aria-hidden": "true"
  });
  var g = S("g");
  s.appendChild(g);
  function a(tag, at) { g.appendChild(S(tag, at)); }
  var icon = t.icon;
  if (icon === "pawn") {
    g.setAttribute("transform", "translate(-2,-1) scale(0.9)");
    a("circle", { cx: 20, cy: 13, r: 6, fill: CREAM, stroke: INK, "stroke-width": 2.5 });
    a("path", { d: "M14,20 C14,26 11,29 9,32 L31,32 C29,29 26,26 26,20 Z", fill: CREAM, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    a("rect", { x: 7, y: 32, width: 26, height: 5, rx: 2, fill: LAV, stroke: INK, "stroke-width": 2.5 });
  } else if (icon === "knight") {
    g.setAttribute("transform", "translate(-2,-1) scale(0.9)");
    a("path", { d: "M13,33 C13,24 15,20 19,17 L17,12 L22,13 L26,9 C31,13 32,20 31,26 C30,30 28,32 28,33 Z", fill: CREAM, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    a("circle", { cx: 25, cy: 17, r: 1.6, fill: INK });
    a("rect", { x: 9, y: 33, width: 24, height: 4, rx: 2, fill: LAV, stroke: INK, "stroke-width": 2.5 });
  } else if (icon === "star") {
    a("path", { d: "M20,5 L25,16 L37,17 L28,25 L31,36 L20,30 L9,36 L12,25 L3,17 L15,16 Z", fill: GOLD, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
  } else if (icon === "crown" || icon === "crownstar") {
    a("path", { d: "M6,30 L9,15 L15,22 L20,11 L25,22 L31,15 L34,30 Z", fill: GOLD, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    a("rect", { x: 6, y: 30, width: 28, height: 6, rx: 2, fill: LAV, stroke: INK, "stroke-width": 2.5 });
    if (icon === "crownstar") {
      a("path", { d: "M20,1 L22,5 L26,6 L23,9 L24,13 L20,11 L16,13 L17,9 L14,6 L18,5 Z", fill: TURQ, stroke: INK, "stroke-width": 1.8, "stroke-linejoin": "round" });
    }
  } else {
    g.appendChild(catGlyph(20, 26, 11));
  }
  if (t.num) {
    s.appendChild(S("circle", { cx: 32, cy: 32, r: 7.5, fill: LAVD, stroke: INK, "stroke-width": 2 }));
    var tx = S("text", {
      x: 32, y: 36, "text-anchor": "middle",
      "font-size": "11", "font-weight": "700", fill: CREAM
    });
    tx.textContent = String(t.num);
    s.appendChild(tx);
  }
  return s;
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
  var img = E("img", { class: "scr-scene", alt: "Единорого-кот встречает огра с шахматной доской у замка" });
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

/* ---------- Арт карточки замка (открытка + векторная страховка) ---------- */
function castleArtSvg(rg, st, rescued) {
  var s = S("svg", { class: "scr-ccard-svg", viewBox: "0 0 140 140" });
  function ga(p, t, at) { p.appendChild(S(t, at)); }
  var vb = S("g"); s.appendChild(vb);
  ga(vb, "rect", { x: 0, y: 0, width: 140, height: 140, fill: rg.sky });
  ga(vb, "path", { d: "M0,110 Q70,96 140,110 L140,140 L0,140 Z", fill: rg.ground });
  var cx = 70, BASE = 110;
  ga(vb, "rect", { x: cx - 30, y: BASE - 48, width: 10, height: 48, rx: 2, fill: st.wall, stroke: INK, "stroke-width": 2 });
  ga(vb, "path", { d: "M" + (cx - 33) + "," + (BASE - 48) + " L" + (cx - 25) + "," + (BASE - 63) + " L" + (cx - 17) + "," + (BASE - 48) + " Z", fill: st.roof, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" });
  ga(vb, "rect", { x: cx + 20, y: BASE - 48, width: 10, height: 48, rx: 2, fill: st.wall, stroke: INK, "stroke-width": 2 });
  ga(vb, "path", { d: "M" + (cx + 17) + "," + (BASE - 48) + " L" + (cx + 25) + "," + (BASE - 63) + " L" + (cx + 33) + "," + (BASE - 48) + " Z", fill: st.roof, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" });
  ga(vb, "rect", { x: cx - 19, y: BASE - 66, width: 38, height: 66, rx: 3, fill: st.wall, stroke: INK, "stroke-width": 2.5 });
  ga(vb, "path", { d: "M" + (cx - 25) + "," + (BASE - 66) + " L" + cx + "," + (BASE - 102) + " L" + (cx + 25) + "," + (BASE - 66) + " Z", fill: st.roof, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
  ga(vb, "path", { d: "M" + cx + "," + (BASE - 102) + " L" + cx + "," + (BASE - 116), stroke: INK, "stroke-width": 2.5, "stroke-linecap": "round" });
  ga(vb, "path", { d: "M" + cx + "," + (BASE - 116) + " L" + (cx + 12) + "," + (BASE - 111) + " L" + cx + "," + (BASE - 106) + " Z", fill: rescued ? TURQ : rg.accent, stroke: INK, "stroke-width": 1.5 });
  ga(vb, "path", { d: "M" + (cx - 7) + "," + (BASE - 27) + " L" + (cx - 7) + "," + (BASE - 41) + " A7,7 0 0 1 " + (cx + 7) + "," + (BASE - 41) + " L" + (cx + 7) + "," + (BASE - 27) + " Z", fill: LAVD, stroke: INK, "stroke-width": 2 });
  ga(vb, "path", { d: "M" + (cx - 7) + "," + BASE + " L" + (cx - 7) + "," + (BASE - 11) + " A7,7 0 0 1 " + (cx + 7) + "," + (BASE - 11) + " L" + (cx + 7) + "," + BASE + " Z", fill: LAVD, stroke: INK, "stroke-width": 2 });
  var cid = "ccclip" + (++mapClipSeq);
  var cp = S("clipPath", { id: cid });
  cp.appendChild(S("rect", { x: 0, y: 0, width: 140, height: 140, rx: 10 }));
  s.appendChild(cp);
  var im = S("image", { x: 0, y: 0, width: 140, height: 140, href: "img/castles/" + rg.id + ".png", preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#" + cid + ")", visibility: "hidden" });
  s.appendChild(im);
  im.addEventListener("load", function () { vb.setAttribute("visibility", "hidden"); im.setAttribute("visibility", "visible"); });
  im.addEventListener("error", function () { im.setAttribute("visibility", "hidden"); vb.setAttribute("visibility", "visible"); });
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
  if (hudRating) {
    var r = ratingOverall(), t = ratingTitle(r);
    hudRatingNum.textContent = String(r);
    if (hudRating.dataset.title !== t.id) {
      hudRating.dataset.title = t.id;
      hudRatingIcon.textContent = "";
      hudRatingIcon.appendChild(ratingIconSvg(t, false));
      hudRatingShort.textContent = t.short;
      hudRating.title = t.name + " · рейтинг " + r;
      hudRating.setAttribute("aria-label", "Рейтинг " + r + ", звание " + t.name);
    }
  }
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
  /* 0.8: чип рейтинга — иконка звания + число, слева от звёзд. */
  hudRating = E("span", { class: "scr-rating-chip" });
  hudRatingIcon = E("span", { class: "scr-rating-icon" });
  hudRatingNum = E("span", { class: "scr-rating-num", text: String(CFG.RATING_START) });
  hudRatingShort = E("span", { class: "scr-rating-short", text: "" });
  hudRating.appendChild(hudRatingIcon);
  hudRating.appendChild(hudRatingNum);
  hudRating.appendChild(hudRatingShort);
  starsSlot.appendChild(hudRating);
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
  /* 0.8: крупный значок звания с числом и названием. */
  var r = ratingOverall(), t = ratingTitle(r);
  var badge = E("div", { class: "scr-title-rating" });
  badge.appendChild(ratingIconSvg(t, true));
  var col = E("div", { class: "scr-title-rating-text" });
  col.appendChild(E("div", { class: "scr-title-rating-num", text: String(r) }));
  col.appendChild(E("div", { class: "scr-title-rating-name", text: t.name }));
  badge.appendChild(col);
  w.appendChild(badge);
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
    if (open && m.id === "expert") {
      /* 0.8: своего уровня у эксперта нет — берётся из выпавшей тропы. */
      meta = "уровень по выпавшей тропе · решено " + md.solved;
    } else if (open) {
      meta = "уровень " + md.level + " · решено " + md.solved + " · рейтинг " + ratingOf(m.id);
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
      var hadTask = !!U.game.state().task;
      U.save.update(function (s) { s.currentMode = m.id; });
      show("game");
      /* 0.8: уровень не передаём — его подбирает рейтинг тропы. */
      if (hadTask) U.game.start(m.id, null, null);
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
  trail.appendChild(E("span", { class: "scr-trail-label", text: "до сундука " + left + " " + util.plural(left, "шаг", "шага", "шагов") }));
  w.appendChild(trail);
  return { el: w };
}
/* Карта замков: сетка карточек в несколько рядов (без принцесс). */
function scrCastle() {
  var st = U.save.state;
  var just = rescueEligible();
  var justIds = just.map(function (c) { return c.id; });
  var w = E("div", { class: "scr-castle" });
  var head = E("div", { class: "scr-castle-head" });
  head.appendChild(E("h2", { text: "Карта замков" }));
  head.appendChild(E("div", { class: "scr-castle-chip", text: "Замков: " + st.castlesDone + " из " + CFG.CASTLES.length }));
  ["red", "blue", "green"].forEach(function (color) {
    head.appendChild(E("div", { class: "scr-castle-chip star-" + color, text: "★ " + (st.stars[color] || 0) }));
  });
  w.appendChild(head);
  var grid = E("div", { class: "scr-castlegrid" });
  var done = st.castlesDone;
  CFG.CASTLES.forEach(function (c, i) {
    var rg = CFG.CASTLE_REGIONS[i];
    var rescued = i < done, next = i === done;
    var card = E("div", {
      class: "scr-ccard" + (rescued ? " rescued" : "") + (next ? " next" : "") +
        (!rescued && !next ? " locked" : "") + (justIds.indexOf(c.id) >= 0 ? " map-pop" : "")
    });
    var art = E("div", { class: "scr-ccard-art" });
    art.appendChild(castleArtSvg(rg, CASTLE_STYLES[rg.id], rescued));
    card.appendChild(art);
    card.appendChild(E("div", { class: "scr-ccard-name", text: rg.name }));
    var status = E("div", { class: "scr-ccard-status" });
    if (rescued) status.appendChild(E("span", { class: "scr-ccard-chip done", text: "спасён" }));
    else if (next) status.appendChild(E("span", { class: "scr-ccard-chip next", text: "текущий" }));
    if (!rescued) {
      ["red", "blue", "green"].forEach(function (color) {
        status.appendChild(E("span", { class: "scr-ccard-chip star-" + color, text: String(c.need[color]) }));
      });
    }
    card.appendChild(status);
    grid.appendChild(card);
  });
  w.appendChild(grid);
  if (just.length) {
    U.audio.play("fanfare");
    U.fx.confetti();
    just.forEach(function (c) { toast("Замок спасён: " + c.name + "!"); });
    if (U.achievements) U.achievements.track();
    updateHud();
  }
  return { el: w };
}

/* ---------- Панель рейтинга для родителей (блок H, 0.8) ---------- */
function ratingBlock() {
  var st = U.save.state;
  var r = ratingOverall(), t = ratingTitle(r), nx = ratingNext(r);
  var box = E("div", { class: "scr-perf scr-rt" });
  box.appendChild(E("h3", { text: "Рейтинг мастерства" }));
  box.appendChild(E("p", { class: "scr-note", text: "Свой рейтинг у каждой тропы, общий — среднее трёх. Очки только за решение с первой или второй попытки без подсказки: первая попытка — полная награда по уровню, вторая — три четверти. После подсказки и после второй ошибки очков нет. Штраф один раз за задачу — за второй зевок, если подсказка не взята; чем выше уровень, тем меньше штраф. Ниже " + CFG.RATING_FLOOR + " рейтинг не падает. Эксперт своего рейтинга не имеет: он даёт очки выпавшей тропе с множителем " + CFG.RATING_EXPERT_TRY1 + " с первой попытки и " + CFG.RATING_EXPERT_TRY2 + " со второй. Уровень задачи подбирается по рейтингу тропы. Рейтинг ничего не запирает: звёзды, сундуки, замки и эксперт живут как раньше." }));
  var grid = E("div", { class: "scr-stats" });
  function cell(val, label) {
    var c = E("div", { class: "scr-stat" });
    c.appendChild(E("b", { text: String(val) }));
    c.appendChild(E("span", { text: label }));
    grid.appendChild(c);
  }
  cell(r, "Общий рейтинг");
  cell(t.short, "Звание");
  CFG.RATING_MODES.forEach(function (id) {
    cell(ratingOf(id), U.modes.get(id).kid + " · уровень " + st.modes[id].level);
  });
  box.appendChild(grid);
  box.appendChild(E("p", { class: "scr-note", text: nx
    ? "До звания «" + nx.name + "» осталось " + (nx.at - r) + " " + util.plural(nx.at - r, "очко", "очка", "очков") + "."
    : "Высшее звание получено." }));
  var task = (U.game && U.game.state) ? U.game.state().task : null;
  if (task) {
    var lv = util.clamp(task.level, 1, CFG.LEVELS_PER_MODE);
    box.appendChild(E("p", { class: "scr-note", text: "Текущая задача: " + U.modes.get(task.baseMode || task.mode).kid +
      ", уровень " + lv + ", скрытый рейтинг задачи " + CFG.RATING_TASK_LADDER[lv - 1] +
      ", награда с первой попытки " + CFG.RATING_REWARD[lv - 1] + ", штраф " + CFG.RATING_PENALTY[lv - 1] + "." }));
  }
  var tbl = E("table", { class: "scr-rt-table" });
  var thead = E("thead");
  var htr = E("tr");
  ["Уровень", "Рейтинг задачи", "Награда с 1-й", "Со 2-й", "Штраф"].forEach(function (h) {
    htr.appendChild(E("th", { text: h }));
  });
  thead.appendChild(htr);
  tbl.appendChild(thead);
  var tbody = E("tbody");
  for (var lv = 1; lv <= CFG.LEVELS_PER_MODE; lv++) {
    var tr = E("tr");
    var gain = CFG.RATING_REWARD[lv - 1];
    [String(lv), String(CFG.RATING_TASK_LADDER[lv - 1]), "+" + gain,
     "+" + Math.round(gain * CFG.RATING_TRY2), "−" + CFG.RATING_PENALTY[lv - 1]].forEach(function (v) {
      tr.appendChild(E("td", { text: v }));
    });
    tbody.appendChild(tr);
  }
  tbl.appendChild(tbody);
  box.appendChild(tbl);
  box.appendChild(E("div", { class: "scr-perf-label", text: "Звания и пороги" }));
  CFG.RATING_TITLES.forEach(function (ti) {
    var row = E("div", { class: "scr-perf-row scr-rt-titlerow" + (ti.id === t.id ? " scr-rt-now" : "") });
    row.appendChild(ratingIconSvg(ti, false));
    row.appendChild(E("span", { class: "scr-rt-name", text: ti.name }));
    row.appendChild(E("span", { class: "scr-rt-at", text: "от " + ti.at }));
    box.appendChild(row);
  });
  return box;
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
   ["Время", util.fmtTime(s.timeSec)],
   ["Сессий", s.sessions]].forEach(function (r) {
    var cell = E("div", { class: "scr-stat" });
    cell.appendChild(E("b", { text: String(r[1]) }));
    cell.appendChild(E("span", { text: r[0] }));
    tbl.appendChild(cell);
  });
  w.appendChild(tbl);
  w.appendChild(ratingBlock());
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
      /* 0.8: уровень не передаём — его подбирает рейтинг тропы. */
      U.game.start(st.currentMode, null, null);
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