/* ============================================================
   worker.js — фоновый счёт задач (блок G, 0.6.0).
   Классический worker (без модулей), грузит чистые модули через
   importScripts: config, util, chess, engine, gen. DOM/localStorage
   здесь нет: журнал расстановок подменяется заглушкой из списка
   used, который присылает главная (она же ведёт настоящий fenlog).
   Библиотеку-ассистент НЕ грузим: engine работает на своём переборе
   (легче для слабых устройств). Обмен — structured clone.
   Протокол: {type:"gen", id, mode, level, seed, side, used[]} →
             {type:"task", id, task, error}
             {type:"ping", id} → {type:"pong", id}
             при готовности → {type:"ready"}
   0.6.0 (Э3): если запрос не содержит used, воркер СОХРАНЯЕТ
   прежний журнал, а не сбрасывает его — пул может слать журнал
   только при изменении (ужатие трафика) без потери «без повторов».
   С полным used поведение прежним.
   ============================================================ */
"use strict";

/* Модули пишут в window.U: в воркере window = self. */
var window = self;
/* Минимальная заглушка document: UI-функции util в воркере не
   вызываются, но модуль может тронуть document при загрузке. */
function dummyNode() {
  return {
    style: {},
    classList: { add: function () {}, remove: function () {}, toggle: function () {} },
    setAttribute: function () {},
    appendChild: function () {},
    removeChild: function () {},
    addEventListener: function () {},
    removeEventListener: function () {},
    textContent: "",
    innerHTML: ""
  };
}
var document = {
  createElement: function () { return dummyNode(); },
  createElementNS: function () { return dummyNode(); },
  addEventListener: function () {},
  removeEventListener: function () {},
  hidden: false
};

self.U = self.U || {};
importScripts("config.js", "util.js", "chess.js", "engine.js", "gen.js");

/* Журнал-заглушка: только чтение списка used от главной. */
var used = [];
function norm(f) {
  var p = String(f == null ? "" : f).trim().split(/\s+/);
  return p.slice(0, 4).join(" ");
}
self.U.fenlog = {
  has: function (f) { return used.indexOf(norm(f)) >= 0; },
  add: function () { return false; },
  oldest: function () { return null; },
  clear: function () {},
  size: function () { return used.length; },
  normalize: norm,
  available: function () { return false; }
};

self.onmessage = function (e) {
  var m = e.data || {};
  if (m.type === "gen") {
    if (Array.isArray(m.used)) used = m.used;
    var task = null, err = null;
    try {
      task = self.U.gen.makeTask(m.mode, m.level, m.seed, m.side);
    } catch (ex) {
      err = String((ex && ex.message) || ex);
    }
    self.postMessage({ type: "task", id: m.id, task: task, error: err });
  } else if (m.type === "ping") {
    self.postMessage({ type: "pong", id: m.id });
  }
};

self.postMessage({ type: "ready" });