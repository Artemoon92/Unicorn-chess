/* ============================================================
   game.js — игровой цикл (блок F + блок G + блок H, 0.8.1).
   0.8.1 (починки по разбору): 1) ПОКАЗ ОТВЕТА ОГРА — раньше
   итоговая позиция (уже после ответа) подставлялась в задачу и
   рисовалась ДО показа, а фигура для показа бралась из клетки,
   с которой огр ушёл (там пусто) → доска падала и задача вставала
   намертво. Теперь: доска показывает позицию ДО ответа, фигура
   берётся оттуда, ответ проигрывается, и только потом рисуется
   итоговая позиция и возвращается управление. 2) Подсказка щита:
   gen.hangingSquares ждёт ТРИ довода (позиция, карта атак,
   сторона), передавалось два → список висящих был всегда пуст и
   кольцо вставало на запасную фигуру. Передана карта атак.
   3) «Первая добыча!» говорится только в охоте; в развитии и
   щите — «Верно!». 4) Текст наказания выбирается по факту:
   «Огр съел фигуру с …» только при взятии, иначе честный текст
   про тихий ход. Приём, перебор и рейтинг не менялись.
   0.8.0 (раунд 0.8, блок H — рейтинг и звания): очки и штраф по
   рейтингу тропы (CFG.RATING_*). Награда только за решение с
   1-й/2-й попытки без подсказки (вторая ×0.75; эксперт ×1.5/×1.0,
   округление до целого); после подсказки и после второй ошибки
   награды нет. Штраф один раз за задачу — в момент второго
   ЗЕВКА, если подсказка не взята («не цель» штраф не копит:
   наказания огра там не было). Эксперт своего рейтинга не
   имеет — очки и штраф идут в выпавшую тропу. Уровень задачи
   подбирается по рейтингу тропы: ближайшая ступень лесенки с
   задержкой 25 очков; рост «+1 за 7 решённых» убран (счётчик
   solved остался для статистики и достижений). Уровень эксперта
   берётся из выпавшей тропы. Звёзды/сундуки/замки/достижения —
   за любое решение, как раньше. Перебор и приём не менялись.
   0.7.2 (подсказка светит все нужные фигуры): кольцо встаёт на
   КАЖДУЮ ключевую фигуру тропы — развитие: все фигуры, которые
   стоит вывести; охота: все безопасные добычи; щит: все наши
   фигуры под боем; эксперт — по скрытой тропе. Доска 0.7.0
   принимает список клеток. Без текста, повторное нажатие гасит,
   счётчик — одно использование на задачу.
   0.7.1 (подсказка по тропам, без текста): кнопка «Подсказка»
   больше НЕ рисует карту угроз по всей доске. Она ставит
   мигающее кольцо на ключевую фигуру тропы. Повторное нажатие
   гасит кольцо. Замок до первой ошибки и авто-кольцо после двух
   ошибок — как раньше. Текстовых фраз подсказка не добавляет.
   0.6.0 (Э4): ответ огра в многоходовой задаче (nextStep) и
   наказание после ошибки (punishMove) считаются в воркере через
   pool.requestCalc — доска не замирает, на время счёта «Огр
   думает…». Результат отсекается по токену старта (startSeq),
   запасной синхронный путь при недоступном пуле. Логика приёма,
   награды и ритуала не изменились.
   0.5.11: вводные и служебные фразы упрощены (простые слова,
   естественные предложения), в одном стиле с modes.js. Логика
   игры без изменений.
   0.5.1: кнопка «Скопировать FEN» — копирует FEN текущей задачи
   в буфер (navigator.clipboard + запасной способ для file://),
   подтверждение тостом. Нужно для разбора позиций.
   0.5.0 (чистка E): убран вызов board.clearGhost() в resetRitual.
   Блок G: старт задачи через pool.take (готовая из очереди) или
   pool.request (воркер); фаза "load" на время счёта, доска неактивна;
   после применения — pool.prefetch для следующей задачи. Токен
   старта отсекает устаревшие ответы. Запасной синхронный путь
   внутри pool. Остальное — как в 0.4.10.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, C = U.chess, util = U.util, E = util.el, S = util.svg;
var U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
var INK = "#3A2E55", GOLD = "#FFD166", GOLDD = "#EFA93B", CREAM = "#FFF6E9";
var START = {
  develop: "Выводи коней и слонов, занимай центр.",
  hunt: "Съешь фигуру огра и не потеряй свою.",
  shield: "Твоя фигура под боем. Спаси её."
};
var EXPERT_START = "Догадайся сам, что здесь нужно сделать.";

var root = null, board = null, els = {};
var task = null, map = null, selected = -1;
var phase = "idle", errors = 0;
var kittyOpen = false, kittyShown = false, kitUsed = false;
var taskBlunders = 0, penaltyPaid = false;
var timers = [];
var hooks = { solved: null, blunder: null };
var heroApi = null, heroTimer = 0;
var ogreApi = null, ogreTimer = 0;
var mql = null, mqlFn = null;
var colorHist = [];
var startSeq = 0;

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
function syncNext() { if (els.next) els.next.disabled = (phase !== "idle"); }

/* ---------- HUD ---------- */
function renderTrail() {
  var t = U.save.state.trail;
  els.trail.textContent = "";
  for (var i = 0; i < CFG.TRAIL_LENGTH; i++) {
    els.trail.appendChild(E("span", { class: "trail-step" + (i < t ? " done" : "") }));
  }
  els.trail.appendChild(E("span", { class: "trail-tower", text: "🎁" }));
}
function renderCtx() {
  var label = task.expert ? "Эксперт" : U.modes.get(task.mode).kid;
  els.ctx.textContent = label + " · уровень " + task.level;
}
function renderTurn() {
  els.turn.dataset.side = task.side;
  els.turn.title = task.side === U_ ? "ход белых" : "ход чёрных";
}
function syncHint() {
  els.hintBtn.disabled = !kittyOpen;
  els.hintLock.style.display = kittyOpen ? "none" : "";
  els.hintNote.style.display = kittyOpen ? "none" : "";
}

