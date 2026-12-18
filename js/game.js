/* ============================================================
   game.js — игровой цикл (§4–§9). Одиннадцатый <script>.
   Владелец игрового экрана: доска + HUD + сундук.
   Ход делается сразу по клику на клетку или перетаскиванием —
   подтверждения хода нет. Оценка через modes.classify,
   наказание, миссия/награда.
   Подсказка: карта угроз и защит по всей доске; в начале
   каждой задачи заблокирована, открывается после первого зевка.
   Охота может быть в два хода: тропа и звезда — за всю задачу.
   Искомые фигуры не подсвечиваются: ребёнок ищет их сам.

   Изменения 0.4.1 (Э1):
   • stats.lupa → stats.hint, streaks.noLupa → streaks.noHint.
   • stats.safeCaps — взятия без размена (жертва без защиты,
     нашу фигуру после взятия не бьют), считается на стоящем ходе.
   • stats.firstTry и streaks.calmTasks — задача без единой ошибки
     и серия таких задач; середина двухходовой охоты не в счёт.

   Изменения 0.4.2 (Э2):
   • Награда рисуется в рамке СВОЕГО предмета (wardrobe.decoViewBox)
     с отступом: раньше общее окно 20 0 160 200 прижимало шляпу
     к верху овала, а плащ и крылья вываливались за него.
   • Повторный сундук сбрасывает переход без обратного проигрывания.
   • В подписи награды — редкость (редкое/особое).

   Блок A (третья правка):
   • Колонка огра и компактный значок на узком окне: matchMedia
     900 px, подписка нативная (постоянная), снимается в destroy.
     В покое огр неподвижен.
   • Кнопка «Подсказка» с замком и подписью «откроется после
     первой ошибки»; замок и подпись уходят при открытии.
   • Настроение кота — один путь: mood() через героя, которого
     передаёт screens (setHeroApi).
   • Реакции огра только после хода ребёнка: злость на верный ход,
     хохот на зевок, усмешка на «не цель»; возврат в покой по
     таймеру из общего списка, старт задачи гасит реакцию.
   • Звуки огра ogreLaugh/ogreGrowl/ogreSmirk (audio.js).
   • Тайминги 520/1500/800/900/900/700 не менялись — они шага B.

   Перекомпоновка (четвёртая правка):
   • Левая колонка сверху вниз: огр, под ним «Ещё раз», «Заново»
     и подсказка с подписью, затем сердечки и тропа, в самом низу
     кот. Огр у верхних горизонталей, кот у нижних.
   • Доска в центре; правой колонки нет.
   • Плашка контекста и строка состояния уезжают в шапку через
     U.screens.placeGameHud; пока экран не обновлён — живут
     в центральной колонке как раньше.

   Правки вида (пятая правка):
   • Подпись дебюта переписана: «Дебют: развивай фигуры,
     захватывай центр».

   Блок B (шестая правка):
   • Плавный ход временной копией за 180 мс (220 мс при взятии).
   • Оливковые метки последнего хода на двух клетках.
   • Ответ огра в наказании и втором шаге охоты тоже анимируется.
   • Метки гасятся при старте, рестарте и переходе шага.

   Блок D (седьмая правка):
   • Вместе со звездой за задачу растёт счётчик «всего заработано
     звёзд»: трата звёзд на замки не откатывает достижение
     «звездочёт». Остальной цикл не тронут.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util, E = util.el, S = util.svg;
var U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
var INK = "#3A2E55", GOLD = "#FFD166", GOLDD = "#EFA93B", CREAM = "#FFF6E9";
var START = {
  develop: "Дебют: развивай фигуры, захватывай центр",
  hunt: "Найди незащищённую фигуру огра и забери!",
  shield: "Найди свою фигуру под боем — защити или отступи!"
};
var root = null, board = null, els = {};
var task = null, map = null, selected = -1;
var phase = "idle", hearts = CFG.HEARTS_PER_TASK, errors = 0;
/* Подсказка: открыта ли (после первого зевка в задаче),
   показана ли карта сейчас, пользовались ли ей в этой задаче. */
