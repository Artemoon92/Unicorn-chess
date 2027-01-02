/* ============================================================
   worker.js — фоновый счёт задач (блок G, 0.9.0).
   0.9.0 (починки по аудиту): две правки.
   1) Отправка результата (task/calc) под защитой: если браузер
      не может переслать результат (например, внутри осталась
      функция), воркер НЕ падает, а шлёт пустой результат со
      строкой ошибки — пул умеет: заготовку отменить, обычную
      задачу пересчитать запасным путём.
   2) Метка версии из собственного адреса (?v=…) клеится на все
      importScripts: свежий комплект справочников, иначе браузер
      может подсунуть старые из кэша. Без метки в адресе —
      поведение прежнее.
   Классический worker (без модулей), грузит чистые модули через
   importScripts: config, util, chess, engine, gen. DOM/localStorage
   здесь нет: журнал расстановок подменяется заглушкой из списка
   used, который присылает главная (она же ведёт настоящий fenlog).
   Библиотеку-ассистент НЕ грузим: engine работает на своём переборе
   (легче для слабых устройств). Обмен — structured clone.
   Протокол: {type:"gen", id, mode, level, seed, side, used[]} →
             {type:"task", id, task, error}
             {type:"calc", id, op, pos, …} → {type:"calc", id, result, error}
             {type:"ping", id} → {type:"pong", id}
             при готовности → {type:"ready"}
   0.6.0 (Э3): если запрос не содержит used, воркер СОХРАНЯЕТ
   прежний журнал, а не сбрасывает его — пул может слать журнал
   только при изменении (ужатие трафика) без потери «без повторов».
   С полным used поведение прежним.
   0.6.1 (Э4): операции calc — nextStep (ответ огра в многоходовой
   задаче) и punish (наказание после ошибки) считаются здесь, в
   фоне, а не в главном потоке. Журнал used учитывается как в gen.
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
/* 0.9: метка версии из адреса самого воркера — на каждый справочник. */
var VQ = (self.location && self.location.search) || "";
importScripts("config.js" + VQ, "util.js" + VQ, "chess.js" + VQ, "engine.js" + VQ, "gen.js" + VQ);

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
    /* 0.9: отправка под защитой — сбой пересылки не роняет воркер. */
    try {
      self.postMessage({ type: "task", id: m.id, task: task, error: err });
    } catch (ex2) {
      self.postMessage({ type: "task", id: m.id, task: null,
        error: "postMessage: " + String((ex2 && ex2.message) || ex2) });
    }
  } else if (m.type === "calc") {
    if (Array.isArray(m.used)) used = m.used;
    var result = null, cerr = null;
    try {
      if (m.op === "nextStep") result = self.U.gen.nextStep(m.pos, m.mode, m.side, m.level, m.move);
      else if (m.op === "punish") result = self.U.gen.punishMove(m.pos);
    } catch (ex) {
      cerr = String((ex && ex.message) || ex);
    }
    /* 0.9: та же защита для расчётов (ответ огра / наказание). */
    try {
      self.postMessage({ type: "calc", id: m.id, result: result, error: cerr });
    } catch (ex2) {
      self.postMessage({ type: "calc", id: m.id, result: null,
        error: "postMessage: " + String((ex2 && ex2.message) || ex2) });
    }
  } else if (m.type === "ping") {
    self.postMessage({ type: "pong", id: m.id });
  }
};

self.postMessage({ type: "ready" });
