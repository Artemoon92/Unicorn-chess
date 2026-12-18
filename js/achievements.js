/* ============================================================
   achievements.js — достижения и бейджи (§7, §11).
   Пятнадцатый <script>.

   Изменения 0.4.0 (Э3):
   • 12 семей × 3 уровня = 36 наград. Пороги и порядок — в config.
   • Уровень семьи хранится в ach.tiers (0..3), прогресс — в
     ach.progress. Идемпотентно: повторный track ничего не выдаёт.
   • Бейдж различается не только цветом: форма рамки, лента,
     число точек внизу и подпись уровня.
   • «Охотник» — взятия без размена (stats.safeCaps).
     «Исследователь» — наименьший уровень среди трёх троп.
     «Спокойные лапы» — серия задач без ошибок.
   • Экран: счётчик «получено N из 36», фильтр по уровню,
     полученные первыми.
   • Золотой уровень даёт редкое/особое украшение через rewards.

   Блок D (вторая правка):
   • «Звездочёт» читает «всего заработано звёзд» (starsEarned),
     а не текущий остаток: трата звёзд на замки не откатывает
     уже полученные уровни награды.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util, S = util.svg, E = util.el, on = util.on;
  var INK = "#3A2E55", CREAM = "#FFF6E9", MUTED = "#DED6EE", MUTED_LINE = "#B9AED6";

  /* ---------- Семьи и их счётчики ----------
     streak: прогресс копится как максимум серии, иначе берётся
     текущее значение счётчика. */
  var FAMILIES = {
    rescue: {
      title: "Спаситель", kid: "Спасай принцесс",
      metric: function (s) { return s.princesses.length; }
    },
    cleanPaws: {
      title: "Чистые лапки", kid: "Ходы без зевков подряд", streak: true,
      metric: function (s) { return s.streaks.clean; }
    },
    hunter: {
      title: "Охотник", kid: "Взятия без размена",
      metric: function (s) { return s.stats.safeCaps; }
    },
    shield: {
      title: "Щит", kid: "Спасения своей фигуры",
      metric: function (s) { return s.modes.shield.solved; }
    },
    noHint: {
      title: "Без подсказки", kid: "Ходы сам, без подсказки", streak: true,
      metric: function (s) { return s.streaks.noHint; }
    },
    firstSteps: {
      title: "Первые шаги", kid: "Всего ходов",
      metric: function (s) { return s.stats.moves; }
    },
    stargazer: {
      title: "Звездочёт", kid: "Собранные звёзды",
      metric: function (s) { return s.starsEarned; }
    },
    fashionista: {
      title: "Модник", kid: "Открытые украшения",
      metric: function (s) { return s.deco.unlocked.length; }
    },
    persistent: {
      title: "Настойчивость", kid: "Пройденные миссии",
      metric: function (s) {
        var n = 0;
        Object.keys(s.modes).forEach(function (k) { n += s.modes[k].missions; });
        return n;
      }
    },
    explorer: {
      title: "Исследователь", kid: "Уровень в каждой тропе",
      metric: function (s) {
        var min = CFG.LEVELS_PER_MODE;
        CFG.MODE_IDS.forEach(function (k) {
          if (s.modes[k] && s.modes[k].level < min) min = s.modes[k].level;
        });
        return min;
      }
    },
    firstTry: {
      title: "С первой попытки", kid: "Задачи без единой ошибки",
      metric: function (s) { return s.stats.firstTry; }
    },
    calmPaws: {
      title: "Спокойные лапы", kid: "Задачи без ошибок подряд", streak: true,
      metric: function (s) { return s.streaks.calmTasks; }
    }
  };

  var LIST = CFG.ACH_ORDER.map(function (id) {
    return { id: id, title: FAMILIES[id].title, kid: FAMILIES[id].kid };
  });
  var TOTAL = CFG.ACH_ORDER.length * CFG.ACH_TIERS.length;
  var onUnlock = null;

  function tierName(t) { return CFG.ACH_TIER_NAMES[CFG.ACH_TIERS[t - 1]] || ""; }
  function tierKid(t) { return CFG.ACH_TIER_KID[CFG.ACH_TIERS[t - 1]] || ""; }
  function tierPal(t) {
    return CFG.ACH_TIER_COLORS[CFG.ACH_TIERS[t - 1]] || { base: MUTED, dark: MUTED_LINE, light: "#EFEBF7" };
  }

  /* ---------- Прогресс ---------- */
  function progress(id) {
    var st = U.save.state, goals = CFG.ACH_GOALS[id];
    if (!goals) return null;
    var cur = st.ach.progress[id] || 0;
    var tier = st.ach.tiers[id] || 0;
    var goal = tier < 3 ? goals[tier] : goals[2];
    return { cur: cur, tier: tier, goal: goal, goals: goals, done: tier >= 3 };
  }
  function earned() {
    var st = U.save.state, n = 0;
    CFG.ACH_ORDER.forEach(function (id) { n += st.ach.tiers[id] || 0; });
    return n;
  }
  function unlocked() { return U.save.state.ach.unlocked.slice(); }

  function grantTier(id, tier) {
    U.save.update(function (s) {
      s.ach.tiers[id] = tier;
      var key = id + ":" + tier;
      if (s.ach.unlocked.indexOf(key) < 0) s.ach.unlocked.push(key);
    });
    if (U.rewards) U.rewards.grantSpecial(id, tier);
  }

  /* Пересчёт из сейва; вызывается игрой после событий и на старте. */
  function track() {
    U.save.update(function (s) {
      CFG.ACH_ORDER.forEach(function (id) {
        var f = FAMILIES[id], v = f.metric(s);
        s.ach.progress[id] = f.streak ? Math.max(s.ach.progress[id] || 0, v) : v;
      });
    });
    var st = U.save.state, fresh = [];
    CFG.ACH_ORDER.forEach(function (id) {
      var goals = CFG.ACH_GOALS[id];
      var cur = st.ach.progress[id] || 0;
      var have = st.ach.tiers[id] || 0;
      var reach = 0;
      while (reach < 3 && cur >= goals[reach]) reach++;
      for (var t = have + 1; t <= reach; t++) {
        grantTier(id, t);
        fresh.push({
          id: id, title: FAMILIES[id].title, tier: t,
          tierName: tierName(t), kid: FAMILIES[id].kid
        });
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

  /* ---------- Рисование бейджа ---------- */
  function poly(cx, cy, r, n, rot) {
    var pts = [], i, a;
    for (i = 0; i < n; i++) {
      a = (rot || -Math.PI / 2) + i * 2 * Math.PI / n;
      pts.push((cx + Math.cos(a) * r).toFixed(1) + "," + (cy + Math.sin(a) * r).toFixed(1));
    }
    return pts.join(" ");
  }
  function burst(cx, cy, r1, r2, n) {
    var d = "", i, a, r;
    for (i = 0; i < n * 2; i++) {
      a = -Math.PI / 2 + i * Math.PI / n;
      r = i % 2 ? r1 : r2;
      d += (i ? "L" : "M") + (cx + Math.cos(a) * r).toFixed(1) + (cy + Math.sin(a) * r).toFixed(1);
    }
    return d + "Z";
  }

  function icon(id, fill) {
    var g = S("g", { fill: fill, stroke: INK, "stroke-width": 2.4, "stroke-linejoin": "round", "stroke-linecap": "round" });
    function p(d, extra) {
      var a = { d: d };
      if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
      g.appendChild(S("path", a));
    }
    function c(cx, cy, r, extra) {
      var a = { cx: cx, cy: cy, r: r };
      if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
      g.appendChild(S("circle", a));
    }
    if (id === "rescue") {
      p("M36,70 L36,44 L64,44 L64,70 Z");
      p("M32,44 L50,26 L68,44 Z");
      g.appendChild(S("rect", { x: 45, y: 54, width: 10, height: 16, rx: 5, fill: CREAM, stroke: INK, "stroke-width": 2 }));
    } else if (id === "cleanPaws") {
      [[40, 40], [50, 36], [60, 40], [68, 48]].forEach(function (q) { c(q[0], q[1], 5); });
      p("M50,50 C62,50 68,60 62,66 C56,72 44,72 38,66 C32,60 38,50 50,50 Z");
    } else if (id === "hunter") {
      p("M50,28 L56,40 L56,58 L44,58 L44,40 Z");
      p("M36,58 L64,58 L64,64 L36,64 Z");
      p("M46,64 L54,64 L54,72 L46,72 Z");
    } else if (id === "shield") {
      p("M50,30 L68,38 C68,58 60,68 50,72 C40,68 32,58 32,38 Z");
      p("M50,40 L50,62 M42,50 L58,50", { fill: "none", stroke: CREAM, "stroke-width": 3 });
    } else if (id === "noHint") {
      c(46, 46, 14, { fill: "none", "stroke-width": 4 });
      p("M56,56 L68,68", { fill: "none", "stroke-width": 5 });
      p("M32,66 L66,32", { fill: "none", stroke: "#FF5A5F", "stroke-width": 5 });
    } else if (id === "firstSteps") {
      g.appendChild(S("ellipse", { cx: 42, cy: 56, rx: 8, ry: 12 }));
      g.appendChild(S("ellipse", { cx: 58, cy: 44, rx: 8, ry: 12 }));
    } else if (id === "stargazer") {
      p("M50,28 L57,44 L74,46 L61,57 L65,74 L50,65 L35,74 L39,57 L26,46 L43,44 Z");
    } else if (id === "fashionista") {
      p("M50,50 L32,40 L32,60 Z");
      p("M50,50 L68,40 L68,60 Z");
      c(50, 50, 6, { fill: "#FF8FAB" });
    } else if (id === "persistent") {
      p("M38,28 L38,72", { fill: "none", "stroke-width": 4 });
      p("M40,30 L68,38 L40,48 Z");
    } else if (id === "explorer") {
      c(50, 50, 20, { fill: "none", "stroke-width": 3.4 });
      p("M50,36 L56,50 L50,64 L44,50 Z");
      c(50, 50, 2.6, { fill: CREAM });
    } else if (id === "firstTry") {
      c(50, 50, 18, { fill: "none", "stroke-width": 3.2 });
      c(50, 50, 9, { fill: "none", "stroke-width": 3 });
      c(50, 50, 3, { fill: "#FF5A5F" });
      p("M62,38 L74,26 M68,26 L74,26 L74,32", { fill: "none", "stroke-width": 3 });
    } else {
      /* calmPaws: лапа со спокойным сердцем */
      [[40, 42], [50, 38], [60, 42]].forEach(function (q) { c(q[0], q[1], 4.6); });
      p("M50,52 C60,52 66,60 60,66 C55,71 45,71 40,66 C34,60 40,52 50,52 Z");
      p("M66,58 C63,54 58,56 60,60 C61,63 66,66 66,66 C66,66 71,63 72,60 C74,56 69,54 66,58 Z", { fill: "#FF8FAB" });
    }
    return g;
  }

  /* Бейдж: рамка, лента и точки различаются по уровню. */
  function badgeSvg(id, tier) {
    var t = tier || 0;
    var pal = tierPal(t);
    var cls = "ach-badge" + (t > 0 ? " done tier-" + CFG.ACH_TIERS[t - 1] : " tier-none");
    var svg = S("svg", { class: cls, viewBox: "0 0 100 100" });
    function a(tag, at) { svg.appendChild(S(tag, at)); return svg; }

    /* Лента */
    if (t === 0) {
      a("path", { d: "M36,70 L32,88 L44,82 L50,92 L56,82 L68,88 L64,70 Z", fill: "#EFEBF7", stroke: MUTED_LINE, "stroke-width": 2, "stroke-linejoin": "round" });
    } else if (t === 1) {
      a("path", { d: "M34,70 L28,92 L44,84 L50,96 L56,84 L72,92 L66,70 Z", fill: pal.base, stroke: INK, "stroke-width": 2.4, "stroke-linejoin": "round" });
    } else if (t === 2) {
      a("path", { d: "M30,68 L22,94 L38,86 L50,98 L62,86 L78,94 L70,68 Z", fill: pal.base, stroke: INK, "stroke-width": 2.4, "stroke-linejoin": "round" });
      a("path", { d: "M32,72 L68,72", stroke: pal.dark, "stroke-width": 4, "stroke-linecap": "round" });
    } else {
      a("path", { d: "M28,66 L18,96 L36,86 L50,100 L64,86 L82,96 L72,66 Z", fill: pal.base, stroke: INK, "stroke-width": 2.4, "stroke-linejoin": "round" });
      a("path", { d: "M30,70 L70,70", stroke: pal.dark, "stroke-width": 4.5, "stroke-linecap": "round" });
      a("path", { d: "M50,74 L53,80 L60,81 L55,86 L57,93 L50,89 L43,93 L45,86 L40,81 L47,80 Z", fill: pal.light, stroke: INK, "stroke-width": 1.6, "stroke-linejoin": "round" });
    }

    /* Рамка */
    if (t === 0) {
      a("circle", { cx: 50, cy: 48, r: 34, fill: "#F4F1FA", stroke: MUTED_LINE, "stroke-width": 2.6, "stroke-dasharray": "6 5" });
      a("circle", { cx: 50, cy: 48, r: 26, fill: "#EFEBF7", stroke: MUTED_LINE, "stroke-width": 1.6 });
    } else if (t === 1) {
      a("circle", { cx: 50, cy: 48, r: 34, fill: pal.base, stroke: INK, "stroke-width": 3 });
      a("circle", { cx: 50, cy: 48, r: 26, fill: CREAM, stroke: INK, "stroke-width": 2 });
    } else if (t === 2) {
      a("polygon", { points: poly(50, 48, 37, 6), fill: pal.base, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
      a("circle", { cx: 50, cy: 48, r: 28, fill: pal.light, stroke: INK, "stroke-width": 2 });
      a("circle", { cx: 50, cy: 48, r: 24, fill: CREAM, stroke: INK, "stroke-width": 1.8 });
    } else {
      a("path", { d: burst(50, 48, 30, 40, 12), fill: pal.base, stroke: INK, "stroke-width": 2.6, "stroke-linejoin": "round" });
      a("circle", { cx: 50, cy: 48, r: 28, fill: pal.light, stroke: INK, "stroke-width": 2 });
      a("circle", { cx: 50, cy: 48, r: 24, fill: CREAM, stroke: INK, "stroke-width": 1.8 });
    }

    var ic = icon(id, t > 0 ? pal.base : MUTED);
    ic.setAttribute("transform", "translate(0,-2)");
    svg.appendChild(ic);

    /* Точки уровня — различие не только цветом */
    for (var i = 0; i < t; i++) {
      a("circle", {
        cx: 50 + (i - (t - 1) / 2) * 9, cy: 66, r: 3,
        fill: pal.dark, stroke: INK, "stroke-width": 1.4
      });
    }
    return svg;
  }

  /* ---------- Экран наград ---------- */
  function mountScreen(container) {
    container.textContent = "";
    var root = E("div", { class: "ach" });
    var head = E("div", { class: "ach-head" });
    var total = E("div", { class: "ach-total" });
    var filters = E("div", { class: "ach-filters" });
    var grid = E("div", { class: "ach-grid" });
    var empty = E("p", { class: "ach-empty", text: "Пока нет наград этого уровня. Играй — и они появятся." });
    var filter = "all";

    head.appendChild(E("h2", { text: "Награды" }));
    head.appendChild(total);
    root.appendChild(head);
    root.appendChild(filters);
    root.appendChild(grid);
    root.appendChild(empty);
    container.appendChild(root);

    var btns = {};
    [["all", "Все"], ["bronze", "Бронза"], ["silver", "Серебро"], ["gold", "Золото"]].forEach(function (f) {
      var b = E("button", { type: "button", class: "btn ach-filter", text: f[1] });
      on(b, "click", function () {
        filter = f[0];
        U.audio.play("click");
        draw();
      });
      btns[f[0]] = b;
      filters.appendChild(b);
    });

    function rows() {
      var st = U.save.state;
      var list = CFG.ACH_ORDER.map(function (id, i) {
        var pr = progress(id);
        var frac = pr.goal ? Math.min(pr.cur / pr.goal, 1) : 0;
        return { id: id, i: i, pr: pr, frac: frac };
      });
      /* Полученные первыми: выше уровень, дальше ближе к следующему. */
      list.sort(function (a, b) {
        if (b.pr.tier !== a.pr.tier) return b.pr.tier - a.pr.tier;
        if (b.frac !== a.frac) return b.frac - a.frac;
        return a.i - b.i;
      });
      if (filter !== "all") {
        var want = CFG.ACH_TIERS.indexOf(filter) + 1;
        list = list.filter(function (r) { return r.pr.tier === want; });
      }
      return list;
    }

    function draw() {
      total.textContent = "Получено " + earned() + " из " + TOTAL;
      Object.keys(btns).forEach(function (k) {
        btns[k].classList.toggle("active", k === filter);
      });
      grid.textContent = "";
      var list = rows();
      empty.style.display = list.length ? "none" : "";
      list.forEach(function (r) {
        var pr = r.pr, f = FAMILIES[r.id];
        var card = E("div", {
          class: "ach-card" + (pr.tier > 0 ? " done tier-" + CFG.ACH_TIERS[pr.tier - 1] : "")
        });
        card.appendChild(badgeSvg(r.id, pr.tier));
        card.appendChild(E("div", { class: "ach-title", text: f.title }));
        card.appendChild(E("div", { class: "ach-kid", text: f.kid }));
        card.appendChild(E("div", {
          class: "ach-tier",
          text: pr.tier > 0 ? tierName(pr.tier) + " · " + tierKid(pr.tier) : "ещё не получена"
        }));
        var bar = E("div", { class: "ach-bar" });
        bar.appendChild(E("i", { style: { width: Math.round((pr.done ? 1 : r.frac) * 100) + "%" } }));
        card.appendChild(bar);
        card.appendChild(E("div", {
          class: "ach-count",
          text: pr.done ? "все три уровня!" : pr.cur + " / " + pr.goal
        }));
        grid.appendChild(card);
      });
    }
    draw();

    return { refresh: draw, destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); } };
  }

  U.achievements = {
    list: LIST, track: track, progress: progress, unlocked: unlocked,
    earned: earned, total: TOTAL, badgeSvg: badgeSvg, mountScreen: mountScreen,
    setOnUnlock: function (fn) { onUnlock = fn; }
  };
})();