var kittyOpen = false, kittyShown = false, kitUsed = false;
var timers = [];
var hooks = { solved: null, blunder: null, mission: null };
/* Один путь настроения: героя передаёт screens через setHeroApi. */
var heroApi = null, heroTimer = 0;
/* Огр: реакции только по событиям хода, возврат в покой по таймеру. */
var ogreApi = null, ogreTimer = 0;
var mql = null, mqlFn = null;

function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
function clearTimers() { timers.forEach(clearTimeout); timers.length = 0; }
function say(t) { els.status.textContent = t; }
function mood(m, back) {
  if (!heroApi) return;
  clearTimeout(heroTimer);
  heroApi.setMood(m);
  if (back) heroTimer = setTimeout(function () { if (heroApi) heroApi.setMood("idle"); }, 1400);
}
function ogreReact(m, ms, sound) {
  if (!ogreApi) return;
  if (ogreTimer) clearTimeout(ogreTimer);
  ogreApi.setMood(m);
  if (sound) U.audio.play(sound);
  ogreTimer = later(function () { ogreTimer = 0; if (ogreApi) ogreApi.setMood("idle"); }, ms);
}
function syncCompact() {
  if (!mql || !els.ogre) return;
  var on = mql.matches;
  if (ogreApi) ogreApi.setCompact(on);
  els.ogre.classList.toggle("compact", on);
}

/* ---------- HUD ---------- */
function renderHearts() {
  els.hearts.textContent = "";
  for (var i = 0; i < CFG.HEARTS_PER_TASK; i++) {
    els.hearts.appendChild(E("span", { class: "heart" + (i < hearts ? "" : " off"), text: "♥" }));
  }
}
function renderTrail() {
  var t = U.save.state.trail;
  els.trail.textContent = "";
  for (var i = 0; i < CFG.TRAIL_LENGTH; i++) {
    els.trail.appendChild(E("span", { class: "trail-step" + (i < t ? " done" : "") }));
  }
  els.trail.appendChild(E("span", { class: "trail-tower", text: "🏰" }));
}
function renderCtx() {
  var m = U.modes.get(task.mode);
  els.ctx.textContent = (m ? m.kid : task.mode) + " · уровень " + task.level;
}
function syncHint() {
  els.hintBtn.disabled = !kittyOpen;
  els.hintLock.style.display = kittyOpen ? "none" : "";
  els.hintNote.style.display = kittyOpen ? "none" : "";
}

/* ---------- Задача ---------- */
function start(mode, level, seed) {
  clearTimers();
  if (ogreApi) ogreApi.setMood("idle");
  ogreTimer = 0;
  mode = mode || U.save.state.currentMode;
  level = level || U.save.state.modes[mode].level;
  seed = seed == null ? util.randSeed() : seed;
  task = U.gen.makeTask(mode, level, seed);
  /* Защита плана охоты: ответ огра не должен есть фигуру ребёнка. */
  if (task.steps) {
    if (task.steps.length > 1 && task.steps[1].reply && task.steps[1].reply.capture) {
      task.steps = [task.steps[0]];
    }
    task.stepIndex = 0;
  }
  map = C.attackMap(task.pos);
  hearts = CFG.HEARTS_PER_TASK; errors = 0;
  kittyOpen = false; kitUsed = false;
  U.save.update(function (s) { s.currentMode = mode; });
  resetRitual();
  board.render(task.pos);
  board.last(null);
  renderHearts(); renderTrail(); renderCtx();
  mood("idle");
  if (C.inCheck(task.pos, U_)) {
    say("Шах! Защити короля.");
    board.mark({ target: C.kingSq(task.pos, U_) });
  } else if (mode === "hunt" && task.steps && task.steps.length > 1) {
    say("Охота в два хода: забери первую добычу!");
  } else {
    say(START[mode] || START.develop);
  }
}
function resetRitual() {
  phase = "idle"; selected = -1;
  kittyShown = false;
  board.clearGhost(); board.clearLines(); board.threats(null);
  board.setMoves([]); board.select(-1); board.mark({});
  board.last(null);
  board.setInteractive(true);
  syncHint();
}

