/* ============================================================
   characters.js — единый дом рисунков персонажей. 0.7.5.
   Подключается сразу после util.js: wardrobe и игровой экран
   берут отсюда и кота, и огра.

   0.7.5 (правки по скриншоту 0.7.4):
   • ротик спокойного лица — маленькая улыбка с язычком
     вместо ломаной «w»;
   • сглаживание: shape-rendering=geometricPrecision на холсте,
     круглый кончик рога, мягкие (круглые) края сиреневых колец
     хвоста с сохранением зазоров, скруглённые стыки шага.
   Опорные точки, слои, посадки украшений и остальные лица
   не менялись.

   0.7.4: контур головы гладкий со сужением к подбородку (без
   шипов и «опухлости»); уши — широкие треугольники с мягким
   кончиком и широким розовым внутри; мордочка и румянец
   меньше, усики внутри контура.

   0.7.3: лапы-фасольки разведены с малым зазором (без двойных
   швов), пальчики на своих лапах; опорные точки браслетов
   (70,183)/(130,183)/(112,181) внутри своих лап.

   0.7.2 (радикальное повышение качества, вариант 1): сменена
   ТЕХНИКА рисунка кота, поза и геометрия не менялись.
   • Цельные живые контуры вместо набора овалов: тельце — одна
     плавная форма с бёдрами, лапы — фасольки.
   • Разная толщина линий: внешний контур толще, внутренние
     детали тоньше — появляется глубина.
   • Плавные переходы цвета (без размытий и фильтров): тельце
     теплеет книзу, грудка светится, уши розовеют к верху,
     рог золотой с бликом, глаза с глубокой радужкой, румянец
     и тени мягкие радиальные.
   • Хвост сужается к концу (слои линий разной толщины),
     кольца и сиреневый кончик по форме.
   • Светотень: тень под подбородком, бок в полутени, складки
     бёдер, прядки на грудке.
   Опорные точки НЕ менялись: уши (60,58)/(140,58),
   хвост (150,146)/(162,132)/(168,113), бусы y=146/158,
   голова ~круг r45 с центром (100,90) — очки, корона и серьги
   садятся на прежние места.
   Рог по-прежнему отдельная группа .wrd-horn-base (возвращается
   как hornBase): wardrobe по правилу прячет её целиком под
   шляпой/колпаком/панамой и оставляет под короной частично.
   Лица радость/грусть/подмигивание и шаг — без изменений.
   Правая передняя лапа — группа .wrd-paw-r (скрывается при шаге).
   Огр не менялся.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el;
  var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
      LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4", ROSED = "#F06292";
  var BODY_HI = "#FFFDF6", BODY_LO = "#F1DFC4", PAW = "#FFFDF6";
  var OGRE = "#8CBF3F", OGRE_D = "#5E8C2A", OGRE_L = "#A9D465",
      MOUTH = "#8C2733", BROWN = "#6B4423", HOLE = "#40521F";

  var OGRE_VIEW = "0 0 200 240";      /* весь огр с тельцем */
  var OGRE_HEAD_VIEW = "12 10 176 156"; /* только голова: значок */
  var SEQ = 0; /* счётчик имён переходов цвета: у каждого кота свои */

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
  function stops(g, list) {
    list.forEach(function (s) {
      var a = { offset: s[0], "stop-color": s[1] };
      if (s[2] != null) a["stop-opacity"] = s[2];
      add(g, "stop", a);
    });
  }

  /* ============================================================
     КОТ. Слои украшений создаются в порядке CFG.DECO_LAYERS;
     тельце — в слое body, голова и лица — в отдельной группе
     headart между плащом и слоем головных уборов.
     ============================================================ */
  function mascotSvg() {
    var svg = S("svg", { class: "wrd-svg", viewBox: "0 0 200 210",
      "shape-rendering": "geometricPrecision" });
    var uid = ++SEQ;
    var defs = add(svg, "defs", {});
    function url(n) { return "url(#" + uid + "-" + n + ")"; }
    var gBody = add(defs, "linearGradient", { id: uid + "-body", x1: 0, y1: 0, x2: 0, y2: 1 });
    stops(gBody, [[0, BODY_HI], [0.5, CREAM], [1, BODY_LO]]);
    var gBelly = add(defs, "radialGradient", { id: uid + "-belly", cx: 0.5, cy: 0.4, r: 0.65 });
    stops(gBelly, [[0, "#FFFFFF", 0.95], [1, "#FFFFFF", 0]]);
    var gBlush = add(defs, "radialGradient", { id: uid + "-blush", cx: 0.5, cy: 0.5, r: 0.5 });
    stops(gBlush, [[0, ROSE, 0.6], [1, ROSE, 0]]);
    var gEar = add(defs, "linearGradient", { id: uid + "-ear", x1: 0, y1: 0, x2: 0, y2: 1 });
    stops(gEar, [[0, ROSED], [1, "#FFD3E0"]]);
    var gHorn = add(defs, "linearGradient", { id: uid + "-horn", x1: 0, y1: 1, x2: 0.9, y2: 0 });
    stops(gHorn, [[0, "#EFA93B"], [0.45, GOLD], [1, "#FFE9A8"]]);
    var gEye = add(defs, "radialGradient", { id: uid + "-eye", cx: 0.38, cy: 0.32, r: 0.75 });
    stops(gEye, [[0, "#6B5A8C"], [0.55, "#3A2E55"], [1, "#221A30"]]);
    var gShadow = add(defs, "radialGradient", { id: uid + "-shadow", cx: 0.5, cy: 0.5, r: 0.5 });
    stops(gShadow, [[0, INK, 0.12], [1, INK, 0]]);

    var layers = {};
    CFG.DECO_LAYERS.forEach(function (name) {
      layers[name] = add(svg, "g", { class: "wrd-layer wrd-l-" + name });
    });
    /* Группа головы: стоит после плаща и до слоя head-украшений,
       paint() её не очищает. */
    var headArt = S("g", { class: "wrd-layer wrd-l-headart" });
    svg.insertBefore(headArt, layers.head);
    var body = layers.body;
    function a2(tag, at) { return add(body, tag, at); }
    function h2(tag, at) { return add(headArt, tag, at); }

    /* мягкая контактная тень под котом */
    a2("ellipse", { cx: 100, cy: 198, rx: 56, ry: 9, fill: url("shadow") });

    /* хвост: сужается к концу, кольца с мягкими краями и
       сиреневый кончик по форме; линия проходит через опорные
       точки хвостовых украшений */
    L(body, "M134,164 C146,158 152,150 156,140", INK, 17);
    L(body, "M156,140 C160,131 164,122 166,117", INK, 14);
    L(body, "M166,117 L168,113", INK, 11.5);
    L(body, "M134,164 C146,158 152,150 156,140", CREAM, 13.5);
    L(body, "M156,140 C160,131 164,122 166,117", CREAM, 11);
    L(body, "M166,117 L168,113", CREAM, 9);
    L(body, "M147,152 L153,145", LAV, 10);
    L(body, "M158,134 L161,128", LAV, 8);
    L(body, "M165,119 L168,113", LAV, 7);

    /* тельце: цельная плавная форма с бёдрами, без внутренних швов */
    a2("path", {
      d: "M56,166 C54,146 64,128 82,122 C92,118 108,118 118,122 C136,128 146,146 144,166 C143,178 136,186 124,189 C108,193 92,193 76,189 C64,186 57,178 56,166 Z",
      fill: url("body"), stroke: INK, "stroke-width": 3.5,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    });
    /* светящаяся грудка и прядки шерсти */
    a2("ellipse", { cx: 100, cy: 163, rx: 23, ry: 19, fill: url("belly") });
    L(body, "M86,150 Q89,145 92,150 M96,148 Q100,143 104,148 M108,150 Q111,145 114,150", "#FFFFFF", 2.2, { opacity: .8 });
    /* полутона: бок в тени, складки бёдер, тень под подбородком */
    a2("path", {
      d: "M138,140 C144,152 145,166 142,176 C138,184 132,188 126,189 C134,182 138,170 137,156 C136.5,148 136,144 138,140 Z",
      fill: INK, opacity: .05
    });
    L(body, "M64,158 C60,166 60,176 66,183 M136,158 C140,166 140,176 134,183", INK, 2, { opacity: .28 });
    a2("ellipse", { cx: 100, cy: 140, rx: 17, ry: 6, fill: url("shadow") });

    /* лапы-фасольки с малым зазором, без налезания и двойных швов;
       верхняя линия читается как складка ноги */
    P(body, "M55,186 C55,178 61,175 68,175 C75,175 81,178 81,186 C81,192 75,195 68,195 C61,195 55,192 55,186 Z", PAW, 2.6);
    P(body, "M83,185 C83,177 86,174 90,174 C94,174 97,177 97,185 C97,192 94,195 90,195 C86,195 83,192 83,185 Z", PAW, 2.6);
    P(body, "M122,186 C122,178 128,175 134,175 C140,175 146,178 146,186 C146,192 140,195 134,195 C128,195 122,192 122,186 Z", PAW, 2.6);
    L(body, "M62,189 L62,193 M74,189 L74,193", INK, 2, { opacity: .4 });
    L(body, "M87,189 L87,193 M93,189 L93,193", INK, 2, { opacity: .4 });
    L(body, "M128,189 L128,193 M140,189 L140,193", INK, 2, { opacity: .4 });
    /* правая передняя лапа — группой, при шаге скрывается целиком */
    var pawR = add(body, "g", { class: "wrd-paw-r" });
    P(pawR, "M104,185 C104,177 108,174 112,174 C116,174 120,177 120,185 C120,192 116,195 112,195 C108,195 104,192 104,185 Z", PAW, 2.6);
    L(pawR, "M109,189 L109,193 M115,189 L115,193", INK, 2, { opacity: .4 });
    var walk = add(body, "g", { class: "wrd-walk", style: "display:none" });
    add(walk, "path", {
      d: "M113,171 C113,163 117,160 121,160 C125,160 129,163 129,171 C129,178 125,181 121,181 C117,181 113,178 113,171 Z",
      transform: "rotate(-28 121 171)", fill: PAW, stroke: INK,
      "stroke-width": 2.6, "stroke-linejoin": "round", "stroke-linecap": "round"
    });
    add(walk, "path", { d: "M36,146 Q28,150 30,158 M42,160 Q34,164 36,172", fill: "none", stroke: LAV, "stroke-width": 3, "stroke-linecap": "round", opacity: .7 });

    /* уши: широкие треугольники с мягким кончиком и широким
       розовым внутри — читаются как уши, а не как вторые рога */
    h2("path", { d: "M64,70 L58,30 Q56,24 61,27 L88,52 Q74,58 64,70 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    h2("path", { d: "M136,70 L142,30 Q144,24 139,27 L112,52 Q126,58 136,70 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    h2("path", { d: "M66,58 L62,34 L80,48 Q72,52 66,58 Z", fill: url("ear") });
    h2("path", { d: "M134,58 L138,34 L120,48 Q128,52 134,58 Z", fill: url("ear") });
    /* голова: гладкий контур со сужением к подбородку, без
       выступов; верх и ширина как у прежнего круга — очки и
       корона садятся на те же места */
    h2("path", {
      d: "M55,88 C55,64 75,45 100,45 C125,45 145,64 145,88 C145,104 138,118 126,127 C116,134 108,137 100,137 C92,137 84,134 74,127 C62,118 55,104 55,88 Z",
      fill: url("body"), stroke: INK, "stroke-width": 3.5,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    });
    /* светлая мордочка вокруг носа */
    h2("ellipse", { cx: 100, cy: 103, rx: 12, ry: 8.5, fill: "#FFFFFF", opacity: .5 });
    /* единорогий рог: золотой с переходом и бликом, спиральные
       витки, круглый кончик; отдельная группа — убор прячет её
       по правилу */
    var hornBase = add(headArt, "g", { class: "wrd-horn-base" });
    P(hornBase, "M92,48 C94,36 97,22 99,12 Q100,9 101,12 C103,22 106,36 108,48 C105,52 95,52 92,48 Z", url("horn"), 3);
    L(hornBase, "M94,43 Q100,39 105.5,37", "#EFA93B", 2.4);
    L(hornBase, "M95.6,33 Q100,30 103.8,29", "#EFA93B", 2.4);
    L(hornBase, "M97.2,24 Q100,22 102.2,21.5", "#EFA93B", 2.4);
    L(hornBase, "M95,40 C96.5,30 98,20 99.3,14", "#FFF6E9", 1.6, { opacity: .7 });
    /* мягкие усики дугой, целиком внутри контура, по два с боку */
    h2("path", { d: "M60,95 Q66,97 72,98 M60,106 Q66,105 72,103 M140,95 Q134,97 128,98 M140,106 Q134,105 128,103", stroke: INK, "stroke-width": 2, opacity: .4, "stroke-linecap": "round", fill: "none" });
    /* румянец мягким пятном без резких краёв */
    h2("ellipse", { cx: 72, cy: 104, rx: 8, ry: 5.5, fill: url("blush") });
    h2("ellipse", { cx: 128, cy: 104, rx: 8, ry: 5.5, fill: url("blush") });
    /* носик с бликом */
    h2("path", { d: "M96.5,99 Q100,96.5 103.5,99 Q102,104 100,104.5 Q98,104 96.5,99 Z", fill: ROSED });
    h2("circle", { cx: 98.6, cy: 99.6, r: 1, fill: "#FFFFFF", opacity: .8 });

    var faces = {};
    /* Покой: большие глаза с глубокой радужкой, бликами и веком;
       ротик — маленькая улыбка с язычком. */
    faces.idle = add(headArt, "g", { class: "wrd-face-idle" });
    [[81, 90], [119, 90]].forEach(function (e) {
      add(faces.idle, "ellipse", { cx: e[0], cy: e[1], rx: 8, ry: 9, fill: url("eye") });
      add(faces.idle, "circle", { cx: e[0] - 2.5, cy: e[1] - 3.5, r: 3.4, fill: "#fff" });
      add(faces.idle, "circle", { cx: e[0] + 3, cy: e[1] + 3.5, r: 1.8, fill: "#fff", opacity: .9 });
      add(faces.idle, "path", { d: "M" + (e[0] - 4.5) + "," + (e[1] + 6) + " Q" + e[0] + "," + (e[1] + 8.5) + " " + (e[0] + 4.5) + "," + (e[1] + 6), stroke: "#fff", "stroke-width": 2, fill: "none", opacity: .35, "stroke-linecap": "round" });
      add(faces.idle, "path", { d: "M" + (e[0] - 8) + "," + (e[1] - 6) + " Q" + e[0] + "," + (e[1] - 10.5) + " " + (e[0] + 8) + "," + (e[1] - 6), stroke: INK, "stroke-width": 2.2, fill: "none", opacity: .8, "stroke-linecap": "round" });
    });
    add(faces.idle, "path", { d: "M93.5,104 Q100,118 106.5,104 Q100,106.5 93.5,104 Z", fill: ROSED, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" });
    add(faces.idle, "path", { d: "M97,108 Q100,112.5 103,108 Q100,109.6 97,108 Z", fill: ROSE });

    faces.joy = add(headArt, "g", { class: "wrd-face-joy", style: "display:none" });
    add(faces.joy, "path", { d: "M73,90 Q81,82 89,90 M111,90 Q119,82 127,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.joy, "path", { d: "M88,104 A12,11 0 0 0 112,104 Z", fill: ROSED, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    add(faces.joy, "ellipse", { cx: 100, cy: 111, rx: 6, ry: 4, fill: ROSE });

    faces.sad = add(headArt, "g", { class: "wrd-face-sad", style: "display:none" });
    add(faces.sad, "path", { d: "M73,92 Q81,97 89,92 M111,92 Q119,97 127,92", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.sad, "path", { d: "M70,82 L86,77 M130,82 L114,77", stroke: INK, "stroke-width": 2.2, "stroke-linecap": "round", fill: "none", opacity: .8 });
    add(faces.sad, "path", { d: "M92,113 Q100,107 108,113", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });
    add(faces.sad, "path", { d: "M74,98 Q69,106 74,110 Q79,106 74,98 Z", fill: "#9BE8F5", stroke: TURQ, "stroke-width": 2 });

    faces.wink = add(headArt, "g", { class: "wrd-face-wink", style: "display:none" });
    add(faces.wink, "ellipse", { cx: 81, cy: 90, rx: 7, ry: 8, fill: url("eye") });
    add(faces.wink, "circle", { cx: 78.5, cy: 87, r: 3, fill: "#fff" });
    add(faces.wink, "path", { d: "M111,90 Q119,96 127,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(faces.wink, "path", { d: "M111,78 Q119,74 127,78", stroke: INK, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round", opacity: .8 });
    add(faces.wink, "path", { d: "M92,106 Q100,112 110,106", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });

    return { svg: svg, layers: layers, faces: faces, walk: walk,
             pawR: body.querySelector(".wrd-paw-r"), hornBase: hornBase };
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
    P(body, "M104,198 L104,212 C104,218 116,218 116,212 L104,198 Z", OGRE, 3);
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