/* ---------- Цвет задачи ---------- */
function pickColor() {
  var n = colorHist.length;
  if (n >= 2 && colorHist[n - 1] === colorHist[n - 2]) return C.opponent(colorHist[n - 1]);
  return Math.random() < 0.5 ? U_ : O_;
}

/* ---------- Применение готовой задачи ---------- */
function applyTask(t, mode, base, side) {
  task = t;
  task.mode = mode;
  task.expert = (mode === "expert");
  task.baseMode = base;
  colorHist.push(side);
  if (colorHist.length > 2) colorHist.shift();
  map = C.attackMap(task.pos);
  errors = 0; taskBlunders = 0; penaltyPaid = false;
  kittyOpen = false; kitUsed = false;
  U.save.update(function (s) { s.currentMode = mode; });
  board.setSide(task.side);
  board.flip(task.side === O_);
  if (U.fenlog) U.fenlog.add(C.toFen(task.pos));
  resetRitual();
  board.render(task.pos);
  board.last(null);
  renderTrail(); renderCtx(); renderTurn();
  mood("idle");
  if (C.inCheck(task.pos, task.side)) {
    say("Шах! Защити короля.");
    board.mark({ target: C.kingSq(task.pos, task.side) });
  } else if (task.expert) {
    say(EXPERT_START);
  } else if (base === "hunt" && task.stepsTarget > 1) {
    say("Охота в несколько ходов. Забери первую добычу!");
  } else {
    say(START[base] || START.develop);
  }
  syncNext();
  if (U.pool && U.pool.prefetch) U.pool.prefetch(base, task.level, side);
}