/* ---------- Ввод доски ----------
   Клик по своей фигуре — выбор и кружки ходов.
   Клик по кружку — ход выполняется сразу. */
function onCell(i) {
  if (phase === "anim" || phase === "reward" || !task) return;
  var p = task.pos.b[i];
  if (p && p.s === U_) { selectPiece(i); return; }
  if (selected >= 0) {
    var m = C.legalFrom(task.pos, selected).filter(function (x) { return x.to === i; })[0];
    if (m) { doMove(m); return; }
  }
  board.select(-1); board.setMoves([]); selected = -1;
}
function selectPiece(i) {
  selected = i;
  board.select(i);
  board.setMoves(C.legalFrom(task.pos, i));
  say("Куда пойдёт?");
}

/* ---------- Подсказка ----------
   Карта угроз и защит по всей доске. Заблокирована в начале
   задачи, открывается первым зевком; повторное нажатие прячет. */
function kitty() {
  if (!kittyOpen || !task || phase === "anim" || phase === "reward") return;
  if (kittyShown) {
    board.threats(null);
    kittyShown = false;
    say("Подсказка спрятана. Теперь ходи!");
    return;
  }
  board.threats(map);
  kittyShown = true;
  kitUsed = true;
  U.save.update(function (s) { s.stats.hint++; });
  U.audio.play("sparkle");
  say("Красные клетки бьют огры, зелёные — защищают наши.");
}

/* ---------- Ход ---------- */
function cellCenter(i) {
  var grid = els.boardWrap.querySelector(".brd-grid") || els.boardWrap;
  var rect = grid.getBoundingClientRect();
  var cw = rect.width / 8, ch = rect.height / 8;
  return [rect.left + (C.fileOf(i) + .5) * cw, rect.top + (C.rankOf(i) + .5) * ch];
}
function doMove(m) {
  var e = C.evaluateMove(task.pos, m, map);
  var verdict = U.modes.classify(task, m, e);
  phase = "anim";
  board.setInteractive(false);
  board.clearLines();
  var piece = task.pos.b[m.from];
  U.audio.play(m.capture ? "capture" : "move");
  U.save.update(function (s) { s.stats.moves++; });
  
  /* Блок B: плавный ход временной копией; при взятии в момент удара
     играет крошки, затем перерисовка и метки последнего хода. */
  board.animate(m, piece, m.capture, {
    impact: function () {
      if (m.capture) U.fx.sparks.apply(null, cellCenter(m.to));
    },
    done: function () {
      board.render(e.pos);
      board.last({ from: m.from, to: m.to });
      if (verdict.kind === "blunder") return blunder(e, m);
      if (verdict.kind === "goal") return solved(e, m);
      return notGoal(verdict.msg);
    }
  });
}
function solved(e, m) {
  var mid = task.steps && task.stepIndex < task.steps.length - 1;
  ogreReact("angry", 700, "ogreGrowl");
  U.save.update(function (s) {
    s.stats.safe++; s.streaks.clean++;
    if (!kitUsed) s.streaks.noHint++; else s.streaks.noHint = 0;
    if (m.capture) {
      s.eaten++; s.stats.captures++;
      /* Взятие без размена: жертва без защиты, и нашу фигуру
         на новой клетке не бьют. */
      if (!e.victimGuarded && !e.moverAttacked) s.stats.safeCaps++;
    }
    if (!mid) {
      s.stars++;
      s.starsEarned++;
      s.modes[task.mode].solved++;
      s.trail = util.clamp(s.trail + CFG.STEP_SOLVED, CFG.TRAIL_MIN, CFG.TRAIL_LENGTH);
      /* Задача целиком без ошибок — и «с первой попытки»,
         и серия спокойных задач. Ошибка в задаче серию рвёт. */
      if (errors === 0) { s.stats.firstTry++; s.streaks.calmTasks++; }
      else s.streaks.calmTasks = 0;
    }
  });
  if (U.achievements) U.achievements.track();
  if (mid) {
    mood("joy", true);
    U.audio.play("sparkle");
    say("Есть первая добыча! Огр отвечает…");
    later(advanceStep, 900);
    return;
  }
  if (hooks.solved) hooks.solved(task, e);
  mood("joy", true);
  U.audio.play("step");
  renderTrail();
  say("Верно! Шаг к башне.");
  if (U.save.state.trail >= CFG.TRAIL_LENGTH) return later(mission, 700);
  later(function () { start(task.mode, task.level, null); }, 900);
}
/* Второй ход двухходовой охоты: тихий ответ огра уже посчитан
   генератором; показываем его стрелкой и открываем вторую добычу.
   Блок B: ответ огра анимируется временной копией. */
