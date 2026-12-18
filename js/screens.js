/* ============================================================
   screens.js — оболочка и экраны (§8). Шестнадцатый <script>.
   Титул, режимы, игра, гардероб, достижения, замок, уголок
   родителей. Экранные подписки — util.on (offAll при смене),
   постоянная панель — нативно. Игровой экран монтируется один раз.
   Ход делается сразу по клику на клетку: тексты родителей
   не упоминают подтверждение хода.

   Изменения 0.4.0:
   • Э1 (первая правка): таблица родителей читает stats.hint,
     подпись «Подсказок».
   • Э3 (вторая правка): тост о награде называет уровень
     (Бронза/Серебро/Золото), кнопка «Награды» в шапке показывает
     счётчик «получено/36» и обновляется вместе с HUD.

   Блок A (третья правка):
   • Настроение кота — один голос: экран передаёт героя игре
     (U.game.setHeroApi), команды идут через U.game.mood.

   Блок A, доделка (четвёртая правка):
   • Подмигивание по таймеру: один setInterval раз в 7 секунд,
     только пока показан игровой экран и фаза idle; снимается
     при уходе с игрового экрана.

   Перекомпоновка (пятая правка):
   • Шапка в два ряда: первый — навигация и звук справа,
     название убрано; второй — плашка контекста слева, строка
     состояния по центру, звёзды справа.
   • Плашка и состояние живут в шапке только на игровом экране:
     игра отдаёт их узлы через placeGameHud, экран прячет их
     места на остальных экранах.

   Блок C (шестая правка):
   • Кнопка звука — иконкой-эмодзи: начальный знак 🔊, дальше
     состояние ведёт audio.syncBtn (🔊/🔇); data-state и title
     прежние, стилизация выключенного состояния не меняется.

   Блок D (седьмая правка):
   • Обучение убрано из проекта полностью: функция scrLearn,
     кнопка «Обучение» в навигации, кнопка «Как играть» на титуле,
     ветка show("learn") и рисунки learnPic удалены.

   Блок D (восьмая правка):
   • Новая статичная сцена титула и замка: замок с принцессой
     в окне, два огра-стража у стен, главный огр у ворот держит
     шахматную доску и встречает кота-единорога. Без анимаций
     и без SVG-фильтров; полотно 960×220 прежнее.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util, E = util.el, S = util.svg, on = util.on;
var INK = "#3A2E55", CREAM = "#FFF6E9", GOLD = "#FFD166", ROSE = "#FF8FAB",
    LAV = "#A78BFA", LAVD = "#7C5FD3", TURQ = "#4ECDC4";
var app = null, screenEl = null, hudStars = null, navBtns = {};
var currentId = null, currentApi = null;
var gameHost = null, gameMounted = false, gameT0 = 0;
var gameHeroApi = null;
var winkTimer = 0;
var toastBox = null;
var ctxSlot = null, statusSlot = null;

/* ---------- Декоративная сцена ----------
   Блок D: статичная картина «осада замка». Замок с принцессой
   в окне, стражи-огры у стен, главный огр у ворот с шахматной
   доской встречает кота-единорога. Небо лавандовое, холмы
   бирюзовые, тропинка золотая — палитра проекта. */
