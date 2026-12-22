/* ============================================================
   pool.js — пул воркеров и очередь задач (блок G, 0.6.1).
   0.6.0 (Э3, ускорение): «Авто» до 4 потоков на сильных
   устройствах (на нетбуке по-прежнему 1); очередь по умолчанию 2
   на ключ; смена размера очереди/предгенерации НЕ перезапускает
   воркеры (перезапуск только при смене числа потоков); сторож
   ждёт медленный воркер (30 с) и при зависании перепоручает запрос
   новому воркеру, а не пересчитывает синхронно в главном потоке —
   синхронный путь остался лишь последним запасным вариантом.
   0.6.1 (Э3): журнал used шлётся воркеру только при изменении
   (и на первом запросе каждого воркера); воркер 0.6.0 сохраняет
   прежний журнал, если used не прислан. Ёмкость очереди — на
   ключ, prefetch заполняет обе стороны текущего режима.
   0.4.2: ёмкость очереди считается ОТДЕЛЬНО на каждый ключ;
   clearQueue для изоляции замеров.
   Настройки: workers auto|1|2|3|4 (auto=min(4,ядра−1)),
   queue 0|1|2 (на ключ, по умолчанию 2), pregen.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util;
var PERF_KEY = "unicorn-rescue-perf";
var TIMEOUT_MS = 30000;

var conf = { workers: "auto", queue: 2, pregen: true };
var workers = [];
var waitQueue = [];
var readyQueue = [];
var inflight = {};
var seq = 0;
var workersAvailable = false;

function loadConf() {
  try {
    var raw = window.localStorage.getItem(PERF_KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && typeof p === "object") {
        if (p.workers === "auto" || p.workers === 1 || p.workers === 2 || p.workers === 3 || p.workers === 4) conf.workers = p.workers;
        if (p.queue === 0 || p.queue === 1 || p.queue === 2) conf.queue = p.queue;
        if (typeof p.pregen === "boolean") conf.pregen = p.pregen;
      }
    }
  } catch (e) {}
}
function saveConf() {
  try { window.localStorage.setItem(PERF_KEY, JSON.stringify(conf)); } catch (e) {}
}
function autoCount() {
  var hc = navigator.hardwareConcurrency || 2;
  return Math.max(1, Math.min(4, hc - 1));
}
function desiredCount() {
  return conf.workers === "auto" ? autoCount() : conf.workers;
}
function usedList() {
  return (U.fenlog && U.fenlog.all) ? U.fenlog.all() : [];
}
function syncMake(mode, level, seed, side) {
  return U.gen.makeTask(mode, level, seed, side);
}
function oppSide(s) { return s === CFG.SIDE_U ? CFG.SIDE_O : CFG.SIDE_U; }
function key(mode, level, side) { return mode + "|" + level + "|" + side; }
function countKey(mode, level, side) {
  var n = 0;
  for (var i = 0; i < readyQueue.length; i++) {
    var q = readyQueue[i];
    if (q.mode === mode && q.level === level && q.side === side) n++;
  }
  return n;
}

/* ---------- Воркеры ---------- */
function spawn() {
  var rec = { w: null, busy: false, current: null, timer: 0, usedSig: null };
  try {
    rec.w = new Worker("js/worker.js");
  } catch (e) {
    workersAvailable = false;
    return null;
  }
  rec.w.onmessage = function (e) {
    var m = e.data || {};
    if (m.type === "task" && rec.current && m.id === rec.current.id) {
      clearTimeout(rec.timer); rec.timer = 0;
      var cb = rec.current.cb;
      var lm = rec.lastMode, ll = rec.lastLevel, ls = rec.lastSeed, sd = rec.lastSide;
      rec.current = null; rec.busy = false;
      if (m.task) cb(m.task);
      else cb(syncMake(lm, ll, ls, sd));
      drain();
    }
  };
  rec.w.onerror = function () {
    if (rec.current) {
      clearTimeout(rec.timer); rec.timer = 0;
      var cb = rec.current.cb;
      var lm = rec.lastMode, ll = rec.lastLevel, ls = rec.lastSeed, sd = rec.lastSide;
      rec.current = null; rec.busy = false;
      cb(syncMake(lm, ll, ls, sd));
    }
    try { rec.w.terminate(); } catch (e) {}
    var i = workers.indexOf(rec);
    if (i >= 0) workers.splice(i, 1);
    workersAvailable = workers.length > 0;
    drain();
  };
  return rec;
}
function rebuild() {
  workers.forEach(function (r) {
    clearTimeout(r.timer);
    try { r.w.terminate(); } catch (e) {}
  });
  workers = [];
  waitQueue = [];
  readyQueue = [];
  inflight = {};
  var n = desiredCount();
  workersAvailable = true;
  for (var i = 0; i < n; i++) {
    var r = spawn();
    if (!r) { workersAvailable = false; break; }
    workers.push(r);
  }
}
function idleWorker() {
  for (var i = 0; i < workers.length; i++) if (!workers[i].busy) return workers[i];
  return null;
}
function dispatch(rec, req) {
  rec.busy = true;
  rec.current = req;
  rec.lastMode = req.mode; rec.lastLevel = req.level;
  rec.lastSeed = req.seed; rec.lastSide = req.side;
  req.tries = (req.tries || 0) + 1;
  rec.timer = setTimeout(function () {
    if (!rec.current || rec.current.id !== req.id) return;
    /* Воркер завис: убираем его, ставим нового и перепоручаем
       запрос, а не пересчитываем синхронно в главном потоке.
       Синхронный путь — только последний запасной вариант. */
    rec.current = null; rec.busy = false;
    try { rec.w.terminate(); } catch (e) {}
    var i = workers.indexOf(rec);
    if (i >= 0) workers.splice(i, 1);
    var nr = spawn();
    if (nr) workers.push(nr);
    workersAvailable = workers.length > 0;
    if (req.tries >= 2 || !workersAvailable) {
      req.cb(syncMake(req.mode, req.level, req.seed, req.side));
    } else {
      waitQueue.unshift(req);
    }
    drain();
  }, TIMEOUT_MS);
  try {
    var ul = usedList();
    var sig = ul.join("|");
    var msg = {
      type: "gen", id: req.id, mode: req.mode, level: req.level,
      seed: req.seed, side: req.side
    };
    if (rec.usedSig !== sig) { msg.used = ul; rec.usedSig = sig; }
    rec.w.postMessage(msg);
  } catch (e) {
    clearTimeout(rec.timer); rec.timer = 0;
    rec.current = null; rec.busy = false;
    req.cb(syncMake(req.mode, req.level, req.seed, req.side));
  }
}
function drain() {
  while (waitQueue.length) {
    var rec = idleWorker();
    if (!rec) break;
    dispatch(rec, waitQueue.shift());
  }
}