/* ---------- Задача ---------- */
function start(mode, level, seed) {
  clearTimers();
  if (ogreApi) ogreApi.setMood("idle");
  ogreTimer = 0;
  mode = mode || U.save.state.currentMode;
  seed = seed == null ? util.randSeed() : seed;
  var side = pickColor();
  var base = mode;
  if (mode === "expert") base = U.modes.pickBase(util.rng(seed));
  /* 0.8: уровень — из тропы (у эксперта из выпавшей), ею рулит рейтинг. */
  level = level || (U.save.state.modes[base] || { level: 1 }).level;
  var mySeq = ++startSeq;
  var ready = (U.pool && U.pool.take) ? U.pool.take(base, level, side) : null;
  if (ready) {
    applyTask(ready, mode, base, side);
    return;
  }
  if (!U.pool || !U.pool.request) {
    applyTask(U.gen.makeTask(base, level, seed, side), mode, base, side);
    return;
  }
  phase = "load";
  syncNext();
  board.setInteractive(false);
  say("Готовлю задачу…");
  U.pool.request(base, level, seed, side).then(function (t) {
    if (mySeq !== startSeq) return;
    applyTask(t, mode, base, side);
  });
}
/* Возврат ритуала И перерисовка исходной позиции задачи. */
function resetRitual() {
  phase = "idle"; selected = -1;
  kittyShown = false;
  board.clearLines(); board.threats(null);
  board.setMoves([]); board.select(-1); board.mark({});
  board.last(null);
  if (task) board.render(task.pos);
  board.setInteractive(true);
  syncHint(); syncNext();
}

/* ---------- Ввод доски ---------- */
function onCell(i) {
  if (phase === "anim" || phase === "reward" || phase === "load" || !task) return;
  var p = task.pos.b[i];
  if (p && p.s === task.side) { selectPiece(i); return; }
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
  say("Куда пойдёт фигура?");
}

/* ---------- Подсказка (0.7.2: все нужные фигуры тропы) ----------
   Кольцо на каждую ключевую фигуру: развитие — все к выводу,
   охота — все безопасные добычи, щит — все висящие. Карты угроз
   по всей доске нет. Повторное нажатие гасит кольца. */
function uniq(list) {
  var out = [];
  list.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
  return out;
}
function hintSquares() {
  var base = task.baseMode || task.mode;
  var good = task.good || [];
  if (base === "hunt") {
    var prey = uniq(good.filter(function (m) { return m.capture; })
      .map(function (m) { return m.to; }));
    if (prey.length) return prey;
    return task.hint ? [task.hint.square] : [];
  }
  if (base === "shield") {
    if (U.gen && U.gen.hangingSquares) {
      /* 0.8.1: три довода — позиция, карта атак, сторона. */
      var hang = U.gen.hangingSquares(task.pos, task.map || map, task.side);
      if (hang && hang.length) return hang.slice();
    }
    return task.hint ? [task.hint.piece] : [];
  }
  var from = uniq(good.map(function (m) { return m.from; }));
  if (from.length) return from;
  return task.hint ? [task.hint.piece] : [];
}
function kitty() {
  if (!kittyOpen || !task || phase === "anim" || phase === "reward" || phase === "load") return;
  if (kittyShown) {
    board.mark({});
    kittyShown = false;
    return;
  }
  var sqs = hintSquares().filter(function (i) { return i >= 0; });
  if (!sqs.length) return;
  board.mark({ hint: sqs });
  kittyShown = true;
  if (!kitUsed) {
    kitUsed = true;
    U.save.update(function (s) { s.stats.hint++; });
  }
  U.audio.play("sparkle");
}

/* ---------- Копирование FEN (0.5.1) ---------- */
function copyFen() {
  if (!task) return;
  var fen = C.toFen(task.pos);
  function done(ok) {
    if (U.screens && U.screens.toast) U.screens.toast(ok ? "FEN скопирован" : "FEN: " + fen);
  }
  function fallback() {
    var ta = E("textarea", { style: { position: "fixed", left: "-9999px", opacity: "0" } });
    ta.value = fen;
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    done(ok);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fen).then(function () { done(true); }, fallback);
  } else {
    fallback();
  }
}

