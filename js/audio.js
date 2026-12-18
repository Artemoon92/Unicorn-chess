/* ============================================================
   audio.js — процедурный звук (§14). Четвёртый <script>.
   Лёгкий WebAudio без ассетов: один контекст после первого
   жеста, мастер-гейн + компрессор, потолок голосов, автоочистка
   узлов. Mute-кнопка сверху показывает состояние и пишется в сейв.

   Блок A (первая правка):
   • Голоса огра: ogreLaugh (хохот), ogreGrowl (ворчание),
     ogreSmirk (усмешка). game.js вызывает их в тот же миг, что
     и смену лица, — звук привязан к видимой реакции.
   • Контекст, потолок голосов и автоочистка прежние: новых
     циклов и узлов сверх голосов не появляется.

   Блок C (вторая правка):
   • Кнопка звука — иконкой-эмодзи с явным состоянием: 🔊 когда
     звук включён, 🔇 когда выключен. Подпись для доступности
     (title) осталась текстом, data-state прежний — стилизация
     выключенного состояния в ui.css работает без изменений.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var CFG = U.config;
  var MAX_VOICES = 14;              // полифония: бережём нетбук
  var ctx = null;
  var master = null;
  var comp = null;
  var noiseBuf = null;
  var audioOK = true;
  var voices = 0;
  var muted = false;
  var btnEl = null;
  var inited = false;

  /* ---------- Контекст и мастер-цепочка ---------- */

  function ensureCtx() {
    if (ctx || !audioOK) return !!ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { audioOK = false; return false; }
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : CFG.MASTER_VOLUME;
      master.connect(comp);
      comp.connect(ctx.destination);
      makeNoise();
    } catch (e) {
      audioOK = false;
      ctx = null;
    }
    return !!ctx;
  }

  function makeNoise() {
    var len = Math.floor(ctx.sampleRate * 0.15);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function unlock() {
    if (!ensureCtx()) return;
    if (ctx.state === "suspended") ctx.resume();
  }

  /* ---------- Голоса: осциллятор с огибающей, автоочистка ---------- */

  function tone(spec, when) {
    if (voices >= MAX_VOICES) return;
    var t0 = when + (spec.at || 0);
    var dur = spec.d;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = spec.w || "sine";
    osc.frequency.setValueAtTime(spec.f[0], t0);
    if (spec.f[1] && spec.f[1] !== spec.f[0]) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, spec.f[1]), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(spec.v, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var head = osc;
    if (spec.lp) {
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = spec.lp;
      osc.connect(lp);
      head = lp;
    }
    head.connect(g);
    g.connect(master);
    voices += 1;
    osc.onended = function () {
      voices -= 1;
      try { osc.disconnect(); g.disconnect(); if (head !== osc) head.disconnect(); } catch (e) {}
    };
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function bite(when, freq, vol) {
    if (voices >= MAX_VOICES || !noiseBuf) return;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = 1.2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    src.connect(bp); bp.connect(g); g.connect(master);
    voices += 1;
    src.onended = function () {
      voices -= 1;
      try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {}
    };
    src.start(when);
    src.stop(when + 0.1);
  }

  /* ---------- cues: каждый привязан к видимому событию ---------- */

  var CUES = {
    move: function (t) {
      tone({ w: "triangle", f: [320, 430], d: 0.10, v: 0.5 }, t);
    },
    capture: function (t) {
      tone({ w: "triangle", f: [540, 260], d: 0.13, v: 0.55 }, t);
      tone({ w: "square", f: [900, 700], d: 0.05, v: 0.18, at: 0.02 }, t);
    },
    chomp: function (t) {
      tone({ w: "sawtooth", f: [150, 85], d: 0.16, v: 0.5, lp: 600 }, t);
      bite(t + 0.01, 320, 0.3);
      tone({ w: "sawtooth", f: [120, 70], d: 0.14, v: 0.45, at: 0.15, lp: 500 }, t);
      bite(t + 0.16, 260, 0.25);
    },
    /* Огр: низкие голоса с хрипотцой, по одному на реакцию. */
    ogreLaugh: function (t) {
      [[170, 110], [150, 95], [165, 105], [140, 85]].forEach(function (p, i) {
        tone({ w: "sawtooth", f: p, d: 0.13, v: 0.42, lp: 520, at: i * 0.16 }, t);
      });
      bite(t + 0.02, 240, 0.16);
      bite(t + 0.34, 210, 0.14);
    },
    ogreGrowl: function (t) {
      tone({ w: "sawtooth", f: [95, 68], d: 0.45, v: 0.45, lp: 300 }, t);
      tone({ w: "square", f: [62, 50], d: 0.4, v: 0.22, lp: 220, at: 0.03 }, t);
      bite(t + 0.05, 180, 0.18);
      bite(t + 0.26, 150, 0.14);
    },
    ogreSmirk: function (t) {
      tone({ w: "triangle", f: [300, 240], d: 0.07, v: 0.3 }, t);
      tone({ w: "sine", f: [420, 330], d: 0.09, v: 0.24, at: 0.09 }, t);
      bite(t + 0.02, 500, 0.1);
    },
    heart: function (t) {
      tone({ w: "sine", f: [660, 640], d: 0.14, v: 0.4 }, t);
      tone({ w: "sine", f: [440, 420], d: 0.16, v: 0.4, at: 0.13 }, t);
      tone({ w: "sine", f: [330, 300], d: 0.22, v: 0.35, at: 0.27 }, t);
    },
    fanfare: function (t) {
      var notes = [523, 659, 784, 1047];
      notes.forEach(function (f, i) {
        tone({ w: "triangle", f: [f, f], d: i === 3 ? 0.4 : 0.16, v: 0.45, at: i * 0.11 }, t);
      });
      tone({ w: "sine", f: [1568, 2093], d: 0.2, v: 0.2, at: 0.45 }, t);
    },
    chest: function (t) {
      tone({ w: "triangle", f: [160, 230], d: 0.25, v: 0.45 }, t);
      [1047, 1319, 1568].forEach(function (f, i) {
        tone({ w: "sine", f: [f, f], d: 0.14, v: 0.3, at: 0.22 + i * 0.1 }, t);
      });
    },
    sparkle: function (t) {
      tone({ w: "sine", f: [1500, 2100], d: 0.08, v: 0.22 }, t);
    },
    step: function (t) {
      tone({ w: "triangle", f: [440, 560], d: 0.09, v: 0.4 }, t);
      tone({ w: "triangle", f: [560, 700], d: 0.10, v: 0.4, at: 0.08 }, t);
    },
    back: function (t) {
      tone({ w: "triangle", f: [420, 330], d: 0.12, v: 0.35 }, t);
      tone({ w: "triangle", f: [330, 260], d: 0.14, v: 0.30, at: 0.10 }, t);
    },
    hint: function (t) {
      tone({ w: "sine", f: [520, 520], d: 0.07, v: 0.3 }, t);
      tone({ w: "sine", f: [520, 520], d: 0.07, v: 0.3, at: 0.10 }, t);
    },
    click: function (t) {
      tone({ w: "sine", f: [760, 720], d: 0.04, v: 0.22 }, t);
    }
  };

  function play(name) {
    if (muted || !audioOK) return;
    if (!ensureCtx()) return;
    if (ctx.state === "suspended") ctx.resume();
    var cue = CUES[name];
    if (!cue || voices >= MAX_VOICES) return;
    cue(ctx.currentTime + 0.01);
  }

  /* ---------- Mute: состояние, кнопка, сейв ---------- */

  function applyGain() {
    if (!master) return;
    var target = muted ? 0 : CFG.MASTER_VOLUME;
    master.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
  }

  /* Кнопка звука — иконкой-эмодзи с явным состоянием: 🔊 включён,
     🔇 выключен. Подпись для доступности (title) осталась текстом,
     data-state прежний — стилизация выключенного состояния в
     ui.css работает без изменений. */
  function syncBtn() {
    if (!btnEl) return;
    btnEl.textContent = muted ? "🔇" : "🔊";
    btnEl.dataset.state = muted ? "off" : "on";
    btnEl.setAttribute("aria-pressed", muted ? "false" : "true");
    btnEl.title = muted ? "Включить звук" : "Выключить звук";
  }

  function setMuted(m) {
    muted = !!m;
    applyGain();
    syncBtn();
    U.save.setSound(!muted);
    if (!muted) unlock();
  }

  function toggle() { setMuted(!muted); }
  function isMuted() { return muted; }
  function ready() { return audioOK && !!ctx; }

  /* ---------- init: кнопка + первый жест + видимость ----------
     Подписки нативные: постоянная кнопка и lifecycle не должны
     сниматься через util.offAll() при смене экранов. */

  function init(btn) {
    if (inited) return;
    inited = true;
    btnEl = btn || null;
    muted = !U.save.state.sound;
    syncBtn();

    if (btnEl) {
      btnEl.addEventListener("click", function () {
        toggle();
        if (!muted) play("click");
      });
    }

    var gestured = false;
    function firstGesture() {
      if (gestured) return;
      gestured = true;
      unlock();
    }
    window.addEventListener("pointerdown", firstGesture, { once: true });
    window.addEventListener("keydown", firstGesture, { once: true });

    document.addEventListener("visibilitychange", function () {
      if (!ctx) return;
      if (document.hidden) { ctx.suspend(); }
      else if (!muted) { ctx.resume(); }
    });
  }

  U.audio = {
    init: init,
    unlock: unlock,
    play: play,
    setMuted: setMuted,
    toggle: toggle,
    isMuted: isMuted,
    ready: ready
  };
})();