function advanceStep() {
  task.stepIndex++;
  var st = task.steps[task.stepIndex];
  task.pos = st.pos; task.good = st.good; task.traps = st.traps;
  task.map = st.map;
  task.hint = st.good[0] ? { piece: st.good[0].from, square: st.good[0].to } : null;
  map = C.attackMap(task.pos);
  board.render(task.pos);
  resetRitual();
  if (st.reply) {
    board.lines(st.reply.to, [st.reply.from], []);
    var replyPiece = st.pos.b[st.reply.from];
    board.animate(st.reply, replyPiece, st.reply.capture, {
      impact: function () {
        if (st.reply.capture) U.fx.sparks.apply(null, cellCenter(st.reply.to));
      },
      done: function () {
        board.render(st.pos);
        board.last({ from: st.reply.from, to: st.reply.to });
        U.audio.play("back");
        mood("idle");
        say("Огр ответил. Теперь забери вторую фигуру!");
      }
    });
  } else {
    U.audio.play("back");
    mood("idle");
    say("Огр ответил. Теперь забери вторую фигуру!");
  }
}
function notGoal(msg) {
  errors++;
  ogreReact("smirk", 600, "ogreSmirk");
  U.audio.play("hint");
  mood("idle");
  say(msg || "Хорошо, но найдём лучше.");
  if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.piece });
  later(function () {
    board.render(task.pos);
    resetRitual();
    if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
  }, 800);
}
function blunder(e, m) {
  hearts--; errors++;
  var justUnlocked = false;
  if (!kittyOpen) { kittyOpen = true; justUnlocked = true; }
  syncHint();
  ogreReact("laugh", 900, "ogreLaugh");
  U.save.update(function (s) {
    s.stats.blunders++; s.streaks.clean = 0; s.streaks.noHint = 0;
    s.modes[task.mode].blunders++;
    s.trail = util.clamp(s.trail + CFG.STEP_BLUNDER, CFG.TRAIL_MIN, CFG.TRAIL_LENGTH);
  });
  if (hooks.blunder) hooks.blunder(task, e);
  renderHearts(); renderTrail();
  mood("sad", true);
  U.audio.play("heart");
  U.fx.heartBreak.apply(null, cellCenter(m.to));
  U.fx.shake(els.boardWrap, 6, 320);
  var pm = U.gen.punishMove(e.pos, e);
  if (pm) {
    board.lines(pm.to, [pm.from], []);
    say("Огр с " + C.sqName(pm.from) + " съел фигуру!");
    later(function () {
      var punishPos = C.applyMove(e.pos, pm);
      var ogrePiece = e.pos.b[pm.from];
      /* Блок B: ответ огра анимируется временной копией. */
      board.animate(pm, ogrePiece, pm.capture, {
        impact: function () {
          U.audio.play("chomp");
          U.fx.crumbs.apply(null, cellCenter(pm.to));
        },
        done: function () {
          board.render(punishPos);
          board.last({ from: pm.from, to: pm.to });
          var softRestart = hearts <= 0;
          if (softRestart) {
            hearts = CFG.HEARTS_PER_TASK;
            renderHearts();
          }
          resetRitual();
          mood("idle");
          if (softRestart && justUnlocked) say("Начнём сначала. Подсказка открыта — нажми её!");
          else if (justUnlocked) say("Подсказка открыта! Нажми — увидишь угрозы и защиту.");
          else if (softRestart) say("Ничего! Попробуем снова.");
          if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
        }
      });
    }, 520);
  } else {
    say("Огр чуть не съел фигуру! Проверь защиту.");
    later(function () {
      var softRestart = hearts <= 0;
      if (softRestart) {
        hearts = CFG.HEARTS_PER_TASK;
        renderHearts();
      }
      board.render(task.pos);
      resetRitual();
      mood("idle");
      if (softRestart && justUnlocked) say("Начнём сначала. Подсказка открыта — нажми её!");
      else if (justUnlocked) say("Подсказка открыта! Нажми — увидишь угрозы и защиту.");
      else if (softRestart) say("Ничего! Попробуем снова.");
      if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
    }, 1500);
  }
}

