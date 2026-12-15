/* ============================================================
   wardrobe.js — герой и украшения (§7). Двенадцатый <script>.
   Украшения — отдельные SVG-слои с якорями, не впечённые в героя.
   Слоты: предмет того же слота заменяет предыдущий.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el;
  var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
      LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4", ROSED = "#F06292";

  var SLOT = {
    crown: "headTop", hat: "headTop", glasses: "face", mane: "mane",
    cloak: "back", wings: "wings", glow: "aura",
    bow: "tail", tailRibbon: "tail", hornColor: "horn"
  };
  var CROP = {
    crown: "80 28 40 28", hat: "70 0 60 56", glasses: "56 74 88 32",
    mane: "62 48 40 36", cloak: "40 118 120 80", wings: "12 106 176 66",
    glow: "20 36 160 176", bow: "148 98 42 30", tailRibbon: "138 126 40 34",
    hornColor: "86 6 28 54"
  };
  var mounted = [];

  /* ---------- Слои украшений ---------- */
  function decoGroup(id) {
    var g = S("g", { class: "wrd-deco wrd-" + id });
    function add(tag, a) { g.appendChild(S(tag, a)); return g; }
    if (id === "crown") {
      var c = S("g", { transform: "translate(100,42)" });
      c.appendChild(S("path", { d: "M-14,8 L-14,-3 L-7,3 L0,-9 L7,3 L14,-3 L14,8 Z", fill: GOLD, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      [[0, 4, ROSED], [-8, 5, TURQ], [8, 5, TURQ]].forEach(function (j) {
        c.appendChild(S("circle", { cx: j[0], cy: j[1], r: 2, fill: j[2] }));
      });
      g.appendChild(c);
    } else if (id === "hat") {
      var h = S("g", { transform: "translate(100,36) rotate(-8)" });
      h.appendChild(S("path", { d: "M-15,8 L0,-26 L15,8 Z", fill: LAVD, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      h.appendChild(S("ellipse", { cx: 0, cy: 8, rx: 21, ry: 6, fill: LAV, stroke: INK, "stroke-width": 2.5 }));
      h.appendChild(S("path", { d: "M-11,1 L11,1", stroke: GOLD, "stroke-width": 4, "stroke-linecap": "round" }));
      h.appendChild(S("circle", { cx: 0, cy: -28, r: 3.5, fill: GOLD, stroke: INK, "stroke-width": 2 }));
      g.appendChild(h);
    } else if (id === "glasses") {
      [-18, 18].forEach(function (dx) {
        add("circle", { cx: 100 + dx, cy: 90, r: 11, fill: "#FFFFFF", "fill-opacity": .3, stroke: INK, "stroke-width": 3 });
      });
      add("path", { d: "M93,90 L107,90 M71,88 L60,84 M129,88 L140,84", stroke: INK, "stroke-width": 3, "stroke-linecap": "round", fill: "none" });
    } else if (id === "mane") {
      [[86, 60, 7, ROSE], [78, 67, 6, LAV], [72, 74, 5, TURQ]].forEach(function (m) {
        add("circle", { cx: m[0], cy: m[1], r: m[2], fill: m[3], stroke: INK, "stroke-width": 2.5 });
      });
    } else if (id === "cloak") {
      add("path", { d: "M62,124 C48,150 44,172 48,192 L152,192 C156,172 152,150 138,124 C120,138 80,138 62,124 Z", fill: LAVD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
      add("path", { d: "M62,124 C80,136 120,136 138,124", fill: "none", stroke: GOLD, "stroke-width": 4, "stroke-linecap": "round" });
    } else if (id === "wings") {
      [-1, 1].forEach(function (s) {
        add("path", { d: "M" + (100 + s * 40) + ",132 C" + (100 + s * 76) + ",112 " + (100 + s * 84) + ",140 " + (100 + s * 62) + ",158 C" + (100 + s * 52) + ",166 " + (100 + s * 42) + ",152 " + (100 + s * 40) + ",132 Z", fill: "#FFFFFF", stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
        add("path", { d: "M" + (100 + s * 50) + ",138 C" + (100 + s * 64) + ",134 " + (100 + s * 68) + ",144 " + (100 + s * 60) + ",152", fill: "none", stroke: TURQ, "stroke-width": 2.5, "stroke-linecap": "round" });
      });
    } else if (id === "glow") {
      add("ellipse", { cx: 100, cy: 124, rx: 74, ry: 84, fill: GOLD, opacity: .16 });
      add("ellipse", { cx: 100, cy: 124, rx: 58, ry: 68, fill: GOLD, opacity: .16 });
    } else if (id === "bow") {
      var b = S("g", { transform: "translate(168,112) rotate(-15)" });
      b.appendChild(S("path", { d: "M0,0 L-15,-9 L-15,9 Z", fill: ROSE, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      b.appendChild(S("path", { d: "M0,0 L15,-9 L15,9 Z", fill: ROSE, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      b.appendChild(S("circle", { r: 4.5, fill: ROSED, stroke: INK, "stroke-width": 2 }));
      g.appendChild(b);
    } else if (id === "tailRibbon") {
      var r = S("g", { transform: "translate(156,142) rotate(22)" });
      r.appendChild(S("rect", { x: -9, y: -4, width: 18, height: 8, rx: 4, fill: TURQ, stroke: INK, "stroke-width": 2.5 }));
      r.appendChild(S("path", { d: "M4,3 L12,14 L2,10 Z", fill: TURQ, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
      g.appendChild(r);
    } else if (id === "hornColor") {
      add("path", { d: "M92,50 L100,12 L108,50 Q100,56 92,50 Z", fill: TURQ, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
      add("path", { d: "M96,30 L104,27 M98,21 L102,19", stroke: "#FFFFFF", "stroke-width": 2.5, "stroke-linecap": "round", fill: "none", opacity: .8 });
    }
    return g;
  }

  /* ---------- Герой ---------- */
  function heroSvg() {
    var svg = S("svg", { class: "wrd-svg", viewBox: "0 0 200 210" });
    function add(tag, a) { svg.appendChild(S(tag, a)); }
    var back = S("g", { class: "wrd-back" });
    svg.appendChild(back);
    add("ellipse", { cx: 100, cy: 198, rx: 54, ry: 8, fill: INK, opacity: .12 });
    add("path", { d: "M142,150 C168,148 178,128 168,112 C162,103 151,106 149,115", fill: "none", stroke: LAV, "stroke-width": 11, "stroke-linecap": "round" });
    add("circle", { cx: 168, cy: 112, r: 8, fill: ROSE, stroke: INK, "stroke-width": 2.5 });
    var tailDeco = S("g", { class: "wrd-taildeco" });
    svg.appendChild(tailDeco);
    add("ellipse", { cx: 100, cy: 152, rx: 46, ry: 40, fill: CREAM, stroke: INK, "stroke-width": 3 });
    add("ellipse", { cx: 100, cy: 162, rx: 26, ry: 22, fill: "#FFFFFF", opacity: .75 });
    [[70, 186, 15, 9], [130, 186, 15, 9], [88, 184, 9, 12]].forEach(function (p) {
      add("ellipse", { cx: p[0], cy: p[1], rx: p[2], ry: p[3], fill: CREAM, stroke: INK, "stroke-width": 3 });
    });
    add("ellipse", { class: "wrd-paw-r", cx: 112, cy: 184, rx: 9, ry: 12, fill: CREAM, stroke: INK, "stroke-width": 3 });
    var walk = S("g", { class: "wrd-walk" });
    walk.appendChild(S("ellipse", { cx: 121, cy: 171, rx: 9, ry: 12, transform: "rotate(-28 121 171)", fill: CREAM, stroke: INK, "stroke-width": 3 }));
    walk.appendChild(S("path", { d: "M36,146 Q28,150 30,158 M42,160 Q34,164 36,172", fill: "none", stroke: LAV, "stroke-width": 3, "stroke-linecap": "round", opacity: .7 }));
    svg.appendChild(walk);
    add("path", { d: "M64,72 L56,24 L88,54 Q74,60 64,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add("path", { d: "M136,72 L144,24 L112,54 Q126,60 136,72 Z", fill: CREAM, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add("path", { d: "M63,50 L60,33 L75,45 Q68,48 63,50 Z", fill: ROSE });
    add("path", { d: "M137,50 L140,33 L125,45 Q132,48 137,50 Z", fill: ROSE });
    add("circle", { cx: 100, cy: 92, r: 44, fill: CREAM, stroke: INK, "stroke-width": 3 });
    add("path", { d: "M92,50 L100,12 L108,50 Q100,56 92,50 Z", fill: GOLD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
    add("path", { d: "M96,30 L104,27 M98,21 L102,19", stroke: "#EFA93B", "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" });
    var hornLayer = S("g", { class: "wrd-hornlayer" });
    svg.appendChild(hornLayer);
    add("path", { d: "M56,96 L72,99 M56,108 L72,105 M144,96 L128,99 M144,108 L128,105", stroke: INK, "stroke-width": 2, opacity: .55, "stroke-linecap": "round", fill: "none" });
    add("circle", { cx: 72, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    add("circle", { cx: 128, cy: 106, r: 6, fill: ROSE, opacity: .55 });
    add("path", { d: "M96,101 Q100,98 104,101 Q100,107 96,101 Z", fill: ROSED });
    var idle = S("g", { class: "wrd-face-idle" });
    [[82, 90], [118, 90]].forEach(function (e) {
      idle.appendChild(S("circle", { cx: e[0], cy: e[1], r: 7, fill: INK }));
      idle.appendChild(S("circle", { cx: e[0] + 2.5, cy: e[1] - 2.5, r: 2.4, fill: "#fff" }));
    });
    idle.appendChild(S("path", { d: "M100,106 Q96,112 90,109 M100,106 Q104,112 110,109", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" }));
    svg.appendChild(idle);
    var joy = S("g", { class: "wrd-face-joy" });
    joy.appendChild(S("path", { d: "M74,90 Q82,82 90,90 M110,90 Q118,82 126,90", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" }));
    joy.appendChild(S("path", { d: "M88,106 A12,10 0 0 0 112,106 Z", fill: ROSED, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    svg.appendChild(joy);
    var sad = S("g", { class: "wrd-face-sad" });
    sad.appendChild(S("path", { d: "M74,92 Q82,98 90,92 M110,92 Q118,98 126,92", stroke: INK, "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" }));
    sad.appendChild(S("path", { d: "M70,84 L88,78 M130,84 L112,78", stroke: INK, "stroke-width": 2.5, "stroke-linecap": "round", fill: "none" }));
    sad.appendChild(S("path", { d: "M92,114 Q100,107 108,114", stroke: INK, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" }));
    sad.appendChild(S("path", { d: "M76,100 Q70,109 76,113 Q82,109 76,100 Z", fill: "#9BE8F5", stroke: TURQ, "stroke-width": 2 }));
    svg.appendChild(sad);
    var top = S("g", { class: "wrd-top" });
    svg.appendChild(top);
    return { svg: svg, back: back, tailDeco: tailDeco, hornLayer: hornLayer, top: top };
  }

  /* ---------- Состояние надевания ---------- */
  function worn() { return U.save.state.deco.worn.slice(); }
  function isWorn(id) { return worn().indexOf(id) >= 0; }
  function wear(id, on) {
    if (!U.rewards.isUnlocked(id)) return false;
    U.save.update(function (s) {
      var i = s.deco.worn.indexOf(id);
      if (on && i < 0) {
        s.deco.worn = s.deco.worn.filter(function (w) { return SLOT[w] !== SLOT[id]; });
        s.deco.worn.push(id);
      } else if (!on && i >= 0) s.deco.worn.splice(i, 1);
    });
    refreshAll();
    return true;
  }
  function toggle(id) { wear(id, !isWorn(id)); }

  function paint(hero) {
    var w = worn();
    hero.back.textContent = "";
    hero.tailDeco.textContent = "";
    hero.hornLayer.textContent = "";
    hero.top.textContent = "";
    ["glow", "wings", "cloak"].forEach(function (id) { if (w.indexOf(id) >= 0) hero.back.appendChild(decoGroup(id)); });
    ["bow", "tailRibbon"].forEach(function (id) { if (w.indexOf(id) >= 0) hero.tailDeco.appendChild(decoGroup(id)); });
    if (w.indexOf("hornColor") >= 0) hero.hornLayer.appendChild(decoGroup("hornColor"));
    ["mane", "crown", "hat", "glasses"].forEach(function (id) { if (w.indexOf(id) >= 0) hero.top.appendChild(decoGroup(id)); });
  }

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
  function refreshAll() { mounted.forEach(function (m) { paint(m.hero); }); }

  /* ---------- Экран гардероба ---------- */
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
        var icon = S("svg", { class: "wrd-icon", viewBox: CROP[d.id] || "0 0 200 210" });
        icon.appendChild(decoGroup(d.id));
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
    refreshAll: refreshAll, decoGroup: decoGroup, SLOT: SLOT
  };
})();