function sceneSvg() {
  var s = S("svg", { class: "scr-scene", viewBox: "0 0 960 220" });
  function a(t, at) { s.appendChild(S(t, at)); }
  function grp(at) { var n = S("g", at); s.appendChild(n); return n; }
  function ga(parent, t, at) { parent.appendChild(S(t, at)); }
  /* небо и солнце */
  a("rect", { width: 960, height: 220, fill: "#CDBBF7" });
  a("circle", { cx: 110, cy: 56, r: 34, fill: "#FFE9A8", stroke: GOLD, "stroke-width": 5 });
  /* холмы */
  a("path", { d: "M0,150 Q240,100 480,145 Q720,190 960,140 L960,220 L0,220 Z", fill: "#8FE3D4" });
  a("path", { d: "M0,180 Q300,140 600,178 Q800,200 960,178 L960,220 L0,220 Z", fill: "#63CDBB" });
  /* золотая тропинка к воротам */
  a("path", { d: "M60,208 C240,196 400,180 560,186", fill: "none", stroke: GOLD, "stroke-width": 14, "stroke-linecap": "round" });

  /* Огр: тельце, голова с ушами, золотые глаза, клыки.
     board=true — держит перед собой шахматную доску 4×4. */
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

  /* Замок: главная башня с конусной крышей и флагом, две
     боковые башенки, окно с принцессой и ворота внизу. */
  var c = grp({ transform: "translate(660,30)" });
  ga(c, "rect", { x: -94, y: 74, width: 32, height: 116, rx: 4, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-102,78 L-78,44 L-54,78 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "rect", { x: 62, y: 74, width: 32, height: 116, rx: 4, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M54,78 L78,44 L102,78 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "rect", { x: -40, y: 44, width: 80, height: 146, rx: 6, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-52,48 L0,-12 L52,48 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" });
  ga(c, "path", { d: "M0,-12 L0,-30", stroke: INK, "stroke-width": 3, "stroke-linecap": "round" });
  ga(c, "path", { d: "M0,-30 L22,-23 L0,-16 Z", fill: TURQ, stroke: INK, "stroke-width": 2.5 });
  /* окно с принцессой: платье, личико, волосы и корона */
  ga(c, "path", { d: "M-15,102 L-15,80 A15,15 0 0 1 15,80 L15,102 Z", fill: LAVD, stroke: INK, "stroke-width": 3 });
  ga(c, "path", { d: "M-9,102 L0,88 L9,102 Z", fill: ROSE, stroke: INK, "stroke-width": 2 });
  ga(c, "circle", { cx: 0, cy: 84, r: 8, fill: "#FFE8D6", stroke: INK, "stroke-width": 2 });
  ga(c, "path", { d: "M-8,80 Q0,72 8,80 L8,76 Q0,68 -8,76 Z", fill: "#F0A93C", stroke: INK, "stroke-width": 1.5 });
  ga(c, "path", { d: "M-5,74 L-3,68 L0,72 L3,68 L5,74 Z", fill: GOLD, stroke: INK, "stroke-width": 1.5 });
  ga(c, "circle", { cx: -3, cy: 84, r: 1.4, fill: INK });
  ga(c, "circle", { cx: 3, cy: 84, r: 1.4, fill: INK });
  /* ворота */
  ga(c, "path", { d: "M-14,190 L-14,168 A14,14 0 0 1 14,168 L14,190 Z", fill: LAVD, stroke: INK, "stroke-width": 3 });

  /* стражи у стен и главный огр у ворот с доской */
  ogre(540, 168, 0.8, false);
  ogre(790, 168, 0.8, false);
  ogre(430, 158, 1.05, true);
  /* кот-единорог встречает огра: тельце, хвост, голова с рогом */
  var h = grp({ transform: "translate(300,168)" });
  ga(h, "path", { d: "M18,6 C30,2 34,-8 32,-16", fill: "none", stroke: CREAM, "stroke-width": 7, "stroke-linecap": "round" });
  ga(h, "path", { d: "M24,2 L30,-2 M30,-8 L34,-12", stroke: LAV, "stroke-width": 4, "stroke-linecap": "round" });
  ga(h, "ellipse", { cx: 0, cy: 8, rx: 20, ry: 15, fill: CREAM, stroke: INK, "stroke-width": 3 });
  h.appendChild(catGlyph(0, -14, 14));
  return s;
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
  } else {
    s.appendChild(S("path", { d: "M20,4 L34,10 C34,26 28,34 20,37 C12,34 6,26 6,10 Z", fill: ROSE, stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }));
    s.appendChild(S("path", { d: "M20,12 L20,28 M13,18 L27,18", stroke: CREAM, "stroke-width": 3, "stroke-linecap": "round" }));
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

/* ---------- Тосты ---------- */
function toast(text) {
  if (!toastBox) return;
  var t = E("div", { class: "scr-toast", text: text });
  toastBox.appendChild(t);
  setTimeout(function () { t.classList.add("out"); }, 2200);
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2600);
}

/* ---------- Герой рядом с доской ----------
   Экран монтирует героя один раз и передаёт его игре: дальше
   настроением командует только U.game.mood (один голос). */
function ensureGameHero() {
  if (gameHeroApi || !gameHost) return;
  var slot = gameHost.querySelector(".game-hero");
  if (!slot) return;
  slot.textContent = "";
  gameHeroApi = U.wardrobe.mountHero(slot, "idle");
  if (U.game && U.game.setHeroApi) U.game.setHeroApi(gameHeroApi);
}
function gameMood(m, back) {
  if (U.game && U.game.mood) U.game.mood(m, back);
}

/* ---------- Подмигивание по таймеру ----------
   Один повторяющийся таймер на игровой экран. Тикает только в
   покое: во время хода, реакции огра и сундука фаза не idle,
   и подмигивание не влезает. Снимается при уходе с экрана. */
function startWink() {
  stopWink();
  winkTimer = setInterval(function () {
    if (currentId !== "game") return;
    var st = U.game && U.game.state ? U.game.state() : null;
    if (st && st.phase === "idle") gameMood("wink", true);
  }, 7000);
}
function stopWink() {
  if (winkTimer) { clearInterval(winkTimer); winkTimer = 0; }
}

/* ---------- Панель ---------- */
function updateHud() {
  if (hudStars) hudStars.textContent = "★ " + U.save.state.stars;
  if (navBtns.achievements && U.achievements) {
    navBtns.achievements.textContent = "Награды · " + U.achievements.earned() + "/" + U.achievements.total;
  }
  Object.keys(navBtns).forEach(function (id) {
    navBtns[id].classList.toggle("active", id === currentId);
  });
}
/* Игра отдаёт сюда плашку контекста и строку состояния:
   они живут во втором ряду шапки, слева и по центру. */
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
  [["modes", "Карта"], ["wardrobe", "Гардероб"], ["achievements", "Награды"],
   ["castle", "Замок"], ["parents", "Родителям"]].forEach(function (n) {
    var b = E("button", { class: "btn scr-navbtn", type: "button", text: n[1] });
    b.addEventListener("click", function () { U.audio.play("click"); show(n[0]); });
    navBtns[n[0]] = b;
    nav.appendChild(b);
  });
  row1.appendChild(nav);
  /* Кнопка звука — иконкой-эмодзи: начальный знак 🔊, дальше
     состояние ведёт audio.syncBtn (🔊/🔇). */
  var snd = E("button", { class: "btn scr-sound", type: "button", text: "🔊" });
  row1.appendChild(snd);
  bar.appendChild(row1);
  var row2 = E("div", { class: "scr-bar-row scr-bar-row2" });
  ctxSlot = E("div", { class: "scr-bar-ctx" });
  statusSlot = E("div", { class: "scr-bar-status" });
  var starsSlot = E("div", { class: "scr-bar-stars" });
  hudStars = E("div", { class: "scr-stars", text: "★ 0" });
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
  w.appendChild(sceneSvg());
  var heroBox = E("div", { class: "scr-title-hero" });
  var hero = U.wardrobe.mountHero(heroBox, "joy");
  w.appendChild(heroBox);
  w.appendChild(E("h1", { text: "Единорого-коты спасают принцессу" }));
  w.appendChild(E("p", { class: "scr-lead", text: "Проверь доску — и шаг за шагом к башне!" }));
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
      meta = "уровень " + md.level + " · миссий " + md.missions;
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
      /* Если задачи ещё не было, show("game") уже стартовал её
         тем же режимом и уровнем — второй makeTask не нужен. */
      if (hadTask) U.game.start(m.id, fresh.level, null);
    });
    grid.appendChild(card);
  });
  w.appendChild(grid);
  var left = CFG.TRAIL_LENGTH - st.trail;
  var trail = E("div", { class: "scr-trailbar" });
  for (var i = 0; i < CFG.TRAIL_LENGTH; i++) {
    trail.appendChild(E("span", { class: "trail-step" + (i < st.trail ? " done" : "") }));
  }
  trail.appendChild(E("span", { class: "trail-tower", text: "🏰" }));
  trail.appendChild(E("span", { class: "scr-trail-label", text: "до башни " + left + " " + util.plural(left, "шаг", "шага", "шагов") }));
  w.appendChild(trail);
  return { el: w };
}
function scrCastle() {
  var st = U.save.state;
  var w = E("div", { class: "scr-castle" });
  w.appendChild(sceneSvg());
  w.appendChild(E("h2", { text: "Замок спасённых принцесс" }));
  if (!st.princesses.length) {
    w.appendChild(E("p", { class: "scr-lead", text: "Пока пусто. Дойди до башни — и первая принцесса появится здесь." }));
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
  return { el: w };
}
function scrParents() {
  var st = U.save.state, s = st.stats;
  var acc = s.moves ? Math.round(s.safe / s.moves * 100) : 0;
  var w = E("div", { class: "scr-parents" });
  w.appendChild(E("h2", { text: "Уголок родителей" }));
  w.appendChild(E("p", { class: "scr-lead", text: "Тренажёр тренирует не правила, а привычку: выбрал → проверил → пошёл. Подсказка в начале каждой задачи заблокирована и открывается после первого зевка: красные кольца — клетки под боем огров, зелёные — под защитой своих. До первой ошибки ребёнок смотрит на доску сам, поэтому привычка проверять вырастает из опыта, а не из принуждения." }));
  var tbl = E("div", { class: "scr-stats" });
  [["Ходов", s.moves], ["Безопасных", s.safe], ["Зевков", s.blunders],
   ["Точность", acc + "%"], ["Подсказок", s.hint], ["Взятий", s.captures],
   ["Съедено огров", st.eaten], ["Звёзд", st.stars],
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

/* ---------- Обёртка для экранов со своим API ---------- */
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
  stopWink();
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
    gameMood("idle");
    startWink();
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
  U.game.setHooks({
    solved: function () { updateHud(); gameMood("joy", true); },
    blunder: function () { updateHud(); gameMood("sad", true); },
    mission: function () {
      updateHud();
      gameMood("joy");
      if (gameHeroApi) gameHeroApi.refresh();
      toast("Принцесса спасена!");
    }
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