/* ---------- Ход ---------- */
function cellCenter(i) { return board.centerClient(i); }
function doMove(m) {
  var e = C.evaluateMove(task.pos, m, map);
  var verdict = U.modes.classify(task, m, e);
  phase = "anim"; syncNext();
  board.setInteractive(false);
  board.clearLines();
  var piece = task.pos.b[m.from];
  U.audio.play(m.capture ? "capture" : "move");
  U.save.update(function (s) { s.stats.moves++; });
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

function starColor() { return CFG.STAR_COLOR[task.baseMode || task.mode] || "red"; }

/* ---------- Рейтинг мастерства (блок H, 0.8) ----------
   Свой рейтинг у каждой базовой тропы; эксперт платит в
   выпавшую. Награда только за решение с 1-й/2-й попытки без
   подсказки; после подсказки и после второй ошибки — ноль.
   Штраф один раз за задачу — за второй зевок без взятой
   подсказки. Уровень задачи — ближайшая ступень лесенки к
   рейтингу тропы с задержкой, чтобы не дёргался у границы. */
function levelByRating(r, cur) {
  var L = CFG.RATING_TASK_LADDER, H = CFG.RATING_LEVEL_HYSTERESIS;
  var lvl = util.clamp(cur || 1, 1, CFG.LEVELS_PER_MODE);
  while (lvl < CFG.LEVELS_PER_MODE && r >= (L[lvl - 1] + L[lvl]) / 2 + H) lvl++;
  while (lvl > 1 && r <= (L[lvl - 2] + L[lvl - 1]) / 2 - H) lvl--;
  return lvl;
}
function ratingGain() {
  if (kitUsed || errors > CFG.RATING_REWARD_MAX_ERRORS) return 0;
  var base = CFG.RATING_REWARD[util.clamp(task.level, 1, CFG.LEVELS_PER_MODE) - 1];
  var k;
  if (task.expert) k = errors === 0 ? CFG.RATING_EXPERT_TRY1 : CFG.RATING_EXPERT_TRY2;
  else k = errors === 0 ? 1 : CFG.RATING_TRY2;
  return Math.round(base * k);
}
function addRating(s, delta) {
  var b = task.baseMode || task.mode;
  if (CFG.RATING_MODES.indexOf(b) < 0) return;
  s.rating[b] = Math.max(CFG.RATING_FLOOR, Math.round(s.rating[b] + delta));
  s.modes[b].level = levelByRating(s.rating[b], s.modes[b].level);
}

/* ---------- Фоновый счёт ответа огра / наказания (Э4) ----------
   Через пул — асинхронно, чтобы доска не замирала. Запасной
   синхронный путь, если пул недоступен. */
function calcNextStep(pos, mode, side, level, move) {
  if (U.pool && U.pool.requestCalc) {
    return U.pool.requestCalc("nextStep", { pos: pos, mode: mode, side: side, level: level, move: move });
  }
  return Promise.resolve(U.gen.nextStep(pos, mode, side, level, move));
}
function calcPunish(pos) {
  if (U.pool && U.pool.requestCalc) return U.pool.requestCalc("punish", { pos: pos });
  return Promise.resolve(U.gen.punishMove(pos));
}
function finishSolved(e) {
  if (hooks.solved) hooks.solved(task, e);
  mood("joy", true);
  U.audio.play("step");
  renderTrail(); renderCtx();
  say("Верно! Шаг к сундуку.");
  if (U.save.state.trail >= CFG.TRAIL_LENGTH) return later(showChest, 700);
  later(function () { start(task.mode, null, null); }, 900);
}

function solved(e, m) {
  var mid = task.stepIndex < task.stepsTarget - 1;
  ogreReact("angry", 700, "ogreGrowl");
  U.save.update(function (s) {
    s.stats.safe++; s.streaks.clean++;
    if (!kitUsed) s.streaks.noHint++; else s.streaks.noHint = 0;
    if (m.capture) {
      s.eaten++; s.stats.captures++;
      if (!e.victimGuarded && !e.moverAttacked) s.stats.safeCaps++;
    }
    if (!mid) {
      var md = s.modes[task.mode];
      md.solved++;
      addRating(s, ratingGain());
      s.stars[starColor()]++;
      s.trail = util.clamp(s.trail + CFG.STEP_SOLVED, CFG.TRAIL_MIN, CFG.TRAIL_LENGTH);
      if (errors === 0) { s.stats.firstTry++; s.streaks.calmTasks++; }
      else s.streaks.calmTasks = 0;
    }
  });
  if (U.achievements) U.achievements.track();
  if (mid) {
    var mySeq = startSeq;
    /* 0.8.1: «добыча» только в охоте, иначе нейтральное «Верно!». */
    var firstWord = (task.baseMode === "hunt") ? "Первая добыча!" : "Верно!";
    say(firstWord + " Огр думает…");
    calcNextStep(task.pos, task.baseMode, task.side, task.level, m).then(function (st) {
      if (mySeq !== startSeq) return;
      if (st) {
        mood("joy", true);
        U.audio.play("sparkle");
        say(firstWord + " Огр отвечает…");
        later(function () { advanceStep(st, e.pos); }, 900);
      } else {
        finishSolved(e);
      }
    });
    return;
  }
  finishSolved(e);
}

/* ---------- Продолжение задачи (0.8.1: честный показ ответа) ----------
   st.pos — позиция ПОСЛЕ ответа огра, afterPos — позиция ДО ответа
   (её сейчас показывает доска). Фигуру для показа берём из afterPos:
   в st.pos клетка ответа уже пуста. Порядок: показать «до», проиграть
   ответ, показать итог, вернуть управление. */
function advanceStep(st, afterPos) {
  task.stepIndex++;
  var before = afterPos || task.pos;
  var replyPiece = st.reply ? before.b[st.reply.from] : null;
  task.pos = st.pos; task.good = st.good; task.traps = st.traps;
  task.map = st.map; task.scores = st.scores; task.best = st.best;
  task.hint = st.good[0] ? { piece: st.good[0].from, square: st.good[0].to } : null;
  map = C.attackMap(task.pos);
  if (U.fenlog) U.fenlog.add(C.toFen(task.pos));
  if (st.reply && replyPiece) {
    phase = "anim";
    board.setInteractive(false);
    syncNext();
    selected = -1; kittyShown = false;
    board.render(before);
    board.last(null);
    board.setMoves([]); board.select(-1); board.mark({});
    board.clearLines(); board.threats(null);
    board.lines(st.reply.to, [st.reply.from], []);
    board.animate(st.reply, replyPiece, st.reply.capture, {
      impact: function () {
        if (st.reply.capture) U.fx.sparks.apply(null, cellCenter(st.reply.to));
      },
      done: function () {
        board.render(st.pos);
        board.last({ from: st.reply.from, to: st.reply.to });
        board.clearLines();
        phase = "idle";
        board.setInteractive(true);
        syncHint(); syncNext();
        U.audio.play("back");
        mood("idle");
        say("Огр ответил. Продолжай!");
      }
    });
  } else {
    resetRitual();
    U.audio.play("back");
    mood("idle");
    say("Огр ответил. Продолжай!");
  }
}

function notGoal(msg) {
  errors++;
  ogreReact("smirk", 600, "ogreSmirk");
  U.audio.play("hint");
  mood("idle");
  if (task.expert) say("Это задача: " + U.modes.get(task.baseMode).kid + ". " + (msg || ""));
  else say(msg || "Хорошо, но можно найти ход лучше.");
  if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.piece });
  later(function () {
    resetRitual();
    if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
  }, 800);
}

