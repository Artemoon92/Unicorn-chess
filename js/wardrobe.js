/* ============================================================
   wardrobe.js — герой и украшения (§7). Четырнадцатый <script>.
   Украшения — отдельные SVG-слои, не впечённые в героя.

   Изменения 0.4.0 (Э2):
   • Рисование параметрическое: геометрия по семейству, цвет из
     CFG.DECO_COLORS. Ручного перебора id больше нет.
   • Ношение по слотам: якорные — один предмет на слот;
     свободные — несколько позиций (бусы 2, браслеты 3,
     серьги 2, хвост 3). Порядок слоёв берётся из CFG.DECO_LAYERS.
   • decoViewBox(id) — рамка предмета по его месту на герое.
     Сундук возьмёт её вместо общего окна (правка game.js).
   • deco.worn больше не используется: истина — слоты.
   • Логика экрана гардероба прежняя: сетка, замок, надевание.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el;
  var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
      LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4", ROSED = "#F06292";

  /* ---------- Каталог ---------- */
  var INDEX = {};
  CFG.DECO.forEach(function (d) { INDEX[d.id] = d; });
  function item(id) { return INDEX[id] || null; }
  function pal(color) { return CFG.DECO_COLORS[color] || CFG.DECO_COLORS.gold; }

  /* Опорные точки героя (холст 200×210) */
  var PAWS = [[70, 183], [130, 183], [112, 181]];   // браслеты: по лапам
  var EARS = [[60, 58], [140, 58]];                 // серьги: левое/правое ухо
  var TAILP = [[150, 146], [162, 132], [168, 113]]; // хвост: по длине
  var NECK_Y = [134, 146];                          // бусы: короткое/длинное

  /* ---------- Мелкие помощники рисования ---------- */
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
  function starD(cx, cy, r) {
    var d = "", i, a, rr;
    for (i = 0; i < 10; i++) {
      a = -Math.PI / 2 + i * Math.PI / 5;
      rr = i % 2 ? r * 0.45 : r;
      d += (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + "," + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return d + "Z";
  }
  function heartD(cx, cy, w, h) {
    var x = w / 2, y = h / 2;
    return "M" + cx + "," + (cy + y) +
      "C" + (cx - x * 1.7) + "," + (cy - y * 0.2) + " " + (cx - x * 0.6) + "," + (cy - y * 1.35) + " " + cx + "," + (cy - y * 0.35) +
      "C" + (cx + x * 0.6) + "," + (cy - y * 1.35) + " " + (cx + x * 1.7) + "," + (cy - y * 0.2) + " " + cx + "," + (cy + y) + "Z";
  }
  function mirror(fn) { [-1, 1].forEach(function (s) { fn(s, 100 + s); }); }

  /* ============================================================
     Геометрия по слотам и семействам.
     Каждая функция рисует в координатах героя; pos — позиция
     свободного слота (для якорных всегда 0).
     ============================================================ */
  var DRAW = {

    head: {
      crown: function (g, c) {
        var t = add(g, "g", { transform: "translate(100,44)" });
        P(t, "M-17,9 L-17,-4 L-8,3 L0,-11 L8,3 L17,-4 L17,9 Z", c.base, 2.5);
        add(t, "rect", { x: -17, y: 5, width: 34, height: 6, rx: 2, fill: c.dark, stroke: INK, "stroke-width": 2 });
        [[-9, 1], [0, -1], [9, 1]].forEach(function (j) { CIR(t, j[0], j[1], 2.2, c.light, 1.4); });
      },
      hat: function (g, c) {
        var t = add(g, "g", { transform: "translate(100,38) rotate(-8)" });
        P(t, "M-15,8 L0,-28 L15,8 Z", c.base, 2.5);
        add(t, "ellipse", { cx: 0, cy: 8, rx: 22, ry: 6, fill: c.dark, stroke: INK, "stroke-width": 2.5 });
        L(t, "M-11,1 L11,1", c.light, 4);
        CIR(t, 0, -30, 3.6, c.light, 2);
      },
      cap: function (g, c) {
        var t = add(g, "g", { transform: "translate(100,42)" });
        P(t, "M-16,8 C-14,-12 -4,-23 10,-25 C21,-26 27,-19 24,-12 C21,-6 12,-6 6,-2 L16,8 Z", c.base, 2.5);
        add(t, "ellipse", { cx: 0, cy: 8, rx: 18, ry: 5, fill: c.dark, stroke: INK, "stroke-width": 2.5 });
        CIR(t, 25, -13, 4.2, c.light, 2);
      },
      panama: function (g, c) {
        var t = add(g, "g", { transform: "translate(100,44)" });
        add(t, "ellipse", { cx: 0, cy: 6, rx: 30, ry: 8, fill: c.base, stroke: INK, "stroke-width": 2.5 });
        P(t, "M-15,6 C-15,-11 15,-11 15,6 Z", c.base, 2.5);
        L(t, "M-14,1 L14,1", c.dark, 4);
      }
    },

    eyes: {
      round: function (g, c) {
        [-18, 18].forEach(function (dx) {
          add(g, "circle", { cx: 100 + dx, cy: 90, r: 11, fill: "#FFFFFF", "fill-opacity": .28, stroke: c.base, "stroke-width": 3.4 });
        });
        L(g, "M93,90 L107,90 M71,88 L60,84 M129,88 L140,84", c.base, 3);
      },
      square: function (g, c) {
        [-18, 18].forEach(function (dx) {
          add(g, "rect", { x: 100 + dx - 11, y: 79, width: 22, height: 21, rx: 4, fill: "#FFFFFF", "fill-opacity": .28, stroke: c.base, "stroke-width": 3.4 });
        });
        L(g, "M93,89 L107,89 M71,86 L60,82 M129,86 L140,82", c.base, 3);
      },
      star: function (g, c) {
        [-18, 18].forEach(function (dx) {
          P(g, starD(100 + dx, 90, 13), "#FFFFFF", 3, { "fill-opacity": .3, stroke: c.base });
        });
        L(g, "M92,90 L108,90 M70,86 L59,82 M130,86 L141,82", c.base, 3);
      },
      heart: function (g, c) {
        [-18, 18].forEach(function (dx) {
          P(g, heartD(100 + dx, 90, 24, 22), "#FFFFFF", 3, { "fill-opacity": .3, stroke: c.base });
        });
        L(g, "M92,88 L108,88 M70,85 L59,81 M130,85 L141,81", c.base, 3);
      }
    },

    cloak: {
      short: function (g, c) {
        P(g, "M62,124 C50,144 46,160 50,172 L150,172 C154,160 150,144 138,124 C120,138 80,138 62,124 Z", c.base, 3);
        L(g, "M62,124 C80,136 120,136 138,124", c.light, 4);
      },
      long: function (g, c) {
        P(g, "M62,124 C46,152 42,176 46,194 C70,188 130,188 154,194 C158,176 154,152 138,124 C120,138 80,138 62,124 Z", c.base, 3);
        L(g, "M62,124 C80,136 120,136 138,124", c.light, 4);
        L(g, "M74,150 C72,168 72,180 74,190 M126,150 C128,168 128,180 126,190", c.dark, 2.2, { opacity: .8 });
      },
      hood: function (g, c) {
        P(g, "M64,120 C56,84 76,58 100,58 C124,58 144,84 136,120 C120,132 80,132 64,120 Z", c.dark, 3);
        P(g, "M62,124 C46,152 42,176 46,194 C70,188 130,188 154,194 C158,176 154,152 138,124 C120,138 80,138 62,124 Z", c.base, 3);
        L(g, "M66,118 C82,130 118,130 134,118", c.light, 4);
      }
    },

    wings: {
      feather: function (g, c) {
        mirror(function (s) {
          var x = function (k) { return 100 + s * k; };
          P(g, "M" + x(38) + ",130 C" + x(74) + ",108 " + x(88) + ",136 " + x(64) + ",160 C" + x(52) + ",168 " + x(40) + ",152 " + x(38) + ",130 Z", c.base, 3);
          L(g, "M" + x(48) + ",136 C" + x(62) + ",132 " + x(70) + ",140 " + x(62) + ",150", c.dark, 2.4);
          L(g, "M" + x(44) + ",146 C" + x(56) + ",144 " + x(62) + ",150 " + x(56) + ",157", c.dark, 2.2);
        });
      },
      butterfly: function (g, c) {
        mirror(function (s) {
          var x = function (k) { return 100 + s * k; };
          P(g, "M" + x(36) + ",128 C" + x(66) + ",94 " + x(92) + ",116 " + x(66) + ",140 Z", c.base, 3, { "fill-opacity": .92 });
          P(g, "M" + x(36) + ",134 C" + x(64) + ",140 " + x(70) + ",168 " + x(44) + ",160 Z", c.base, 3, { "fill-opacity": .92 });
          CIR(g, x(62), 118, 4, c.light, 1.6);
          CIR(g, x(54), 150, 3, c.light, 1.6);
        });
      },
      fairy: function (g, c) {
        mirror(function (s) {
          var x = function (k) { return 100 + s * k; };
          P(g, "M" + x(34) + ",126 C" + x(70) + ",90 " + x(96) + ",110 " + x(58) + ",150 C" + x(48) + ",158 " + x(38) + ",142 " + x(34) + ",126 Z",
            c.light, 2.6, { "fill-opacity": .55, stroke: c.base });
          L(g, "M" + x(44) + ",128 C" + x(62) + ",118 " + x(74) + ",122 " + x(62) + ",140", c.base, 2);
          L(g, "M" + x(78) + ",104 L" + x(84) + ",98 M" + x(86) + ",112 L" + x(92) + ",108", c.base, 2);
        });
      }
    },

    horn: {
      spiral: function (g, c) {
        P(g, "M92,50 L100,12 L108,50 Q100,56 92,50 Z", c.base, 3);
        L(g, "M94,44 Q100,40 106,44 M95,36 Q100,32 105,36 M97,27 Q100,24 103,27", c.dark, 2.4);
      },
      stripe: function (g, c) {
        P(g, "M92,50 L100,12 L108,50 Q100,56 92,50 Z", c.base, 3);
        L(g, "M93,45 L107,45 M95,37 L105,37 M97,29 L103,29", c.dark, 3.4);
      },
      gem: function (g, c) {
        P(g, "M92,50 L100,12 L108,50 Q100,56 92,50 Z", c.base, 3);
        [[100, 42, 4], [100, 32, 3.2], [100, 24, 2.4]].forEach(function (j) {
          P(g, "M" + j[0] + "," + (j[1] - j[2]) + " L" + (j[0] + j[2]) + "," + j[1] +
            " L" + j[0] + "," + (j[1] + j[2]) + " L" + (j[0] - j[2]) + "," + j[1] + " Z", c.light, 1.6);
        });
      }
    },

    mane: {
      curls: function (g, c) {
        [[86, 58, 8], [78, 66, 7], [72, 75, 6], [70, 85, 5]].forEach(function (m) {
          CIR(g, m[0], m[1], m[2], c.base, 2.5);
          CIR(g, m[0] - 2, m[1] - 2, m[2] * .35, c.light, 0);
        });
      },
      wave: function (g, c) {
        P(g, "M88,52 C74,58 64,70 64,84 C64,95 70,101 78,104 C72,93 74,78 84,68 C88,64 91,58 88,52 Z", c.base, 2.5);
        L(g, "M82,60 C72,68 68,78 70,90", c.light, 2.4);
      },
      crest: function (g, c) {
        P(g, "M84,54 L80,34 L93,48 Z", c.base, 2.5);
        P(g, "M76,63 L66,45 L85,57 Z", c.base, 2.5);
        P(g, "M70,73 L58,57 L79,67 Z", c.base, 2.5);
        L(g, "M82,48 L86,52 M74,57 L79,61", c.light, 2);
      }
    },

    necklace: {
      beads: function (g, c, pos) {
        var y = NECK_Y[pos] || NECK_Y[0];
        var pts = [[78, y - 10], [86, y - 4], [94, y - 1], [100, y], [106, y - 1], [114, y - 4], [122, y - 10]];
        pts.forEach(function (p) { CIR(g, p[0], p[1], 3.3, c.base, 2); });
        CIR(g, 100, y, 1.2, c.light, 0);
      },
      pendant: function (g, c, pos) {
        var y = NECK_Y[pos] || NECK_Y[0];
        L(g, "M78," + (y - 10) + " Q100," + (y + 4) + " 122," + (y - 10), c.base, 3);
        P(g, "M100," + (y + 2) + " L106," + (y + 9) + " L100," + (y + 17) + " L94," + (y + 9) + " Z", c.base, 2.2);
        L(g, "M97," + (y + 9) + " L103," + (y + 9), c.light, 1.8);
      },
      chain: function (g, c, pos) {
        var y = NECK_Y[pos] || NECK_Y[0];
        L(g, "M78," + (y - 10) + " Q100," + (y + 4) + " 122," + (y - 10), c.base, 3, { "stroke-dasharray": "4 3" });
        CIR(g, 100, y + 8, 4, c.base, 2);
        CIR(g, 100, y + 8, 1.4, c.light, 0);
      }
    },

    bracelet: {
      band: function (g, c, pos) {
        var p = PAWS[pos] || PAWS[0];
        add(g, "rect", { x: p[0] - 11, y: p[1] - 4, width: 22, height: 8, rx: 4, fill: c.base, stroke: INK, "stroke-width": 2 });
        L(g, "M" + (p[0] - 6) + "," + p[1] + " L" + (p[0] + 6) + "," + p[1], c.light, 1.8);
      },
      beads: function (g, c, pos) {
        var p = PAWS[pos] || PAWS[0];
        [-9, -3, 3, 9].forEach(function (dx) { CIR(g, p[0] + dx, p[1], 3.1, c.base, 1.8); });
      },
      bell: function (g, c, pos) {
        var p = PAWS[pos] || PAWS[0];
        add(g, "rect", { x: p[0] - 10, y: p[1] - 4, width: 20, height: 7, rx: 3.5, fill: c.dark, stroke: INK, "stroke-width": 2 });
        CIR(g, p[0], p[1] + 8, 4.4, c.base, 2);
        L(g, "M" + (p[0] - 2.4) + "," + (p[1] + 9.5) + " L" + (p[0] + 2.4) + "," + (p[1] + 9.5), INK, 1.6);
      }
    },

    earring: {
      drop: function (g, c, pos) {
        var p = EARS[pos] || EARS[0];
        CIR(g, p[0], p[1], 2.6, c.dark, 1.6);
        P(g, "M" + p[0] + "," + (p[1] + 4) + " C" + (p[0] - 5) + "," + (p[1] + 10) + " " + (p[0] - 4) + "," + (p[1] + 17) + " " + p[0] + "," + (p[1] + 18) +
          " C" + (p[0] + 4) + "," + (p[1] + 17) + " " + (p[0] + 5) + "," + (p[1] + 10) + " " + p[0] + "," + (p[1] + 4) + " Z", c.base, 2);
      },
      star: function (g, c, pos) {
        var p = EARS[pos] || EARS[0];
        CIR(g, p[0], p[1], 2.6, c.dark, 1.6);
        L(g, "M" + p[0] + "," + (p[1] + 2) + " L" + p[0] + "," + (p[1] + 5), c.dark, 1.6);
        P(g, starD(p[0], p[1] + 12, 7), c.base, 2);
      },
      ring: function (g, c, pos) {
        var p = EARS[pos] || EARS[0];
        CIR(g, p[0], p[1], 2.6, c.dark, 1.6);
        add(g, "circle", { cx: p[0], cy: p[1] + 11, r: 6, fill: "none", stroke: c.base, "stroke-width": 3 });
      }
    },

    tail: {
      bow: function (g, c, pos) {
        var p = TAILP[pos] || TAILP[0];
        var t = add(g, "g", { transform: "translate(" + p[0] + "," + p[1] + ") rotate(-15)" });
        P(t, "M0,0 L-15,-9 L-15,9 Z", c.base, 2.4);
        P(t, "M0,0 L15,-9 L15,9 Z", c.base, 2.4);
        CIR(t, 0, 0, 4.4, c.dark, 2);
      },
      ribbon: function (g, c, pos) {
        var p = TAILP[pos] || TAILP[0];
        var t = add(g, "g", { transform: "translate(" + p[0] + "," + p[1] + ") rotate(22)" });
        add(t, "rect", { x: -9, y: -4, width: 18, height: 8, rx: 4, fill: c.base, stroke: INK, "stroke-width": 2.4 });
        P(t, "M4,3 L13,15 L2,10 Z", c.base, 2);
        L(t, "M-5,0 L5,0", c.light, 1.8);
      },
      bell: function (g, c, pos) {
        var p = TAILP[pos] || TAILP[0];
        L(g, "M" + p[0] + "," + (p[1] - 8) + " L" + p[0] + "," + (p[1] - 3), c.dark, 2);
        CIR(g, p[0], p[1] + 2, 6, c.base, 2.4);
        L(g, "M" + (p[0] - 3) + "," + (p[1] + 4) + " L" + (p[0] + 3) + "," + (p[1] + 4), INK, 1.8);
        CIR(g, p[0] - 2, p[1] - 1, 1.4, c.light, 0);
      }
    }
  };

  /* ---------- Рамка предмета ----------
     Окно просмотра по месту предмета на герое: предмет занимает
     рамку целиком и стоит по центру. Для свободных слотов рамка
     соответствует первой позиции — сундук рисует именно её. */
  var CROPS = {
    head: { crown: "76 26 48 34", hat: "72 2 56 56", cap: "78 10 56 50", panama: "66 26 68 36" },
    eyes: { _: "56 74 88 32" },
    cloak: { short: "42 116 116 62", long: "38 116 124 84", hood: "36 50 128 152" },
    wings: { _: "2 96 196 80" },
    horn: { _: "84 6 32 54" },
    mane: { curls: "56 44 44 50", wave: "56 44 42 64", crest: "52 28 48 50" },
    necklace: { beads: "68 114 64 32", pendant: "66 114 68 42", chain: "66 114 68 42" },
    bracelet: { band: "56 172 30 22", beads: "56 172 30 22", bell: "54 172 34 28" },
    earring: { _: "46 46 32 40" },
    tail: { bow: "130 126 42 40", ribbon: "130 126 42 40", bell: "132 126 38 40" }
  };
  function decoViewBox(id) {
    var d = item(id);
    if (!d) return "0 0 200 210";
    var t = CROPS[d.slot] || {};
    return t[d.family] || t._ || "0 0 200 210";
  }

  /* ---------- Слой украшения ---------- */
  function decoGroup(id, pos) {
    var d = item(id);
    var g = S("g", { class: "wrd-deco wrd-" + (d ? d.slot : "none") + " wrd-" + id });
    if (!d) return g;
    var fam = DRAW[d.slot] || {};
    var fn = fam[d.family];
    if (fn) fn(g, pal(d.color), pos || 0);
    return g;
  }

  /* ---------- Герой ----------
     Слои создаются в порядке CFG.DECO_LAYERS: крылья, плащ, тело,
     рог, грива, головной убор, очки, серьги, бусы, браслеты, хвост.
     Тело рисуется один раз, украшения — поверх своих слоёв. */
  function heroSvg() {
    var svg = S("svg", { class: "wrd-svg", viewBox: "0 0 200 210" });
    var layers = {};
    CFG.DECO_LAYERS.forEach(function (name) {
      layers[name] = add(svg, "g", { class: "wrd-layer wrd-l-" + name });
    });
    var body = layers.body;
    function add2(tag, a) { return add(body, tag, a); }

    add2("ellipse", { cx: 100, cy: 198, rx: 54, ry: 8, fill: INK, opacity: .12 });
    /* хвост — часть тела, украшения хвоста рисуются последним слоем */
    add2("path", { d: "M142,150 C168,148 178,128 168,112 C162,103 151,106 149,115", fill: "none", stroke: LAV, "stroke-width": 11, "stroke-linecap": "round" });
    add2("circle", { cx: 168, cy: 112, r: 8, fill: ROSE, stroke: INK, "stroke-width": 2.5 });
    add2("ellipse", { cx: 100, cy: 152, rx: 46, ry: 40, fill: CREAM, stroke: INK, "stroke-width": 3 });
    add2("ellipse", { cx: 100, cy: 162, rx: 26, ry: 22, fill: "#FFFFFF", opacity: .75 });
    [[70, 186, 15, 9], [130, 186, 15, 9], [88, 184, 9, 12]].forEach(function (p) {
      add2("ellipse", { cx: p[0], cy: p[1], rx: p[2], ry: p[3], fill: CREAM, stroke: INK, "stroke-width": 3 });
    });
    add2("ellipse", { class: "wrd-paw-r", cx: 112, cy: 184, rx: 9, ry: 12, fill: CREAM, stroke: INK, "stroke-width": 3 });
    var walk = add(body, "g", { class: "wrd-walk" });
    add(walk, "ellipse", { cx: 121, cy: 171, rx: 9, ry: 12, transform: "rotate(-28 121 171)", fill: CREAM, stroke: INK, "stroke-width": 3 });
    add(walk, "path", { d: "M36,146 Q28,150 30,158 M42,160 Q34,164 36,172", fill: "none", stroke: LAV, "stroke-width": 3, "stroke-linecap": "round", opacity: .7 });
    add2("path", { d: "M64,72 L56,24 L88,54 Q74,60 64,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add2("path", { d: "M136,72 L144,24 L112,54 Q126,60 136,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add2("path", { d: "M63,50 L60,33 L75,45 Q68,48 63,50 Z", fill: ROSE });
    add2("path", { d: "M137,50 L140,33 L125,45 Q132,48 137,50 Z", fill: ROSE });
    add2("circle", { cx: 100, cy: 92, r: 44, fill: CREAM, stroke: INK, "stroke-width": 3 });
    add2("path", { d: "M92,50 L100,12 L108,50 Q100,56 92,50 Z", fill: GOLD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add2("path", { d: "M96,30 L104,27 M98,21 L102,19", stroke: "#EFA93B", "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" });
    add2("path", { d: "M56,96 L72,99 M56,108 L72,105 M144,96 L128,99 M144,108 L128,105", stroke: INK, "stroke-width": 2, opacity: .55, "stroke-linecap": "round", fill: "none" });
    add2("circle", { cx: 72, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    add2("circle", { cx: 128, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    add2("path", { d: "M96,101 Q100,98 104,101 Q100,107 96,101 Z", fill: ROSED });

    var idle = add(body, "g", { class: "wrd-face-idle" });
    [[82, 90], [118, 90]].forEach(function (e) {
      add(idle, "circle", { cx: e[0], cy: e[1], r: 7, fill: INK });
      add(idle, "circle", { cx: e[0] + 2.5, cy: e[1] - 2.5, r: 2.4, fill: "#fff" });
    });
    add(idle, "path", { d: "M100,106 Q96,112 90,109 M100,106 Q104,112 110,109", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });

    var joy = add(body, "g", { class: "wrd-face-joy" });
    add(joy, "path", { d: "M74,90 Q82,82 90,90 M110,90 Q118,82 126,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(joy, "path", { d: "M88,106 A12,10 0 0 0 112,106 Z", fill: ROSED, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });

    var sad = add(body, "g", { class: "wrd-face-sad" });
    add(sad, "path", { d: "M74,92 Q82,98 90,92 M110,92 Q118,98 126,92", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" });
    add(sad, "path", { d: "M70,84 L88,78 M130,84 L112,78", stroke: INK, "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" });
    add(sad, "path", { d: "M92,114 Q100,107 108,114", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" });
    add(sad, "path", { d: "M76,100 Q70,109 76,113 Q82,109 76,100 Z", fill: "#9BE8F5", stroke: TURQ, "stroke-width": 2 });

    return { svg: svg, layers: layers };
  }

  /* ---------- Состояние ношения ---------- */
  function worn() {
    var d = U.save.state.deco, out = [];
    CFG.ANCHORS.forEach(function (s) {
      var id = d.anchors[s];
      if (id) out.push(id);
    });
    Object.keys(CFG.FREE_SLOTS).forEach(function (s) {
      (d.free[s] || []).forEach(function (id) { if (id) out.push(id); });
    });
    return out;
  }
  function isWorn(id) { return worn().indexOf(id) >= 0; }

  /* Якорь: предмет заменяет предмет того же слота.
     Свободный слот: занимает первую пустую позицию; если все
     заняты — обновляет первую. Снятие убирает предмет со всех
     позиций, где он надет. */
  function wear(id, on) {
    var d = item(id);
    if (!d || !U.rewards.isUnlocked(id)) return false;
    U.save.update(function (s) {
      var deco = s.deco;
      if (d.class === "anchor") {
        if (on) deco.anchors[d.slot] = id;
        else if (deco.anchors[d.slot] === id) deco.anchors[d.slot] = "";
        return;
      }
      var arr = deco.free[d.slot];
      if (!arr || !arr.length) return;
      var i = arr.indexOf(id);
      if (!on) {
        for (var k = 0; k < arr.length; k++) if (arr[k] === id) arr[k] = "";
        return;
      }
      if (i >= 0) return;
      var empty = arr.indexOf("");
      arr[empty >= 0 ? empty : 0] = id;
    });
    refreshAll();
    return true;
  }
  function toggle(id) { return wear(id, !isWorn(id)); }

  function paint(hero) {
    var deco = U.save.state.deco;
    CFG.DECO_LAYERS.forEach(function (name) {
      if (name === "body") return;
      var g = hero.layers[name];
      if (!g) return;
      g.textContent = "";
      if (CFG.ANCHORS.indexOf(name) >= 0) {
        var id = deco.anchors[name];
        if (id) g.appendChild(decoGroup(id, 0));
      } else {
        (deco.free[name] || []).forEach(function (id, pos) {
          if (id) g.appendChild(decoGroup(id, pos));
        });
      }
    });
  }

  var mounted = [];
  function mountHero(container, mood) {
    var wrap = E("div", { class: "wrd-hero", dataset: { mood: mood || "idle" } });
    var hero = heroSvg();
    wrap.appendChild(hero.svg);
    container.appendChild(wrap);
    var inst = { wrap: wrap, hero: hero };
    mounted.push(inst);
    paint(hero);
    return {
      setMood: function (m) { wrap.dataset.mood = m; },
      refresh: function () { paint(hero); },
      destroy: function () {
        var i = mounted.indexOf(inst);
        if (i >= 0) mounted.splice(i, 1);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };
  }
  function refreshAll() { mounted.forEach(function (m) { paint(m.hero); } ); }

  /* ---------- Экран гардероба (логика прежняя) ---------- */
  function mountScreen(container) {
    container.textContent = "";
    var root = E("div", { class: "wrd" });
    var left = E("div", { class: "wrd-preview" });
    var heroApi = mountHero(left, "joy");
    var grid = E("div", { class: "wrd-grid" });
    root.appendChild(left);
    root.appendChild(grid);
    container.appendChild(root);

    function drawGrid() {
      grid.textContent = "";
      CFG.DECO.forEach(function (d) {
        var open = U.rewards.isUnlocked(d.id);
        var on = isWorn(d.id);
        var card = E("button", {
          type: "button",
          class: "wrd-item" + (open ? "" : " locked") + (on ? " worn" : "")
        });
        var icon = S("svg", { class: "wrd-icon", viewBox: decoViewBox(d.id) });
        icon.appendChild(decoGroup(d.id, 0));
        card.appendChild(icon);
        card.appendChild(E("span", { class: "wrd-name", text: U.rewards.itemName(d.id) }));
        card.appendChild(E("span", { class: "wrd-state", text: open ? (on ? "надето" : "надеть") : "закрыто" }));
        card.addEventListener("click", function () {
          if (!open) {
            U.audio.play("hint");
            card.classList.add("shake");
            setTimeout(function () { card.classList.remove("shake"); }, 320);
            return;
          }
          toggle(d.id);
          U.audio.play("sparkle");
          drawGrid();
        });
        grid.appendChild(card);
      });
    }
    drawGrid();
    return {
      refresh: function () { heroApi.refresh(); drawGrid(); },
      destroy: function () {
        heroApi.destroy();
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  U.wardrobe = {
    heroSvg: heroSvg, mountHero: mountHero, mountScreen: mountScreen,
    wear: wear, toggle: toggle, isWorn: isWorn, worn: worn,
    refreshAll: refreshAll, decoGroup: decoGroup, decoViewBox: decoViewBox,
    decoItem: item
  };
})();
