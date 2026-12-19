/* ============================================================
   pool.js — пул воркеров и очередь задач (блок G, пункты 1+3).
   Настройки (ключ unicorn-rescue-perf): workers "auto"|1|2|3,
   queue 0|1|2 (глубина очереди готовых задач), pregen true|false.
   auto = max(1, min(2, hardwareConcurrency−1)): на нетбуке
   ASUS 1225B (2 ядра) = 1 воркер, второе ядро — интерфейсу.
   Запасной путь: если воркер недоступен/ошибся/не ответил за
   таймаут — счёт синхронно U.gen.makeTask в главном потоке.
   Журнал used передаётся воркеру из главной (fenlog.all).
   API: init, request(mode,level,seed,side)→Promise<task>,
   take(mode,level,side)→task|null, prefetch(mode,level,side),
   setConfig/getConfig, stats, available.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util;
var PERF_KEY = "unicorn-rescue-perf";
var TIMEOUT_MS = 8000;

var conf = { workers: "auto", queue: 1, pregen: true };
var workers = [];
var waitQueue = [];
var readyQueue = [];
var inflightPrefetch = 0;
var seq = 0;
var workersAvailable = false;

function loadConf() {
  try {
    var raw = window.localStorage.getItem(PERF_KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && typeof p === "object") {
        if (p.workers === "auto" || p.workers === 1 || p.workers === 2 || p.workers === 3) conf.workers = p.workers;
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
  return Math.max(1, Math.min(2, hc - 1));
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

/* ---------- Воркеры ---------- */
function spawn() {
  var rec = { w: null, busy: false, current: null, timer: 0 };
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
      rec.current = null; rec.busy = false;
      if (m.task) cb(m.task);
      else cb(syncMake(rec.lastMode, rec.lastLevel, rec.lastSeed, rec.lastSide));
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
  inflightPrefetch = 0;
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
  rec.timer = setTimeout(function () {
    if (!rec.current || rec.current.id !== req.id) return;
    rec.current = null; rec.busy = false;
    try { rec.w.terminate(); } catch (e) {}
    var i = workers.indexOf(rec);
    if (i >= 0) workers.splice(i, 1);
    var nr = spawn();
    if (nr) workers.push(nr); else workersAvailable = workers.length > 0;
    req.cb(syncMake(req.mode, req.level, req.seed, req.side));
    drain();
  }, TIMEOUT_MS);
  try {
    rec.w.postMessage({
      type: "gen", id: req.id, mode: req.mode, level: req.level,
      seed: req.seed, side: req.side, used: usedList()
    });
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
function prefetch(mode, level, side) {
  if (!conf.pregen || conf.queue <= 0) return;
  while (readyQueue.length + inflightPrefetch < conf.queue) {
    inflightPrefetch++;
    request(mode, level, util.randSeed(), side).then(function (t) {
      inflightPrefetch--;
      readyQueue.push({ mode: mode, level: level, side: side, task: t });
    });
  }
}

/* ---------- Настройки /生命周期 ---------- */
function setConfig(patch) {
  if (patch.workers === "auto" || patch.workers === 1 || patch.workers === 2 || patch.workers === 3) conf.workers = patch.workers;
  if (patch.queue === 0 || patch.queue === 1 || patch.queue === 2) conf.queue = patch.queue;
  if (typeof patch.pregen === "boolean") conf.pregen = patch.pregen;
  saveConf();
  rebuild();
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
  setConfig: setConfig, getConfig: getConfig, stats: stats,
  available: available, syncMake: syncMake
};
})();