function blunder(e, m) {
  errors++;
  taskBlunders++;
  var justUnlocked = false;
  if (!kittyOpen) { kittyOpen = true; justUnlocked = true; }
  syncHint();
  ogreReact("laugh", 900, "ogreLaugh");
  U.save.update(function (s) {
    s.stats.blunders++; s.streaks.clean = 0; s.streaks.noHint = 0;
    s.modes[task.mode].blunders++;
    if (taskBlunders >= CFG.RATING_PENALTY_ERRORS && !kitUsed && !penaltyPaid) {
      penaltyPaid = true;
      addRating(s, -CFG.RATING_PENALTY[util.clamp(task.level, 1, CFG.LEVELS_PER_MODE) - 1]);
    }
  });
  if (hooks.blunder) hooks.blunder(task, e);
  renderTrail();
  mood("sad", true);
  var mySeq = startSeq;
  say("Огр думает…");
  calcPunish(e.pos).then(function (pm) {
    if (mySeq !== startSeq) return;
    if (pm) {
      board.lines(pm.to, [pm.from], []);
      /* 0.8.1: «съел» только при взятии, иначе честный тихий ход. */
      say(pm.capture
        ? "Огр съел фигуру с " + C.sqName(pm.from) + ". Посмотри, почему так вышло."
        : "Огр пошёл с " + C.sqName(pm.from) + " на " + C.sqName(pm.to) + ". Посмотри, чем это грозит.");
      later(function () {
        var punishPos = C.applyMove(e.pos, pm);
        var ogrePiece = e.pos.b[pm.from];
        board.animate(pm, ogrePiece, pm.capture, {
          impact: function () {
            U.audio.play("chomp");
            U.fx.crumbs.apply(null, cellCenter(pm.to));
          },
          done: function () {
            board.render(punishPos);
            board.last({ from: pm.from, to: pm.to });
            later(function () {
              resetRitual();
              mood("idle");
              if (justUnlocked) say("Подсказка открыта.");
              else say("Ничего страшного! Попробуй другой ход.");
              if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
            }, 900);
          }
        });
      }, 520);
    } else {
      say("Огр чуть не съел фигуру! Проверь, кто её бьёт.");
      later(function () {
        resetRitual();
        mood("idle");
        if (justUnlocked) say("Подсказка открыта.");
        else say("Ничего страшного! Попробуй другой ход.");
        if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
      }, 1500);
    }
  });
}