/* ---------- Запросы и очередь ---------- */
function request(mode, level, seed, side) {
  return new Promise(function (resolve) {
    if (!workersAvailable || !workers.length) {
      resolve(syncMake(mode, level, seed, side));
      return;
    }
    var req = { id: ++seq, mode: mode, level: level, seed: seed, side: side, cb: resolve };
    var rec = idleWorker();
    if (rec) dispatch(rec, req);
    else waitQueue.push(req);
  });
}
function take(mode, level, side) {
  for (var i = 0; i < readyQueue.length; i++) {
    var q = readyQueue[i];
    if (q.mode === mode && q.level === level && q.side === side) {
      readyQueue.splice(i, 1);
      prefetch(mode, level, side);
      return q.task;
    }
  }
  return null;
}
/* Ёмкость на ключ; заполняем обе стороны текущего режима. */
function fillKey(mode, level, side) {
  if (!conf.pregen || conf.queue <= 0) return;
  var k = key(mode, level, side);
  while (countKey(mode, level, side) + (inflight[k] || 0) < conf.queue) {
    inflight[k] = (inflight[k] || 0) + 1;
    request(mode, level, util.randSeed(), side).then(function (t) {
      inflight[k] = Math.max(0, (inflight[k] || 0) - 1);
      readyQueue.push({ mode: mode, level: level, side: side, task: t });
    });
  }
}
function prefetch(mode, level, side) {
  fillKey(mode, level, side);
  fillKey(mode, level, oppSide(side));
}
function clearQueue() {
  readyQueue = [];
  inflight = {};
}

/* ---------- Настройки / lifecycle ---------- */
function setConfig(patch) {
  var oldWorkers = conf.workers;
  if (patch.workers === "auto" || patch.workers === 1 || patch.workers === 2 || patch.workers === 3 || patch.workers === 4) conf.workers = patch.workers;
  if (patch.queue === 0 || patch.queue === 1 || patch.queue === 2) conf.queue = patch.queue;
  if (typeof patch.pregen === "boolean") conf.pregen = patch.pregen;
  saveConf();
  /* Перезапуск воркеров только при смене их числа; смена очереди
     или предгенерации живые воркеры не трогает. */
  if (conf.workers !== oldWorkers) rebuild();
}
function getConfig() { return { workers: conf.workers, queue: conf.queue, pregen: conf.pregen }; }
function stats() {
  var busy = 0;
  workers.forEach(function (r) { if (r.busy) busy++; });
  return {
    workers: workers.length, available: workersAvailable,
    busy: busy, waiting: waitQueue.length,
    ready: readyQueue.length, pregen: conf.pregen, queueDepth: conf.queue
  };
}
function available() { return workersAvailable && workers.length > 0; }
function init() {
  loadConf();
  rebuild();
}

U.pool = {
  init: init, request: request, take: take, prefetch: prefetch,
  clearQueue: clearQueue,
  setConfig: setConfig, getConfig: getConfig, stats: stats,
  available: available, syncMake: syncMake
};
})();