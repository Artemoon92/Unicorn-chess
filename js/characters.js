/* ============================================================
   characters.js — единый дом рисунков персонажей. Блок A.
   Подключается сразу после util.js: wardrobe и игровой экран
   берут отсюда и кота, и огра. Метка файла 0.4.1.

   Кот: холст 200×210 и все опорные точки (лапы, уши, хвост,
   шея) сохранены один в один — украшения и рамки сундука не
   едут. Лица: покой, радость, грусть, подмигивание, шаг.
   Переключение лиц — здесь, одним голосом (через setMood).

   Огр: зелёная голова-груша с ушами-трубочками, большие глаза
   с карими зрачками, зубастая ухмылка, тёмные пятна, маленькое
   тельце. В покое НЕПОДВИЖЕН. Лица: покой (ухмылка с картинки),
   хохот, злость, усмешка. Движение reactions задаёт CSS later
   по data-mood; сами лица переключает setMood, без таймеров.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el;
  var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
      LAV = "#A78BFA", TURQ = "#4ECDC4", ROSED = "#F06292";
  var OGRE = "#8CBF3F", OGRE_D = "#5E8C2A", OGRE_L = "#A9D465",
      MOUTH = "#8C2733", BROWN = "#6B4423", HOLE = "#40521F";

  var OGRE_VIEW = "0 0 200 240";      /* весь огр с тельцем */
  var OGRE_HEAD_VIEW = "12 10 176 156"; /* только голова: значок */

  function add(g, tag, a) { var n = S(tag, a); g.appendChild(n); return n; }
  function P(g, d, fill, sw, extra) {
    var a = { d: d, fill: fill || "none", stroke: INK,
      "stroke-width": sw == null ? 2.5 : sw,
      "stroke-linejoin": "round", "stroke-linecap": "round" };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    return add(g, "path", a);
  }
  function L(g, d, stroke, sw, extra) {
    var a = { d: d, fill: "none", stroke: stroke, "stroke-width": sw || 2.5,
      "stroke-linecap": "round", "stroke-linejoin": "round" };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    return add(g, "path", a);
  }
  function CIR(g, cx, cy, r, fill, sw) {
    return add(g, "circle", { cx: cx, cy: cy, r: r, fill: fill,
      stroke: INK, "stroke-width": sw == null ? 2 : sw });
  }

  /* ============================================================
     КОТ. Слои создаются в порядке CFG.DECO_LAYERS, тело — один
     раз, украшения wardrobe рисует поверх своих слоёв.
     ============================================================ */
  function mascotSvg() {
    var svg = S("svg", { class: "wrd-svg", viewBox: "0 0 200 210" });
    var layers = {};
    CFG.DECO_LAYERS.forEach(function (name) {
      layers[name] = add(svg, "g", { class: "wrd-layer wrd-l-" + name });
    });
    var body = layers.body;
    function a2(tag, at) { return add(body, tag, at); }

    a2("ellipse", { cx: 100, cy: 198, rx: 54, ry: 8, fill: INK, opacity: .12 });
    /* хвост — часть тела; украшения хвоста рисуются последним слоем */
    a2("path", { d: "M142,150 C168,148 178,128 168,112 C162,103 151,106 149,115", fill: "none", stroke: LAV, "stroke-width": 11, "stroke-linecap": "round" });
    a2("circle", { cx: 168, cy: 112, r: 8, fill: ROSE, stroke: INK, "stroke-width": 2.5 });
    a2("ellipse", { cx: 100, cy: 152, rx: 46, ry: 40, fill: CREAM, stroke: INK, "stroke-width": 3 });
    a2("ellipse", { cx: 100, cy: 162, rx: 26, ry: 22, fill: "#FFFFFF", opacity: .75 });
    [[70, 186, 15, 9], [130, 186, 15, 9], [88, 184, 9, 12]].forEach(function (p) {
      a2("ellipse", { cx: p[0], cy: p[1], rx: p[2], ry: p[3], fill: CREAM, stroke: INK, "stroke-width": 3 });
    });
    a2("ellipse", { class: "wrd-paw-r", cx: 112, cy: 184, rx: 9, ry: 12, fill: CREAM, stroke: INK, "stroke-width": 3 });
    var walk = add(body, "g", { class: "wrd-walk", style: "display:none" });
    add(walk, "ellipse", { cx: 121, cy: 171, rx: 9, ry: 12, transform: "rotate(-28 121 171)", fill: CREAM, stroke: INK, "stroke-width": 3 });
    add(walk, "path", { d: "M36,146 Q28,150 30,158 M42,160 Q34,164 36,172", fill: "none", stroke: LAV, "stroke-width": 3, "stroke-linecap": "round", opacity: .7 });
    a2("path", { d: "M64,72 L56,24 L88,54 Q74,60 64,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    a2("path", { d: "M136,72 L144,24 L112,54 Q126,60 136,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    a2("path", { d: "M63,50 L60,33 L75,45 Q68,48 63,50 Z", fill: ROSE });
    a2("path", { d: "M137,50 L140,33 L125,45 Q132,48 137,50 Z", fill: ROSE });
    a2("circle", { cx: 100, cy: 92, r: 44, fill: CREAM, stroke: INK, "stroke-width": 3 });
    a2("path", { d: "M92,50 L100,12 L108,50 Q100,56 92,50 Z", fill: GOLD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    a2("path", { d: "M96,30 L104,27 M98,21 L102,19", stroke: "#EFA93B", "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" });
    a2("path", { d: "M56,96 L72,99 M56,108 L72,105 M144,96 L128,99 M144,108 L128,105", stroke: INK, "stroke-width": 2, opacity: .55, "stroke-linecap": "round", fill: "none" });
    a2("circle", { cx: 72, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    a2("circle", { cx: 128, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    a2("path", { d: "M96,101 Q100,98 104,101 Q100,107 96,101 Z", fill: ROSED });

    var faces = {};
    faces.idle = add(body, "g", { class: "wrd-face-idle" });
    [[82, 90], [118, 90]].forEach(function (e) {
      add(faces.idle, "circle", { cx: e[0], cy: e[1], r: 7, fill: INK });
      add(faces.idle, "circle", { cx: e[0] + 2.5, cy: e[1] - 2.5, r: 2.4, fill: "#fff" });
    });
    add(faces.idle, "path", { d: "M100,106 Q96,112 90,109 M100,106 Q104,112 110,109", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });

    faces.joy = add(body, "g", { class: "wrd-face-joy", style: "display:none" });
    add(faces.joy, "path", { d: "M74,90 Q82,82 90,90 M110,90 Q118,82 126,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.joy, "path", { d: "M88,104 A12,11 0 0 0 112,104 Z", fill: ROSED, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    add(faces.joy, "ellipse", { cx: 100, cy: 111, rx: 6, ry: 4, fill: ROSE });

    faces.sad = add(body, "g", { class: "wrd-face-sad", style: "display:none" });
    add(faces.sad, "path", { d: "M74,92 Q82,98 90,92 M110,92 Q118,98 126,92", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.sad, "path", { d: "M70,84 L88,78 M130,84 L112,78", stroke: INK, "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" });
    add(faces.sad, "path", { d: "M92,114 Q100,107 108,114", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });
    add(faces.sad, "path", { d: "M76,100 Q70,109 76,113 Q82,109 76,100 Z", fill: "#9BE8F5", stroke: TURQ, "stroke-width": 2 });

    faces.wink = add(body, "g", { class: "wrd-face-wink", style: "display:none" });
    add(faces.wink, "circle", { cx: 82, cy: 90, r: 7, fill: INK });
    add(faces.wink, "circle", { cx: 84.5, cy: 87.5, r: 2.4, fill: "#fff" });
    add(faces.wink, "path", { d: "M110,90 Q118,96 126,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.wink, "path", { d: "M110,78 Q118,74 126,78", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });
    add(faces.wink, "path", { d: "M92,106 Q100,112 110,106", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });

    return { svg: svg, layers: layers, faces: faces, walk: walk,
             pawR: body.querySelector(".wrd-paw-r") };
  }

  /* Один голос настроения кота: лица и шаг переключаются здесь,
     CSS отвечает только за движение (дыхание, прыжки). */
  function setMascotMood(hero, m) {
    var name = (m === "walk") ? "idle" : (hero.faces[m] ? m : "idle");
    Object.keys(hero.faces).forEach(function (k) {
      hero.faces[k].style.display = (k === name) ? "" : "none";
    });
    var walking = (m === "walk");
    hero.walk.style.display = walking ? "" : "none";
    if (hero.pawR) hero.pawR.style.display = walking ? "none" : "";
  }

  /* ============================================================
     ОГР. Голова-груша, уши-трубочки, карие зрачки, зубастая
     ухмылка, тёмные пятна, маленькое тельце. Покой неподвижен.
     ============================================================ */
  function tooth(g, x, y, w, h, rot) {
    return add(g, "rect", { x: x, y: y, width: w, height: h, rx: 2,
      fill: CREAM, stroke: INK, "stroke-width": 2,
      transform: "rotate(" + (rot || 0) + " " + (x + w / 2) + " " + (y + h / 2) + ")" });
  }

  function ogreSvg() {
    var svg = S("svg", { class: "ogre-svg", viewBox: OGRE_VIEW });

    /* тельце: туловище, ручки, ножки — прячется в значке */
    var body = add(svg, "g", { class: "ogre-body" });
    add(body, "ellipse", { cx: 100, cy: 224, rx: 44, ry: 7, fill: INK, opacity: .12 });
    P(body, "M78,150 C70,168 68,184 72,198 L128,198 C132,184 130,168 122,150 Z", OGRE, 3);
    add(body, "ellipse", { cx: 100, cy: 178, rx: 16, ry: 14, fill: OGRE_L, opacity: .8 });
    P(body, "M76,158 C64,164 56,172 54,182 C54,190 62,192 68,188 C74,184 78,174 80,166 Z", OGRE, 3);
    P(body, "M124,158 C136,164 144,172 146,182 C146,190 138,192 132,188 C126,184 122,174 120,166 Z", OGRE, 3);
    P(body, "M84,198 L84,212 C84,218 96,218 96,212 L96,198 Z", OGRE, 3);
    P(body, "M104,198 L104,212 C104,218 116,218 116,212 L116,198 Z", OGRE, 3);
    add(body, "ellipse", { cx: 88, cy: 216, rx: 12, ry: 6, fill: OGRE, stroke: INK, "stroke-width": 3 });
    add(body, "ellipse", { cx: 112, cy: 216, rx: 12, ry: 6, fill: OGRE, stroke: INK, "stroke-width": 3 });

    var head = add(svg, "g", { class: "ogre-head" });
    /* уши-трубочки позади головы */
    P(head, "M58,58 C44,50 34,46 26,50 C18,54 18,66 26,70 C34,74 46,70 58,68 Z", OGRE, 3);
    P(head, "M142,58 C156,50 166,46 174,50 C182,54 182,66 174,70 C166,74 154,70 142,68 Z", OGRE, 3);
    add(head, "ellipse", { cx: 26, cy: 60, rx: 6, ry: 7, fill: HOLE, stroke: INK, "stroke-width": 2 });
    add(head, "ellipse", { cx: 174, cy: 60, rx: 6, ry: 7, fill: HOLE, stroke: INK, "stroke-width": 2 });
    /* голова-груша */
    P(head, "M100,16 C74,16 60,40 56,68 C52,92 44,104 44,122 C44,146 70,158 100,158 C130,158 156,146 156,122 C156,104 148,92 144,68 C140,40 126,16 100,16 Z", OGRE, 3);
    /* тёмные пятна */
    add(head, "path", { d: "M104,30 C112,34 112,44 106,50 C100,44 98,36 104,30 Z", fill: OGRE_D, opacity: .95 });
    add(head, "path", { d: "M98,44 C94,56 94,66 98,74 C102,66 102,56 100,44 Z", fill: OGRE_D, opacity: .95 });
    add(head, "path", { d: "M62,116 C70,112 76,118 72,126 C64,128 58,122 62,116 Z", fill: OGRE_D, opacity: .95 });
    add(head, "path", { d: "M132,104 C140,100 146,106 142,114 C134,116 128,110 132,104 Z", fill: OGRE_D, opacity: .95 });
    /* глаза: белые, карие зрачки */
    var eyes = add(head, "g", { class: "ogre-eyes" });
    add(eyes, "ellipse", { cx: 78, cy: 64, rx: 13, ry: 15, fill: "#FFFFFF", stroke: INK, "stroke-width": 2.5 });
    add(eyes, "ellipse", { cx: 122, cy: 64, rx: 13, ry: 15, fill: "#FFFFFF", stroke: INK, "stroke-width": 2.5 });
    add(eyes, "circle", { cx: 80, cy: 66, r: 4.5, fill: BROWN });
    add(eyes, "circle", { cx: 120, cy: 66, r: 4.5, fill: BROWN });
    add(eyes, "circle", { cx: 81.5, cy: 64.5, r: 1.4, fill: "#fff" });
    add(eyes, "circle", { cx: 121.5, cy: 64.5, r: 1.4, fill: "#fff" });

    var faces = {};
    /* покой: зубастая ухмылка как на картинке, ни одного движения */
    faces.idle = add(head, "g", { class: "ogre-face ogre-face-idle" });
    P(faces.idle, "M58,102 C74,96 126,96 142,102 C146,120 132,138 100,138 C68,138 54,120 58,102 Z", MOUTH, 3);
    [[60, 99, 12, 14, -4], [74, 98, 12, 16, 3], [88, 98, 12, 13, -2],
     [102, 98, 12, 16, 2], [116, 99, 12, 13, -3], [130, 100, 11, 14, 4]].forEach(function (t) {
      tooth(faces.idle, t[0], t[1], t[2], t[3], t[4]);
    });
    [[66, 126, 12, 12, 3], [82, 124, 12, 14, -3], [98, 125, 12, 13, 2],
     [114, 124, 12, 14, -2], [128, 126, 11, 12, 4]].forEach(function (t) {
      tooth(faces.idle, t[0], t[1], t[2], t[3], t[4]);
    });

    /* хохот: рот шире, глаза зажмурены */
    faces.laugh = add(head, "g", { class: "ogre-face ogre-face-laugh", style: "display:none" });
    P(faces.laugh, "M56,100 C74,92 126,92 144,100 C150,124 134,150 100,150 C66,150 50,124 56,100 Z", MOUTH, 3);
    [[58, 97, 13, 16, -5], [73, 95, 13, 18, 3], [88, 95, 13, 15, -2],
     [103, 95, 13, 18, 2], [118, 96, 13, 15, -3], [132, 98, 12, 16, 5]].forEach(function (t) {
      tooth(faces.laugh, t[0], t[1], t[2], t[3], t[4]);
    });
    [[64, 136, 13, 14, 4], [81, 134, 13, 16, -3], [98, 135, 13, 15, 2],
     [115, 134, 13, 16, -2], [130, 136, 12, 14, 4]].forEach(function (t) {
      tooth(faces.laugh, t[0], t[1], t[2], t[3], t[4]);
    });
    add(faces.laugh, "ellipse", { cx: 78, cy: 64, rx: 14, ry: 16, fill: OGRE });
    add(faces.laugh, "ellipse", { cx: 122, cy: 64, rx: 14, ry: 16, fill: OGRE });
    L(faces.laugh, "M66,64 Q78,56 90,64 M110,64 Q122,56 134,64", INK, 3.5);

    /* злость: брови домиком, оскал со стиснутыми зубами */
    faces.angry = add(head, "g", { class: "ogre-face ogre-face-angry", style: "display:none" });
    add(faces.angry, "path", { d: "M64,48 L92,58 L92,50 L64,42 Z", fill: OGRE_D });
    add(faces.angry, "path", { d: "M136,48 L108,58 L108,50 L136,42 Z", fill: OGRE_D });
    L(faces.angry, "M64,50 L92,60 M136,50 L108,60", INK, 4.5);
    add(faces.angry, "rect", { x: 65, y: 49, width: 26, height: 13, fill: OGRE });
    add(faces.angry, "rect", { x: 109, y: 49, width: 26, height: 13, fill: OGRE });
    L(faces.angry, "M65,62 L91,62 M109,62 L135,62", INK, 2.5);
    P(faces.angry, "M62,108 C80,102 120,102 138,108 C136,124 124,130 100,130 C76,130 64,124 62,108 Z", MOUTH, 3);
    [[64, 104, 13, 10, 0], [79, 103, 13, 11, 0], [94, 103, 13, 10, 0],
     [109, 103, 13, 11, 0], [124, 104, 12, 10, 0]].forEach(function (t) {
      tooth(faces.angry, t[0], t[1], t[2], t[3], t[4]);
    });
    [[66, 118, 13, 10, 0], [81, 118, 13, 11, 0], [96, 118, 13, 10, 0],
     [111, 118, 13, 11, 0], [126, 118, 11, 10, 0]].forEach(function (t) {
      tooth(faces.angry, t[0], t[1], t[2], t[3], t[4]);
    });

    /* усмешка: один угол рта вверх, один глаз прищурен */
    faces.smirk = add(head, "g", { class: "ogre-face ogre-face-smirk", style: "display:none" });
    L(faces.smirk, "M64,116 C84,124 116,124 138,108", INK, 4);
    tooth(faces.smirk, 126, 110, 10, 9, 12);
    add(faces.smirk, "rect", { x: 109, y: 49, width: 26, height: 13, fill: OGRE });
    L(faces.smirk, "M109,62 L135,62", INK, 2.5);

    return { svg: svg, body: body, head: head, faces: faces };
  }

  function setOgreMood(ogre, m) {
    var name = ogre.faces[m] ? m : "idle";
    Object.keys(ogre.faces).forEach(function (k) {
      ogre.faces[k].style.display = (k === name) ? "" : "none";
    });
    ogre.wrap.dataset.mood = name;
  }

  function mountOgre(container) {
    var wrap = E("div", { class: "chr-ogre", dataset: { mood: "idle" } });
    var ogre = ogreSvg();
    ogre.wrap = wrap;
    wrap.appendChild(ogre.svg);
    container.appendChild(wrap);
    setOgreMood(ogre, "idle");
    return {
      setMood: function (m) { setOgreMood(ogre, m); },
      setCompact: function (on) {
        wrap.classList.toggle("compact", !!on);
        ogre.svg.setAttribute("viewBox", on ? OGRE_HEAD_VIEW : OGRE_VIEW);
        ogre.body.style.display = on ? "none" : "";
      },
      destroy: function () {
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };
  }

  U.characters = {
    mascotSvg: mascotSvg,
    setMascotMood: setMascotMood,
    ogreSvg: ogreSvg,
    mountOgre: mountOgre
  };
})();