/* ---------- Сундук ---------- */
function chestArt() {
  var art = S("svg", { class: "chest-art", viewBox: "0 0 120 96" });
  var body = S("g");
  body.appendChild(S("rect", { x: 14, y: 40, width: 92, height: 46, rx: 8, fill: GOLD, stroke: INK, "stroke-width": 3 }));
  body.appendChild(S("rect", { x: 17, y: 58, width: 86, height: 8, fill: GOLDD }));
  body.appendChild(S("rect", { x: 52, y: 52, width: 16, height: 18, rx: 3, fill: CREAM, stroke: INK, "stroke-width": 2.5 }));
  body.appendChild(S("circle", { cx: 60, cy: 61, r: 2.6, fill: INK }));
  var lid = S("g", { class: "chest-lid" });
  lid.appendChild(S("path", { d: "M14,40 L14,30 A46,26 0 0 1 106,30 L106,40 Z", fill: GOLDD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
  lid.appendChild(S("path", { d: "M22,32 A40,20 0 0 1 98,32", fill: "none", stroke: GOLD, "stroke-width": 4, "stroke-linecap": "round" }));
  art.appendChild(body);
  art.appendChild(lid);
  els.chestLid = lid;
  return art;
}
/* Рамка предмета с отступом: награда стоит по центру овала
   и не касается его края. Окно берём у гардероба — оно знает,
   где предмет лежит на герое. */
function paddedViewBox(id, k) {
  var p = String(U.wardrobe.decoViewBox(id)).split(/\s+/).map(Number);
  if (p.length !== 4 || p.some(function (n) { return !isFinite(n); })) return "0 0 200 210";
  var dx = p[2] * k, dy = p[3] * k;
  return [p[0] - dx, p[1] - dy, p[2] + dx * 2, p[3] + dy * 2].join(" ");
}
function showItem(item) {
  els.chestItem.textContent = "";
  if (!item) return;
  var svg = S("svg", {
    class: "chest-item-art",
    viewBox: paddedViewBox(item.id, 0.09),
    preserveAspectRatio: "xMidYMid meet"
  });
  svg.appendChild(U.wardrobe.decoGroup(item.id, 0));
  els.chestItem.appendChild(svg);
  /* Сброс без обратного проигрывания при повторном сундуке. */
  els.chestItem.style.transition = "none";
  els.chestItem.style.opacity = "0";
  els.chestItem.style.transform = "scale(.2)";
  later(function () {
    els.chestItem.style.transition = "transform .45s cubic-bezier(.2,1.4,.4,1),opacity .3s ease";
    els.chestItem.style.opacity = "1";
    els.chestItem.style.transform = "scale(1)";
    var r = els.chestItem.getBoundingClientRect();
    U.fx.sparks(r.left + r.width / 2, r.top + r.height / 2, 20);
    U.fx.starFlash(r.left + r.width / 2, r.top + r.height / 2);
  }, 260);
}
function mission() {
  phase = "reward";
  U.audio.play("fanfare");
  U.fx.confetti();
  U.save.update(function (s) {
    var md = s.modes[task.mode];
    md.missions++;
    md.level = util.clamp(md.level + 1, 1, CFG.LEVELS_PER_MODE);
    s.princesses.push({ v: s.princesses.length % 3, t: Date.now() });
    s.trail = 0;
  });
  if (hooks.mission) hooks.mission(task);
  if (U.achievements) U.achievements.track();
  renderTrail();
  mood("joy");
  els.chestLid.style.transition = "none";
  els.chestLid.style.transform = "none";
  els.chestItem.textContent = "";
  els.chest.classList.remove("hidden");
  els.chestMsg.textContent = "Принцесса спасена! Открой сундук.";
  els.chestOpen.disabled = false;
  els.chestNext.disabled = true;
  say("Спасение!");
}
function openChest() {
  els.chestOpen.disabled = true;
  U.audio.play("chest");
  els.chestLid.style.transformOrigin = "14px 40px";
  els.chestLid.style.transition = "transform .45s cubic-bezier(.2,1.3,.4,1)";
  els.chestLid.style.transform = "rotate(-34deg) translate(-3px,-5px)";
  var item = U.rewards.grantChest();
  if (!item) {
    els.chestMsg.textContent = "Все украшения уже твои!";
  } else {
    var rar = U.rewards.rarityOf(item.id);
    els.chestMsg.textContent = "Награда: " + U.rewards.itemName(item.id) +
      (rar === "common" ? "!" : " — " + U.rewards.rarityName(item.id) + "!");
  }
  showItem(item);
  later(function () {
    U.audio.play("sparkle");
    els.chestNext.disabled = false;
  }, 700);
}
function nextMission() {
  if (!task) return;
  els.chest.classList.add("hidden");
  start(task.mode, U.save.state.modes[task.mode].level, null);
}

/* ---------- Замок подсказки ---------- */
function lockSvg() {
  var s = S("svg", { class: "hint-lock", viewBox: "0 0 20 20", "aria-hidden": "true" });
  s.appendChild(S("path", { d: "M6,9 V6 a4,4 0 0 1 8,0 V9", fill: "none", stroke: INK, "stroke-width": 2.4, "stroke-linecap": "round" }));
  s.appendChild(S("rect", { x: 4, y: 9, width: 12, height: 9, rx: 2, fill: GOLD, stroke: INK, "stroke-width": 2 }));
  s.appendChild(S("circle", { cx: 10, cy: 13.5, r: 1.6, fill: INK }));
  return s;
}

/* ---------- Монтирование ----------
   Левая колонка: огр сверху, под ним кнопки и подсказка,
   затем сердечки и тропа, кот в самом низу. Доска в центре.
   Плашка контекста и строка состояния уезжают в шапку через
   экран; пока экран не обновлён — живут в центральной колонке. */
function mount(container) {
  if (root) return api;
  root = E("div", { class: "game" });
  var side = E("div", { class: "game-side" });
  els.ogre = E("div", { class: "game-ogre" });
  ogreApi = U.characters.mountOgre(els.ogre);
  var controls = E("div", { class: "game-controls" });
  var again = E("button", { class: "btn", type: "button", text: "Ещё раз" });
  var restart = E("button", { class: "btn", type: "button", text: "Заново" });
  var hintbox = E("div", { class: "game-hintbox" });
  els.hintBtn = E("button", { class: "btn game-hint", type: "button", disabled: true });
  els.hintLock = lockSvg();
  els.hintBtn.appendChild(els.hintLock);
  els.hintBtn.appendChild(E("span", { class: "hint-label", text: "Подсказка" }));
  els.hintNote = E("div", { class: "game-hintnote", text: "откроется после первой ошибки" });
  hintbox.appendChild(els.hintBtn);
  hintbox.appendChild(els.hintNote);
  controls.appendChild(again);
  controls.appendChild(restart);
  controls.appendChild(hintbox);
  var spacer = E("div", { class: "game-side-spacer" });
  els.hearts = E("div", { class: "game-hearts" });
  els.trail = E("div", { class: "game-trail" });
  els.hero = E("div", { class: "game-hero", dataset: { mood: "idle" } });
  side.appendChild(els.ogre);
  side.appendChild(controls);
  side.appendChild(spacer);
  side.appendChild(els.hearts);
  side.appendChild(els.trail);
  side.appendChild(els.hero);
  var center = E("div", { class: "game-center" });
  els.ctx = E("div", { class: "game-ctx" });
  els.status = E("div", { class: "game-status" });
  els.boardWrap = E("div", { class: "game-board" });
  if (U.screens && U.screens.placeGameHud) {
    U.screens.placeGameHud(els.ctx, els.status);
  } else {
    center.appendChild(els.ctx);
    center.appendChild(els.boardWrap);
    center.appendChild(els.status);
  }
  if (!els.boardWrap.parentNode) center.appendChild(els.boardWrap);
  els.chest = E("div", { class: "game-chest hidden" });
  els.chest.appendChild(chestArt());
  els.chestItem = E("div", { class: "chest-item" });
  els.chestMsg = E("div", { class: "chest-msg" });
  els.chestOpen = E("button", { class: "btn go", type: "button", text: "Открыть сундук" });
  els.chestNext = E("button", { class: "btn", type: "button", text: "Дальше", disabled: true });
  els.chest.appendChild(els.chestItem);
  els.chest.appendChild(els.chestMsg);
  els.chest.appendChild(els.chestOpen);
  els.chest.appendChild(els.chestNext);
  root.appendChild(side);
  root.appendChild(center);
  root.appendChild(els.chest);
  container.appendChild(root);
  board = U.board.mount(els.boardWrap, { onCell: onCell });
  els.hintBtn.addEventListener("click", kitty);
  again.addEventListener("click", function () { if (task) start(task.mode, task.level, task.seed); });
  restart.addEventListener("click", function () { if (task) start(task.mode, task.level, null); });
  els.chestOpen.addEventListener("click", openChest);
  els.chestNext.addEventListener("click", nextMission);
  /* Постоянная подписка на ширину окна — нативно, снимается в destroy. */
  mql = window.matchMedia("(max-width:900px)");
  mqlFn = syncCompact;
  if (mql.addEventListener) mql.addEventListener("change", mqlFn);
  else if (mql.addListener) mql.addListener(mqlFn);
  syncCompact();
  return api;
}
function destroy() {
  clearTimers();
  clearTimeout(heroTimer);
  heroApi = null;
  if (ogreApi) { ogreApi.destroy(); ogreApi = null; }
  if (mql && mqlFn) {
    if (mql.removeEventListener) mql.removeEventListener("change", mqlFn);
    else if (mql.removeListener) mql.removeListener(mqlFn);
  }
  mql = null; mqlFn = null;
  if (board) board.destroy();
  if (root && root.parentNode) root.parentNode.removeChild(root);
  root = null; board = null;
}
var api = {
  mount: mount, start: start, destroy: destroy,
  again: function () { if (task) start(task.mode, task.level, task.seed); },
  setHooks: function (h) { hooks = h || hooks; },
  setHeroApi: function (a) { heroApi = a; },
  state: function () { return { phase: phase, hearts: hearts, task: task }; }
};
U.game = api;
})();