/* ---------- Сундук ---------- */
function chestArt() {
  var art = S("svg", { class: "chest-art", viewBox: "0 0 120 96" });
  var body = S("g");
  body.appendChild(S("rect", { x: 14, y: 40, width: 92, height: 46, rx: 8, fill: GOLD, stroke: INK, "stroke-width": 3 }));
  body.appendChild(S("rect", { x: 17, y: 58, width: 86, height: 8, fill: GOLDD }));
  body.appendChild(S("rect", { x: 52, y: 42, width: 16, height: 18, rx: 2, fill: CREAM, stroke: INK, "stroke-width": 2 }));
  body.appendChild(S("circle", { cx: 60, cy: 51, r: 2.6, fill: INK }));
  var lid = S("g", { class: "chest-lid" });
  lid.appendChild(S("path", { d: "M14 40 L14 30 A46 26 0 0 1 106 30 L106 40 Z", fill: GOLDD, stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
  lid.appendChild(S("path", { d: "M22 32 A40 26 0 0 1 98 32", fill: "none", stroke: GOLD, "stroke-width": 4, "stroke-linecap": "round" }));
  art.appendChild(body);
  art.appendChild(lid);
  els.chestLid = lid;
  return art;
}
function paddedViewBox(id, k) {
  var p = String(U.wardrobe.decoViewBox(id)).split(/\s+/).map(Number);
  if (p.length !== 4 || p.some(function (n) { return !isFinite(n); })) return "0 0 200 210";
  var dx = p[2] * k, dy = p[3] * k;
  return [p[0] - dx, p[1] - dy, p[2] * (1 + 2 * k), p[3] * (1 + 2 * k)].join(" ");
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
function showChest() {
  phase = "reward"; syncNext();
  U.audio.play("fanfare");
  U.fx.confetti();
  U.save.update(function (s) { s.trail = 0; s.chests = (s.chests || 0) + 1; });
  renderTrail();
  mood("joy");
  els.chestLid.style.transition = "none";
  els.chestLid.style.transform = "none";
  els.chestItem.textContent = "";
  els.chest.classList.remove("hidden");
  els.chestMsg.textContent = "Сундук! Открой его.";
  els.chestOpen.disabled = false;
  els.chestNext.disabled = true;
  say("Сундук!");
}
function openChest() {
  els.chestOpen.disabled = true;
  U.audio.play("chest");
  els.chestLid.style.transformOrigin = "60px 40px";
  els.chestLid.style.transition = "transform .6s cubic-bezier(.2,1.3,.4,1)";
  els.chestLid.style.transform = "rotate(-34deg) translate(0,-6px)";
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
    els.chestNext.disabled = false;
    U.audio.play("sparkle");
  }, 700);
}
function nextMission() {
  if (!task) return;
  els.chest.classList.add("hidden");
  start(task.mode, null, null);
}
function nextTask() {
  if (!task || phase !== "idle") return;
  start(task.mode, null, null);
}

/* ---------- Замок подсказки ---------- */
function lockSvg() {
  var svg = S("svg", { class: "hint-lock", viewBox: "0 0 24 24", "aria-hidden": "true" });
  svg.appendChild(S("path", { d: "M8 10 V7 a4 4 0 0 1 8 0 v3", fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round" }));
  svg.appendChild(S("rect", { x: 5.5, y: 10, width: 13, height: 9, rx: 2, fill: "currentColor" }));
  return svg;
}
function turnSvg() {
  var svg = S("svg", { class: "turn-tri", viewBox: "0 0 20 20", "aria-hidden": "true" });
  svg.appendChild(S("path", { d: "M10 4 L16 15 H4 Z", fill: "currentColor" }));
  return svg;
}

/* ---------- Монтирование ---------- */
function mount(container) {
  if (root) return api;
  root = E("div", { class: "game" });
  var side = E("div", { class: "game-side" });
  els.ogre = E("div", { class: "game-ogre" });
  ogreApi = U.characters.mountOgre(els.ogre);
  var controls = E("div", { class: "game-controls" });
  els.next = E("button", { class: "btn", type: "button", text: "Следующая задача" });
  var hintbox = E("div", { class: "game-hintbox" });
  els.hintBtn = E("button", { class: "btn game-hint", type: "button", disabled: true });
  els.hintLock = lockSvg();
  els.hintBtn.appendChild(els.hintLock);
  els.hintBtn.appendChild(E("span", { class: "hint-label", text: "Подсказка" }));
  els.hintNote = E("div", { class: "game-hintnote", text: "откроется после первой ошибки" });
  hintbox.appendChild(els.hintBtn);
  hintbox.appendChild(els.hintNote);
  els.fen = E("button", { class: "btn", type: "button", text: "Скопировать FEN" });
  controls.appendChild(els.next);
  controls.appendChild(hintbox);
  controls.appendChild(els.fen);
  var spacer = E("div", { class: "game-side-spacer" });
  els.turn = E("div", { class: "game-turn", dataset: { side: U_ } });
  els.turn.appendChild(turnSvg());
  els.trail = E("div", { class: "game-trail" });
  els.hero = E("div", { class: "game-hero" });
  side.appendChild(els.ogre);
  side.appendChild(controls);
  side.appendChild(spacer);
  side.appendChild(els.turn);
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
  els.next.addEventListener("click", nextTask);
  els.fen.addEventListener("click", copyFen);
  els.chestOpen.addEventListener("click", openChest);
  els.chestNext.addEventListener("click", nextMission);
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
  if (mql) {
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
  setHooks: function (h) { hooks = h || hooks; },
  setHeroApi: function (a) { heroApi = a; },
  state: function () { return { phase: phase, task: task, errors: errors }; }
};
U.game = api;
})();