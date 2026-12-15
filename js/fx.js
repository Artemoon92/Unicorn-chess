/* ============================================================
   fx.js — эффекты (§11, §13). Восьмой <script>.
   Один rAF-цикл: стартует по требованию, гаснет когда пусто.
   Canvas-частицы: cap DPR, лимит PARTICLES_MAX, шаг ~30 к/с.
   Тряска — transform элемента. Без дублей циклов/слушателей.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config, util = U.util;

  var canvas = null, ctx = null, dpr = 1;
  var particles = [];
  var shake = null;
  var rafId = 0, last = 0, acc = 0;
  var resizeBound = false;

  var COLORS = ["#A78BFA", "#4ECDC4", "#FFD166", "#FF8FAB", "#3DC96F", "#FFF6E9"];

  /* ---------- Canvas и размер ---------- */
  function resize() {
    if (!canvas) return;
    dpr = Math.min(CFG.DPR_CAP, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function init(el) {
    if (canvas) return;                 // защита от повторного монтирования
    canvas = el;
    canvas.style.pointerEvents = "none";
    ctx = canvas.getContext("2d");
    resize();
    if (!resizeBound) {
      window.addEventListener("resize", resize);
      resizeBound = true;
    }
  }

  /* ---------- Частицы ---------- */
  function add(p) {
    if (particles.length >= CFG.PARTICLES_MAX) particles.shift();
    particles.push(p);
    ensureLoop();
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function confetti(x, y) {
    x = x == null ? window.innerWidth / 2 : x;
    y = y == null ? window.innerHeight * 0.35 : y;
    for (var i = 0; i < CFG.CONFETTI_COUNT; i++) {
      add({ type: "confetti", x: x, y: y,
        vx: rnd(-260, 260), vy: rnd(-420, -120), grav: 900,
        rot: rnd(0, 6.28), vr: rnd(-8, 8), size: rnd(6, 11),
        color: COLORS[i % COLORS.length], age: 0, life: rnd(1.2, 2.0) });
    }
  }
  function sparks(x, y, n) {
    n = n || 14;
    for (var i = 0; i < n; i++) {
      var a = rnd(0, 6.28), sp = rnd(60, 240);
      add({ type: "spark", x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        grav: 220, size: rnd(2, 4.5), color: Math.random() < .5 ? "#FFD166" : "#FFF6E9",
        age: 0, life: rnd(.4, .7) });
    }
  }
  function crumbs(x, y, n) {
    n = n || 10;
    for (var i = 0; i < n; i++) {
      add({ type: "crumb", x: x, y: y, vx: rnd(-140, 140), vy: rnd(-220, -40),
        grav: 1300, rot: rnd(0, 6.28), vr: rnd(-10, 10), size: rnd(2.5, 5),
        color: Math.random() < .5 ? "#5A4470" : "#6B5486", age: 0, life: rnd(.4, .7) });
    }
  }
  function heartBreak(x, y) {
    [-1, 1].forEach(function (side) {
      add({ type: "heart", side: side, x: x, y: y, vx: side * rnd(50, 90), vy: -110,
        grav: 520, rot: 0, vr: side * rnd(2, 4), size: 16, color: "#F06292",
        age: 0, life: .9 });
    });
  }
  function starFlash(x, y) {
    add({ type: "star", x: x, y: y, vx: 0, vy: 0, grav: 0, size: 14,
      color: "#FFD166", age: 0, life: .45 });
  }

  /* ---------- Тряска ---------- */
  function shakeEl(el, amp, dur) {
    shake = { el: el, amp: amp || 6, dur: dur || 320, t0: util.now() };
    ensureLoop();
  }
  function updateShake(t) {
    if (!shake) return;
    var p = (t - shake.t0) / shake.dur;
    if (p >= 1) { shake.el.style.transform = ""; shake = null; return; }
    var a = shake.amp * (1 - p);
    shake.el.style.transform = "translate(" + rnd(-a, a) + "px," + rnd(-a, a) + "px)";
  }

  /* ---------- Цикл ---------- */
  function ensureLoop() {
    if (!rafId) { last = util.now(); acc = 0; rafId = requestAnimationFrame(tick); }
  }
  function tick(t) {
    rafId = 0;
    var dt = Math.min(50, t - last); last = t; acc += dt;
    if (acc >= CFG.FX_MIN_FRAME_MS) {
      var s = acc / 1000; acc = 0;
      update(s); draw();
    }
    updateShake(t);
    if (particles.length || shake) rafId = requestAnimationFrame(tick);
    else if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
  function update(s) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += s;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      p.vy += (p.grav || 0) * s;
      p.x += p.vx * s; p.y += p.vy * s;
      if (p.vr) p.rot += p.vr * s;
    }
  }

  /* ---------- Отрисовка ---------- */
  function heartPath(s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.6, -s * 0.25, -s * 0.9, s * 0.35, 0, s * 0.95);
    ctx.bezierCurveTo(s * 0.9, s * 0.35, s * 0.6, -s * 0.25, 0, s * 0.35);
    ctx.closePath();
  }
  function starPath(s) {
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * .28, -s * .28); ctx.lineTo(s, 0);
    ctx.lineTo(s * .28, s * .28); ctx.lineTo(0, s); ctx.lineTo(-s * .28, s * .28);
    ctx.lineTo(-s, 0); ctx.lineTo(-s * .28, -s * .28); ctx.closePath();
  }
  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i], k = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, k);
      ctx.translate(p.x, p.y);
      if (p.type === "confetti" || p.type === "crumb") {
        ctx.rotate(p.rot); ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.type === "spark") {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(0, 0, p.size * k, 0, 6.28); ctx.fill();
      } else if (p.type === "star") {
        ctx.fillStyle = p.color;
        var sc = .5 + (p.age / p.life) * 1.6;
        ctx.scale(sc, sc); starPath(p.size); ctx.fill();
      } else if (p.type === "heart") {
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.rect(p.side < 0 ? -p.size : 0, -p.size, p.size, p.size * 2);
        ctx.clip();
        ctx.fillStyle = p.color; heartPath(p.size); ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ---------- Управление / QA ---------- */
  function clear() {
    particles.length = 0;
    if (shake) { shake.el.style.transform = ""; shake = null; }
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
  function destroy() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0; clear();
    if (resizeBound) { window.removeEventListener("resize", resize); resizeBound = false; }
    canvas = null; ctx = null;
  }
  function atEl(el) {
    var r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  function count() { return particles.length; }
  function running() { return !!rafId; }

  U.fx = {
    init: init, resize: resize,
    confetti: confetti, sparks: sparks, crumbs: crumbs,
    heartBreak: heartBreak, starFlash: starFlash, shake: shakeEl,
    clear: clear, destroy: destroy, atEl: atEl,
    count: count, running: running
  };
})();