/* ============================================================
   achievements.js — достижения и бейджи (§7, §11).
   Пятнадцатый <script>.
   6 основных (прогресс в сейве) + 4 производных от статистики.
   track() идемпотентна: выдаёт один раз, особенные — через rewards.

   Изменения 0.4.3 (Э1):
   • Семья noLupa → noHint, название «Без подсказки»,
     прогресс берётся из streaks.noHint.
   • «Охотник» считается по stats.safeCaps — взятия без размена,
     а не по всем съеденным фигурам.
   • Три уровня на семью, 12 семей и новые рамки/ленты — Э3.
     Рисунок бейджа пока прежний, его меняет Э3.
============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el;
  var INK = "#3A2E55", GOLD = "#FFD166", CREAM = "#FFF6E9", LAVS = "#E9DDFB",
      ROSE = "#FF8FAB", TURQ = "#4ECDC4", LAV = "#A78BFA", GREEN = "#3DC96F";

  var LIST = [
    { id: "firstRescue", title: "Первое спасение", kid: "Спаси принцессу", stored: true },
    { id: "cleanPaws", title: "Чистые лапки", kid: "10 ходов без зевков", stored: true },
    { id: "hunter", title: "Охотник", kid: "10 взятий без размена", stored: true },
    { id: "shield", title: "Щит", kid: "10 спасений фигуры", stored: true },
    { id: "savior", title: "Спаситель королевства", kid: "5 принцесс", stored: true },
    { id: "noHint", title: "Без подсказки", kid: "10 ходов сам, без подсказки", stored: true },
    { id: "firstSteps", title: "Первые шаги", kid: "10 ходов", goal: 10 },
    { id: "stargazer", title: "Звездочёт", kid: "20 звёзд", goal: 20 },
    { id: "fashionista", title: "Модник", kid: "5 украшений", goal: 5 },
    { id: "persistent", title: "Настойчивость", kid: "3 миссии", goal: 3 }
  ];
  var onUnlock = null;

  function goalOf(a) { return a.stored ? CFG.ACH_GOALS[a.id] : a.goal; }

  function current(a, st) {
    if (!a.stored) {
      if (a.id === "firstSteps") return st.stats.moves;
      if (a.id === "stargazer") return st.stars;
      if (a.id === "fashionista") return st.deco.unlocked.length;
      var m = 0; Object.keys(st.modes).forEach(function (k) { m += st.modes[k].missions; });
      return m;
    }
    return st.ach.progress[a.id] || 0;
  }

  /* Пересчёт прогресса из сейва; вызывается игрой после событий. */
  function track() {
    var st = U.save.state;
    U.save.update(function (s) {
      var p = s.ach.progress;
      p.firstRescue = Math.min(s.princesses.length, CFG.ACH_GOALS.firstRescue);
      p.cleanPaws = Math.max(p.cleanPaws, s.streaks.clean);
      p.hunter = s.stats.safeCaps;
      p.shield = s.modes.shield.solved;
      p.savior = s.princesses.length;
      p.noHint = Math.max(p.noHint, s.streaks.noHint);
    });
    st = U.save.state;
    var fresh = [];
    LIST.forEach(function (a) {
      if (st.ach.unlocked.indexOf(a.id) >= 0) return;
      if (current(a, st) >= goalOf(a)) {
        U.save.update(function (s) { s.ach.unlocked.push(a.id); });
        if (U.rewards) U.rewards.grantSpecial(a.id);
        fresh.push(a);
      }
    });
    if (fresh.length) {
      U.audio.play("fanfare");
      U.fx.sparks(window.innerWidth / 2, window.innerHeight * 0.3, 20);
      U.fx.starFlash(window.innerWidth / 2, window.innerHeight * 0.3);
      if (onUnlock) fresh.forEach(function (a) { onUnlock(a); });
    }
    return fresh;
  }

  function progress(id) {
    var a = null;
    LIST.forEach(function (x) { if (x.id === id) a = x; });
    if (!a) return null;
    var st = U.save.state, g = goalOf(a), c = Math.min(current(a, st), g);
    return { cur: c, goal: g, done: st.ach.unlocked.indexOf(id) >= 0 };
  }
  function unlocked() { return U.save.state.ach.unlocked.slice(); }

  /* ---------- Бейджи ---------- */
  function icon(id, color) {
    var g = S("g", { fill: color, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" });
    function p(d, extra) {
      var a = { d: d }; if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
      g.appendChild(S("path", a));
    }
    if (id === "firstRescue") p("M32,58 L32,42 L41,50 L50,34 L59,50 L68,42 L68,58 Z");
    else if (id === "cleanPaws") {
      [[40, 40], [50, 36], [60, 40], [68, 48]].forEach(function (c) {
        g.appendChild(S("circle", { cx: c[0], cy: c[1], r: 5 }));
      });
      p("M50,50 C62,50 68,60 62,66 C56,72 44,72 38,66 C32,60 38,50 50,50 Z");
    }
    else if (id === "hunter") { p("M50,28 L56,40 L56,58 L44,58 L44,40 Z"); p("M36,58 L64,58 L64,64 L36,64 Z"); p("M46,64 L54,64 L54,72 L46,72 Z"); }
    else if (id === "shield") p("M50,30 L68,38 C68,58 60,68 50,72 C40,68 32,58 32,38 Z");
    else if (id === "savior") { p("M36,70 L36,44 L64,44 L64,70 Z"); p("M32,44 L50,26 L68,44 Z"); g.appendChild(S("rect", { x: 45, y: 54, width: 10, height: 16, rx: 5, fill: CREAM })); }
    else if (id === "noHint") {
      g.appendChild(S("circle", { cx: 46, cy: 46, r: 14, fill: "none", "stroke-width": 4 }));
      p("M56,56 L68,68", { fill: "none", "stroke-width": 5, "stroke-linecap": "round" });
      p("M32,66 L66,32", { fill: "none", stroke: "#FF5A5F", "stroke-width": 5, "stroke-linecap": "round" });
    }
    else if (id === "firstSteps") { g.appendChild(S("ellipse", { cx: 42, cy: 54, rx: 8, ry: 12 })); g.appendChild(S("ellipse", { cx: 58, cy: 44, rx: 8, ry: 12 })); }
    else if (id === "stargazer") p("M50,28 L57,44 L74,46 L61,57 L65,74 L50,65 L35,74 L39,57 L26,46 L43,44 Z");
    else if (id === "fashionista") { p("M50,50 L32,40 L32,60 Z"); p("M50,50 L68,40 L68,60 Z"); g.appendChild(S("circle", { cx: 50, cy: 50, r: 6, fill: ROSE })); }
    else p("M38,28 L38,72 M38,30 L66,38 L38,48 Z");
    return g;
  }

  function badgeSvg(id, done) {
    var svg = S("svg", { class: "ach-badge" + (done ? " done" : ""), viewBox: "0 0 100 100" });
    svg.appendChild(S("path", { d: "M34,72 L28,92 L44,84 L50,96 L56,84 L72,92 L66,72 Z", fill: done ? ROSE : LAVS, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    svg.appendChild(S("circle", { cx: 50, cy: 48, r: 34, fill: done ? GOLD : LAVS, stroke: INK, "stroke-width": 3 }));
    svg.appendChild(S("circle", { cx: 50, cy: 48, r: 26, fill: done ? CREAM : "#EFEBF7", stroke: INK, "stroke-width": 2 }));
    var ic = icon(id, done ? TURQ : "#B9AED6");
    ic.setAttribute("transform", "translate(0,-2)");
    svg.appendChild(ic);
    return svg;
  }

  /* ---------- Экран достижений ---------- */
  function mountScreen(container) {
    container.textContent = "";
    var root = E("div", { class: "ach" });
    var grid = E("div", { class: "ach-grid" });
    root.appendChild(grid); container.appendChild(root);
    function draw() {
      grid.textContent = "";
      LIST.forEach(function (a) {
        var pr = progress(a.id);
        var card = E("div", { class: "ach-card" + (pr.done ? " done" : "") });
        card.appendChild(badgeSvg(a.id, pr.done));
        card.appendChild(E("div", { class: "ach-title", text: a.title }));
        card.appendChild(E("div", { class: "ach-kid", text: a.kid }));
        var bar = E("div", { class: "ach-bar" });
        bar.appendChild(E("i", { style: { width: Math.round(pr.cur / pr.goal * 100) + "%" } }));
        card.appendChild(bar);
        card.appendChild(E("div", { class: "ach-count", text: pr.done ? "готово!" : pr.cur + " / " + pr.goal }));
        grid.appendChild(card);
      });
    }
    draw();
    return { refresh: draw, destroy: function () { root.remove(); } };
  }

  U.achievements = {
    list: LIST, track: track, progress: progress, unlocked: unlocked,
    badgeSvg: badgeSvg, mountScreen: mountScreen,
    setOnUnlock: function (fn) { onUnlock = fn; }
  };
})();
