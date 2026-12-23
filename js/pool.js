/* ============================================================
   pool.js — пул воркеров и очередь задач (блок G, 0.6.3).
   0.6.3 (доводка оптимизации): глубокая спекулятивная очередь —
   prefetch греет и следующий уровень (обе стороны), чтобы
   повышение уровня и следующая задача брались из очереди без
   ожидания счёта. Ёмкость на ключ прежняя.
   0.6.2 (Э4): асинхронный requestCalc(op, payload) для nextStep
   (ответ огра) и punish (наказание) — считаются в воркере, тем же
   сторожем и с запасным синхронным путём; диспетчер стал общим
   для gen и calc. Поведение gen не изменилось.
   0.6.1 (Э3): журнал used шлётся воркеру только при изменении
   (и на первом запросе каждого воркера); воркер 0.6.0 сохраняет
   прежний журнал, если used не прислан.
   0.6.0 (Э3, ускорение): «Авто» до 4 потоков на сильных
   устройствах (на нетбуке по-прежнему 1); очередь по умолчанию 2
   на ключ; смена размера очереди/предгенерации НЕ перезапускает
   воркеры; сторож ждёт медленный воркер (30 с) и при зависании
   перепоручает запрос новому воркеру, а не пересчитывает синхронно
   в главном потоке — синхронный путь лишь последний запасной вариант.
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
function syncRun(req) {
  if (req.kind === "calc") {
    if (req.op === "nextStep") return U.gen.nextStep(req.pos, req.mode, req.side, req.level, req.move);
    return U.gen.punishMove(req.pos);
  }
  return syncMake(req.mode, req.level, req.seed, req.side);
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
    if (!rec.current || m.id !== rec.current.id) return;
    if (m.type === "task" || m.type === "calc") {
      clearTimeout(rec.timer); rec.timer = 0;
      var req = rec.current;
      rec.current = null; rec.busy = false;
      if (m.type === "calc") req.cb(m.result);
      else if (m.task) req.cb(m.task);
      else req.cb(syncRun(req));
      drain();
    }
  };
  rec.w.onerror = function () {
    if (rec.current) {
      clearTimeout(rec.timer); rec.timer = 0;
      var req = rec.current;
      rec.current = null; rec.busy = false;
      req.cb(syncRun(req));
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
      req.cb(syncRun(req));
    } else {
      waitQueue.unshift(req);
    }
    drain();
  }, TIMEOUT_MS);
  try {
    var msg;
    if (req.kind === "calc") {
      msg = { type: "calc", id: req.id, op: req.op, pos: req.pos };
      if (req.op === "nextStep") {
        msg.mode = req.mode; msg.side = req.side; msg.level = req.level; msg.move = req.move;
      }
    } else {
      msg = { type: "gen", id: req.id, mode: req.mode, level: req.level, seed: req.seed, side: req.side };
    }
    var ul = usedList();
    var sig = ul.join("|");
    if (rec.usedSig !== sig) { msg.used = ul; rec.usedSig = sig; }
    rec.w.postMessage(msg);
  } catch (e) {
    clearTimeout(rec.timer); rec.timer = 0;
    rec.current = null; rec.busy = false;
    req.cb(syncRun(req));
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
    var req = { id: ++seq, kind: "gen", mode: mode, level: level, seed: seed, side: side, cb: resolve };
    var rec = idleWorker();
    if (rec) dispatch(rec, req);
    else waitQueue.push(req);
  });
}
function requestCalc(op, payload) {
  return new Promise(function (resolve) {
    var req = { id: ++seq, kind: "calc", op: op, pos: payload.pos, cb: resolve };
    if (op === "nextStep") {
      req.mode = payload.mode; req.side = payload.side; req.level = payload.level; req.move = payload.move;
    }
    if (!workersAvailable || !workers.length) {
      resolve(syncRun(req));
      return;
    }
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
/* 0.6.3: греем и следующий уровень, чтобы level-up был мгновенным. */
function prefetch(mode, level, side) {
  fillKey(mode, level, side);
  fillKey(mode, level, oppSide(side));
  var nl = Math.min(level + 1, CFG.LEVELS_PER_MODE);
  if (nl !== level) {
    fillKey(mode, nl, side);
    fillKey(mode, nl, oppSide(side));
  }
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
  init: init, request: request, requestCalc: requestCalc, take: take, prefetch: prefetch,
  clearQueue: clearQueue,
  setConfig: setConfig, getConfig: getConfig, stats: stats,
  available: available, syncMake: syncMake
};
})();
