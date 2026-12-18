/* ============================================================
   screens.js — оболочка и экраны (§8). Шестнадцатый <script>.
   Титул, режимы, игра, гардероб, достижения, замок, обучение,
   уголок родителей. Экранные подписки — util.on (offAll при смене),
   постоянная панель — нативно. Игровой экран монтируется один раз.
   Ход делается сразу по клику на клетку: тексты обучения и
   родителей не упоминают подтверждение хода.

   Изменения 0.4.0:
   • Э1 (первая правка): таблица родителей читает stats.hint,
     подпись «Подсказок».
   • Э3 (вторая правка): тост о награде называет уровень
     (Бронза/Серебро/Золото), кнопка «Награды» в шапке показывает
     счётчик «получено/36» и обновляется вместе с HUD.
   • Методические тексты и обучение ещё говорят «Котик» —
     их приводит к слову «Подсказка» Э10.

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

/* ---------- Декоративная сцена ---------- */
function sceneSvg() {
  var s = S("svg", { class: "scr-scene", viewBox: "0 0 960 220" });
  function a(t, at) { s.appendChild(S(t, at)); }
  a("rect", { width: 960, height: 220, fill: "#CDBBF7" });
  a("circle", { cx: 110, cy: 56, r: 34, fill: "#FFE9A8", stroke: GOLD, "stroke-width": 5 });
  a("path", { d: "M0,150 Q240,100 480,145 Q720,190 960,140 L960,220 L0,220 Z", fill: "#8FE3D4" });
  a("path", { d: "M0,180 Q300,140 600,178 Q800,200 960,178 L960,220 L0,220 Z", fill: "#63CDBB" });
  a("path", { d: "M60,208 C260,192 420,168 700,182", fill: "none", stroke: GOLD, "stroke-width": 14, "stroke-linecap": "round" });
  var g = S("g", { transform: "translate(780,70)" });
  g.appendChild(S("rect", { x: -30, y: 40, width: 60, height: 110, rx: 6, fill: "#F3E7FF", stroke: INK, "stroke-width": 3 }));
  g.appendChild(S("path", { d: "M-42,44 L0,-16 L42,44 Z", fill: ROSE, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
  g.appendChild(S("path", { d: "M0,-16 L0,-34", stroke: INK, "stroke-width": 3, "stroke-linecap": "round" }));
  g.appendChild(S("path", { d: "M0,-34 L22,-27 L0,-20 Z", fill: TURQ, stroke: INK, "stroke-width": 2.5 }));
  g.appendChild(S("path", { d: "M-12,150 L-12,132 A12,12 0 0 1 12,132 L12,150 Z", fill: LAVD, stroke: INK, "stroke-width": 2.5 }));
  s.appendChild(g);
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
function learnPic(step) {
  var s = S("svg", { class: "scr-learn-pic", viewBox: "0 0 240 90" });
  for (var i = 0; i < 4; i++) {
    s.appendChild(S("rect", { x: 20 + i * 50, y: 15, width: 50, height: 50, fill: i % 2 ? "#b58863" : "#f0d9b5", stroke: INK, "stroke-width": 2 }));
  }
  if (step === 0) {
    s.appendChild(catGlyph(45, 42, 13));
    [95, 145].forEach(function (x) {
      s.appendChild(S("circle", { cx: x, cy: 40, r: 7, fill: INK, opacity: .35 }));
    });
  } else if (step === 1) {
    /* Карта подсказки: слева своя защита (зелёное кольцо),
       справа угроза огра (красное кольцо). */
    s.appendChild(catGlyph(45, 42, 13));
    s.appendChild(S("rect", { x: 72, y: 17, width: 46, height: 46, rx: 8, fill: "none", stroke: "#3DC96F", "stroke-width": 4 }));
    s.appendChild(S("line", { x1: 58, y1: 40, x2: 70, y2: 40, stroke: "#3DC96F", "stroke-width": 5, "stroke-linecap": "round" }));
    s.appendChild(S("rect", { x: 122, y: 17, width: 46, height: 46, rx: 8, fill: "none", stroke: "#FF5A5F", "stroke-width": 4 }));
    s.appendChild(S("circle", { cx: 195, cy: 40, r: 14, fill: "#5A4470", stroke: INK, "stroke-width": 2.5 }));
    s.appendChild(S("line", { x1: 182, y1: 40, x2: 170, y2: 40, stroke: "#FF5A5F", "stroke-width": 5, "stroke-linecap": "round" }));
  } else {
    /* Ход сразу: фигура ушла со старой клетки по стрелке,
       галочка — ход сделан, подтверждения нет. */
    s.appendChild(S("circle", { cx: 45, cy: 40, r: 7, fill: INK, opacity: .25 }));
    s.appendChild(S("line", { x1: 60, y1: 40, x2: 110, y2: 40, stroke: TURQ, "stroke-width": 5, "stroke-linecap": "round" }));
    s.appendChild(S("path", { d: "M110,31 L126,40 L110,49 Z", fill: TURQ, stroke: INK, "stroke-width": 2, "stroke-linejoin": "round" }));
    s.appendChild(catGlyph(145, 42, 13));
    s.appendChild(S("path", { d: "M196,40 L206,50 L224,28", fill: "none", stroke: "#3DC96F", "stroke-width": 6, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  }
  return s;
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
   ["castle", "Замок"], ["learn", "Обучение"], ["parents", "Родителям"]].forEach(function (n) {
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
  var learn = E("button", { class: "btn", type: "button", text: "Как играть" });
  on(play, "click", function () { U.audio.play("click"); show("modes"); });
  on(learn, "click", function () { U.audio.play("click"); show("learn"); });
  row.appendChild(play);
  row.appendChild(learn);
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
function scrLearn() {
  var w = E("div", { class: "scr-learn" });
  w.appendChild(E("h2", { text: "Три шага: выбрал, проверил, пошёл" }));
  [["1. Выбери", "Нажми на свою фигуру — появятся кружки, куда можно пойти."],
   ["2. Котик подскажет", "Если ошибёшься, Котик откроет карту: красные кольца — клетки под боем огров, зелёные — под защитой наших."],
   ["3. Ходи", "Нажми на кружок — фигура пойдёт сразу. Хочешь другую фигуру — просто нажми на неё."]].forEach(function (s, i) {
    var row = E("div", { class: "scr-learnrow" });
    row.appendChild(learnPic(i));
    var tx = E("div", { class: "scr-learntext" });
    tx.appendChild(E("div", { class: "scr-learnstep", text: s[0] }));
    tx.appendChild(E("div", { class: "scr-learndesc", text: s[1] }));
    row.appendChild(tx);
    w.appendChild(row);
  });
  var go = E("button", { class: "btn big go", type: "button", text: "Понятно, играем" });
  on(go, "click", function () { U.audio.play("click"); show("modes"); });
  w.appendChild(go);
  return { el: w };
}
function scrParents() {
  var st = U.save.state, s = st.stats;
  var acc = s.moves ? Math.round(s.safe / s.moves * 100) : 0;
  var w = E("div", { class: "scr-parents" });
  w.appendChild(E("h2", { text: "Уголок родителей" }));
  w.appendChild(E("p", { class: "scr-lead", text: "Тренажёр тренирует не правила, а привычку: выбрал → проверил → пошёл. Подсказка Котика в начале каждой задачи заблокирована и открывается после первого зевка: красные кольца — клетки под боем огров, зелёные — под защитой своих. До первой ошибки ребёнок смотрит на доску сам, поэтому привычка проверять вырастает из опыта, а не из принуждения." }));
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
    else if (id === "learn") made = scrLearn();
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
