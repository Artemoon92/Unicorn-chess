/* ============================================================
   util.js — общие утилиты. Второй <script> (после config.js).
   RNG по сиду, DOM/SVG-хелперы, реестр слушателей, мелочи.
   Игровой логики нет. При загрузке DOM не трогает.
   ============================================================ */
(function () {
  "use strict";

  window.U = window.U || {};

  var SVG_NS = "http://www.w3.org/2000/svg";

  /* ---------- Числа ---------- */

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function now() {
    return (window.performance && performance.now)
      ? performance.now() : Date.now();
  }

  /* ---------- Детерминированный RNG (§6: сид → та же позиция) ---------- */

  // Новый случайный сид — только для свободной тренировки.
  function randSeed() {
    return (Math.random() * 4294967296) >>> 0;
  }

  // Строка → uint32 (FNV-1a): сид из идентификатора миссии/задачи.
  function hashSeed(str) {
    var h = 0x811c9dc5;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // mulberry32: одинаковый сид → одинаковая последовательность.
  function rng(seed) {
    var s = seed >>> 0;
    function next() {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      int: function (n) { return Math.floor(next() * n); },          // 0..n-1
      between: function (a, b) { return a + Math.floor(next() * (b - a + 1)); },
      chance: function (p) { return next() < p; },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      shuffle: function (arr) {
        var a = arr.slice(), i, j, t;
        for (i = a.length - 1; i > 0; i--) {
          j = Math.floor(next() * (i + 1));
          t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
      },
      seed: function () { return seed >>> 0; }
    };
  }

  /* ---------- Данные ---------- */

  // Позиции и сохранения — простые JSON-данные, клонируем безопасно.
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  var _uid = 0;
  function uid(prefix) {
    _uid += 1;
    return (prefix || "id") + "-" + _uid;
  }

  /* ---------- DOM ---------- */

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function applyAttrs(node, attrs, isSvg) {
    if (!attrs) return;
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null) return;
      if (k === "text") { node.textContent = v; }
      else if (k === "class") {
        if (isSvg) node.setAttribute("class", v); else node.className = v;
      }
      else if (k === "style" && typeof v === "object") {
        Object.keys(v).forEach(function (s) { node.style[s] = v[s]; });
      }
      else if (k === "dataset") {
        Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; });
      }
      else node.setAttribute(k, v);
    });
  }

  function appendKids(node, kids) {
    if (kids == null) return;
    if (!Array.isArray(kids)) kids = [kids];
    kids.forEach(function (c) {
      if (c == null) return;
      node.appendChild(
        (typeof c === "string" || typeof c === "number")
          ? document.createTextNode(String(c)) : c
      );
    });
  }

  // HTML-элемент: el("div", {class:"cell", dataset:{f:"a"}}, [kids])
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    applyAttrs(n, attrs, false);
    appendKids(n, kids);
    return n;
  }

  // SVG-элемент: svg("circle", {cx:32, cy:32, r:6})
  function svg(tag, attrs, kids) {
    var n = document.createElementNS(SVG_NS, tag);
    applyAttrs(n, attrs, true);
    appendKids(n, kids);
    return n;
  }

  /* ---------- Слушатели: реестр против дублей (§13, §17) ----------
     Все игровые подписки идут через on(); при смене экрана/рестарте
     вызывается offAll() — старые не копятся. */

  var listeners = [];

  function on(target, type, fn, opts) {
    var o = opts || false;
    target.addEventListener(type, fn, o);
    listeners.push([target, type, fn, o]);
    return fn;
  }

  function off(target, type, fn) {
    for (var i = listeners.length - 1; i >= 0; i--) {
      var L = listeners[i];
      if (L[0] === target && L[1] === type && L[2] === fn) {
        target.removeEventListener(type, fn, L[3]);
        listeners.splice(i, 1);
      }
    }
  }

  function offAll() {
    listeners.forEach(function (L) {
      L[0].removeEventListener(L[1], L[2], L[3]);
    });
    listeners.length = 0;
  }

  // Для QA: сколько подписок живо сейчас.
  function listenerCount() {
    return listeners.length;
  }

  /* ---------- Текст ---------- */

  // Русские склонения: plural(3, "шаг", "шага", "шагов") → "шага"
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  // Секунды → "м:сс" для статистики в уголке родителей.
  function fmtTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  /* ---------- Экспорт ---------- */

  U.util = {
    clamp: clamp,
    lerp: lerp,
    now: now,
    randSeed: randSeed,
    hashSeed: hashSeed,
    rng: rng,
    clone: clone,
    uid: uid,
    qs: qs,
    qsa: qsa,
    el: el,
    svg: svg,
    on: on,
    off: off,
    offAll: offAll,
    listenerCount: listenerCount,
    plural: plural,
    fmtTime: fmtTime
  };
})();