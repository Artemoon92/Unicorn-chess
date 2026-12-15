/* ============================================================
   game.js — игровой цикл (§4–§9). Девятый <script>.
   Владелец игрового экрана: доска + HUD + сундук. Ритуал хода,
   оценка через modes.classify, наказание, миссия/награда.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, C = U.chess, util = U.util, E = util.el, S = util.svg;
  var U_ = CFG.SIDE_U, O_ = CFG.SIDE_O;
  var INK = "#3A2E55", GOLD = "#FFD166", GOLDD = "#EFA93B", CREAM = "#FFF6E9";

  var START = {
    develop: "Развивай фигуры, не подставляй!",
    hunt: "Найди взятие!",
    shield: "Спаси свою фигуру!"
  };

  var root = null, board = null, els = {};
  var task = null, map = null, selected = -1, previewM = null;
  var phase = "idle", lupaUsed = false, hearts = CFG.HEARTS_PER_TASK, errors = 0;
  var timers = [];
  var hooks = { solved: null, blunder: null, mission: null };

  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers.length = 0; }
  function say(t) { els.status.textContent = t; }
  function mood(m) { els.hero.dataset.mood = m; }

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

  /* ---------- Задача ---------- */
  function start(mode, level, seed) {
    clearTimers();
    mode = mode || U.save.state.currentMode;
    level = level || U.save.state.modes[mode].level;
    seed = seed == null ? util.randSeed() : seed;
    task = U.gen.makeTask(mode, level, seed);
    map = C.attackMap(task.pos);
    hearts = CFG.HEARTS_PER_TASK; errors = 0;
    U.save.update(function (s) { s.currentMode = mode; });
    resetRitual();
    board.render(task.pos);
    renderHearts(); renderTrail();
    mood("idle");
    if (C.inCheck(task.pos, U_)) {
      say("Шах! Защити короля.");
      board.mark({ target: C.kingSq(task.pos, U_) });
    } else {
      say(START[mode] || START.develop);
    }
  }
  function resetRitual() {
    phase = "idle"; selected = -1; previewM = null; lupaUsed = false;
    board.clearGhost(); board.clearLines(); board.setMoves([]); board.select(-1); board.mark({});
    board.setInteractive(true);
    els.go.disabled = true; els.cancel.disabled = true; els.lupa.disabled = false;
  }

  /* ---------- Ввод доски ---------- */
  function onCell(i) {
    if (phase === "anim" || phase === "reward" || !task) return;
    var p = task.pos.b[i];
    if (phase === "preview") {
      if (p && p.s === U_) { cancelPreview(); selectPiece(i); }
      return;
    }
    if (p && p.s === U_) { selectPiece(i); return; }
    if (selected >= 0) {
      var m = C.legalFrom(task.pos, selected).filter(function (x) { return x.to === i; })[0];
      if (m) { preview(m); return; }
    }
    board.select(-1); board.setMoves([]); selected = -1;
  }
  function selectPiece(i) {
    selected = i;
    board.select(i);
    board.setMoves(C.legalFrom(task.pos, i));
    say("Куда пойдёт?");
  }
  function preview(m) {
    previewM = m; phase = "preview"; lupaUsed = false;
    board.ghost(m); board.setMoves([]);
    els.cancel.disabled = false;
    var forced = task.level <= CFG.FORCED_LUPA_LEVELS;
    els.go.disabled = forced;
    say(forced ? "Проверь! Нажми лупу." : "Проверь и ходи.");
    mood("idle");
  }
  function cancelPreview() {
    previewM = null; phase = "idle";
    board.clearGhost(); board.clearLines();
    els.go.disabled = true; els.cancel.disabled = true;
    say("Выбери фигуру.");
  }

  /* ---------- Лупа ---------- */
  function lupa() {
    if (phase !== "preview" || !previewM) return;
    var e = C.evaluateMove(task.pos, previewM, map);
    var to = previewM.to;
    if (previewM.capture) {
      board.lines(to, map[O_][to], e.defendedBy);
      say(e.victimGuarded ? "Отомстят! Подумай." : "Бери даром!");
    } else {
      board.lines(to, e.attackedBy, e.defendedBy);
      say(e.moverAttacked
        ? (e.moverGuarded ? "Под боем, но защищена." : "Опасно! Клетка под боем.")
        : (e.moverGuarded ? "Клетка под защитой." : "Клетка без угроз."));
    }
    lupaUsed = true;
    els.go.disabled = false;
    U.audio.play("sparkle");
    U.save.update(function (s) { s.stats.lupa++; });
  }

  /* ---------- Подтверждение хода ---------- */
  function cellCenter(i) {
    var grid = els.boardWrap.querySelector(".brd-grid") || els.boardWrap;
    var rect = grid.getBoundingClientRect();
    var cw = rect.width / 8, ch = rect.height / 8;
    return [rect.left + (C.fileOf(i) + .5) * cw, rect.top + (C.rankOf(i) + .5) * ch];
  }
  function go() {
    if (phase !== "preview" || !previewM || els.go.disabled) return;
    var m = previewM, e = C.evaluateMove(task.pos, m, map);
    var verdict = U.modes.classify(task, m, e);
    phase = "anim";
    board.setInteractive(false);
    board.clearLines();
    board.render(e.pos);
    U.audio.play(m.capture ? "capture" : "move");
    U.fx.sparks.apply(null, cellCenter(m.to));
    U.save.update(function (s) { s.stats.moves++; });
    if (verdict.kind === "blunder") return blunder(e, m);
    if (verdict.kind === "goal") return solved(e, m);
    return notGoal(verdict.msg);
  }

  function solved(e, m) {
    U.save.update(function (s) {
      s.stats.safe++; s.stars++; s.streaks.clean++;
      if (!lupaUsed) s.streaks.noLupa++; else s.streaks.noLupa = 0;
      s.modes[task.mode].solved++;
      s.trail = util.clamp(s.trail + CFG.STEP_SOLVED, CFG.TRAIL_MIN, CFG.TRAIL_LENGTH);
      if (m.capture) { s.eaten++; s.stats.captures++; }
    });
    if (hooks.solved) hooks.solved(task, e);
    if (U.achievements) U.achievements.track();
    mood("joy");
    U.audio.play("step");
    renderTrail();
    say("Верно! Шаг к башне.");
    if (U.save.state.trail >= CFG.TRAIL_LENGTH) return later(mission, 700);
    later(function () { start(task.mode, task.level, null); }, 900);
  }

  function notGoal(msg) {
    errors++;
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
    U.save.update(function (s) {
      s.stats.blunders++; s.streaks.clean = 0; s.streaks.noLupa = 0;
      s.modes[task.mode].blunders++;
      s.trail = util.clamp(s.trail + CFG.STEP_BLUNDER, CFG.TRAIL_MIN, CFG.TRAIL_LENGTH);
    });
    if (hooks.blunder) hooks.blunder(task, e);
    renderHearts(); renderTrail();
    mood("sad");
    U.audio.play("heart");
    U.fx.heartBreak.apply(null, cellCenter(m.to));
    U.fx.shake(els.boardWrap, 6, 320);
    var pm = U.gen.punishMove(e.pos, e);
    if (pm) {
      board.lines(pm.to, [pm.from], []);
      say("Огр с " + C.sqName(pm.from) + " съел фигуру!");
      later(function () {
        board.render(C.applyMove(e.pos, pm));
        U.audio.play("chomp");
        U.fx.crumbs.apply(null, cellCenter(pm.to));
      }, 520);
    } else say("Огр забрал фигуру!");
    later(function () {
      if (hearts <= 0) {
        hearts = CFG.HEARTS_PER_TASK;
        renderHearts();
        say("Ничего! Попробуем снова.");
      }
      board.render(task.pos);
      resetRitual();
      mood("idle");
      if (errors >= CFG.HINT_AFTER_ERRORS && task.hint) board.mark({ hint: task.hint.square });
    }, 1500);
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
  function showItem(item) {
    els.chestItem.textContent = "";
    if (!item) return;
    var svg = S("svg", { class: "chest-item-art", viewBox: "20 0 160 200" });
    svg.appendChild(U.wardrobe.decoGroup(item.id));
    els.chestItem.appendChild(svg);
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
    els.chestMsg.textContent = item
      ? "Награда: " + U.rewards.itemName(item.id) + "!"
      : "Все украшения уже твои!";
    showItem(item);
    later(function () {
      U.audio.play("sparkle");
      els.chestNext.disabled = false;
    }, 700);
  }
  function nextMission() {
    els.chest.classList.add("hidden");
    start(task.mode, U.save.state.modes[task.mode].level, null);
  }

  /* ---------- Монтирование ---------- */
  function mount(container) {
    if (root) return api;
    root = E("div", { class: "game" });
    var left = E("div", { class: "game-left" });
    els.boardWrap = E("div", { class: "game-board" });
    var controls = E("div", { class: "game-controls" });
    els.lupa = E("button", { class: "btn", type: "button", text: "Лупа" });
    els.go = E("button", { class: "btn go", type: "button", text: "Хожу!", disabled: true });
    els.cancel = E("button", { class: "btn", type: "button", text: "Отмена", disabled: true });
    controls.appendChild(els.lupa);
    controls.appendChild(els.go);
    controls.appendChild(els.cancel);
    els.status = E("div", { class: "game-status" });
    left.appendChild(els.boardWrap);
    left.appendChild(controls);
    left.appendChild(els.status);

    var right = E("div", { class: "game-right" });
    els.hearts = E("div", { class: "game-hearts" });
    els.trail = E("div", { class: "game-trail" });
    els.hero = E("div", { class: "game-hero", dataset: { mood: "idle" } });
    var again = E("button", { class: "btn", type: "button", text: "Ещё раз" });
    var restart = E("button", { class: "btn", type: "button", text: "Заново" });
    right.appendChild(els.hearts);
    right.appendChild(els.trail);
    right.appendChild(els.hero);
    right.appendChild(again);
    right.appendChild(restart);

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

    root.appendChild(left);
    root.appendChild(right);
    root.appendChild(els.chest);
    container.appendChild(root);

    board = U.board.mount(els.boardWrap, { onCell: onCell });
    els.lupa.addEventListener("click", lupa);
    els.go.addEventListener("click", go);
    els.cancel.addEventListener("click", cancelPreview);
    again.addEventListener("click", function () { start(task.mode, task.level, task.seed); });
    restart.addEventListener("click", function () { start(task.mode, task.level, null); });
    els.chestOpen.addEventListener("click", openChest);
    els.chestNext.addEventListener("click", nextMission);
    return api;
  }
  function destroy() {
    clearTimers();
    if (board) board.destroy();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; board = null;
  }
  var api = {
    mount: mount, start: start, destroy: destroy,
    again: function () { if (task) start(task.mode, task.level, task.seed); },
    setHooks: function (h) { hooks = h || hooks; },
    state: function () { return { phase: phase, hearts: hearts, task: task }; }
  };
  U.game = api;
})();