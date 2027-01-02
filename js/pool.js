/* ============================================================
   pool.js — пул воркеров и очередь задач (блок G + блок H, 0.9.0).
   0.9.0 (починки по аудиту): четыре правки.
   1) Без воркеров заготовки (spec) НЕ считаются в главном потоке —
      сразу отменяются. Раньше до 8 генераций подряд морозили
      экран после каждой задачи (file:// — десятки секунд).
   2) Пустой пул после падения/зависания: вся очередь раздаётся
      (заготовки — отмена, обычные — запасной путь), иначе игра
      навсегда оставалась на «Готовлю задачу…».
   3) Заготовка при падении/зависании/сбое отправки отменяется,
      а не пересчитывается синхронно.
   4) Метка версии на создании воркера (?v=VERSION): браузер не
      подсунет старый worker.js из кэша; воркер 0.9 клеит ту же
      метку на свои справочники.
   Глубины, бюджеты, пороги приёма и генератор не менялись.
   0.8.0 (починки по разбору, шесть пунктов):
   1) Смена числа потоков больше НЕ теряет запросы: незавершённые
      собираются до сноса пула и передаются новым воркерам (или
      считаются синхронно, если воркеров нет). Раньше очередь и
      текущие запросы просто выбрасывались, обещания не разрешались
      никогда — игра навсегда оставалась на «Готовлю задачу…» или
      с неактивной доской. Заготовки про запас отменяются.
   2) Приоритет: ответ огра / наказание (calc) идут раньше обычных
      задач, обычные — раньше заготовок про запас. Раньше всё стояло
      в одной очереди по порядку прихода, и на одном потоке «Огр
      думает…» ждал пересчёта заготовок. Начатый расчёт не
      прерывается — ждать придётся максимум один расчёт, не очередь.
   3) Поколение (epoch): clearQueue и пересборка поднимают номер,
      результаты заготовок прежнего поколения в очередь НЕ попадают
      (раньше очистка не отменяла начатое и очередь загрязнялась,
      в том числе в замере «на холодном кэше»).
   4) Признак изменения журнала — дешёвый (число записей + первая
      запись) вместо склейки строки из всех 500 расстановок на
      каждом запросе. Порядок записей воркеру не важен, важен состав.
   5) Упавший воркер в простое восстанавливается (раньше пул тихо
      усыхал, а после падения всех игра до конца сеанса считала в
      главном потоке и замирала на каждом ходу).
   6) Выдача готовой задачи перепроверяет журнал: позиция, которую
      ребёнок уже видел, отбрасывается, берётся следующая.
   Глубины, бюджеты, пороги приёма и генератор не менялись.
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
/* 0.8: номер поколения очереди. Растёт при очистке и пересборке;
   результаты заготовок старого поколения не кладём в очередь. */
var epoch = 0;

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
/* 0.8: дешёвый признак «журнал изменился». Состав меняется только
   при добавлении новой записи (число растёт, а на лимите сдвигается
   первая запись) или при очистке. Повторное добавление уже бывшей
   записи состав не меняет — воркеру его слать не нужно. */
function usedSig() {
  if (U.fenlog && U.fenlog.size && U.fenlog.oldest) {
    return U.fenlog.size() + ":" + (U.fenlog.oldest() || "-");
  }
  return usedList().join("|");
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
/* 0.8: уже показанная позиция не должна прийти из очереди. */
function isUsed(t) {
  if (!t || !t.pos) return false;
  if (!U.fenlog || !U.fenlog.has || !U.chess || !U.chess.toFen) return false;
  return U.fenlog.has(U.chess.toFen(t.pos));
}

/* ---------- Воркеры ---------- */
function spawn() {
  var rec = { w: null, busy: false, current: null, timer: 0, usedSig: null };
  try {
    /* 0.9: метка версии — против старого worker.js из кэша. */
    rec.w = new Worker("js/worker.js?v=" + CFG.VERSION);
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
      else if (req.spec) req.cb(null);
      else req.cb(syncRun(req));
      drain();
    }
  };
  rec.w.onerror = function () {
    if (rec.current) {
      clearTimeout(rec.timer); rec.timer = 0;
      var req = rec.current;
      rec.current = null; rec.busy = false;
      /* 0.9: заготовку при падении отменяем, не пересчитываем. */
      req.cb(req.spec ? null : syncRun(req));
    }
    rec.current = null; rec.busy = false;
    try { rec.w.terminate(); } catch (e) {}
    var i = workers.indexOf(rec);
    if (i >= 0) workers.splice(i, 1);
    /* 0.8: упавший поток заменяем, иначе пул тихо усыхает. */
    if (workers.length < desiredCount()) {
      var nr = spawn();
      if (nr) workers.push(nr);
    }
    workersAvailable = workers.length > 0;
    /* 0.9: замена не создалась и пул пуст — разрешаем очередь. */
    if (!workers.length) failQueue();
    drain();
  };
  return rec;
}
/* 0.9: пул пуст и замена не создалась — раздаём всю очередь,
   иначе запросы висят вечно («Готовлю задачу…» навсегда).
   Заготовки отменяем, обычные считаем запасным путём. */
function failQueue() {
  var pending = waitQueue;
  waitQueue = [];
  pending.forEach(function (req) {
    if (req.spec) req.cb(null);
    else req.cb(syncRun(req));
  });
}
function rebuild() {
  /* 0.8: собираем незавершённые запросы ДО сноса пула. Обычные
     запросы (задача для игры, ответ огра) обязаны получить ответ;
     заготовки про запас отменяем. */
  var pending = waitQueue.slice();
  workers.forEach(function (r) {
    clearTimeout(r.timer); r.timer = 0;
    if (r.current) pending.push(r.current);
    r.current = null; r.busy = false;
    try { r.w.terminate(); } catch (e) {}
  });
  workers = [];
  waitQueue = [];
  readyQueue = [];
  inflight = {};
  epoch++;
  var n = desiredCount();
  workersAvailable = true;
  for (var i = 0; i < n; i++) {
    var r = spawn();
    if (!r) { workersAvailable = false; break; }
    workers.push(r);
  }
  pending.forEach(function (req) {
    if (req.spec) { req.cb(null); return; }
    req.epoch = epoch;
    req.tries = 0;
    if (!workersAvailable || !workers.length) { req.cb(syncRun(req)); return; }
    waitQueue.push(req);
  });
  drain();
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
    if (req.spec) {
      /* 0.9: заготовки никогда не считаем в главном потоке. */
      req.cb(null);
    } else if (req.tries >= 2 || !workersAvailable) {
      req.cb(syncRun(req));
    } else {
      waitQueue.unshift(req);
    }
    if (!workers.length) failQueue();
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
    /* 0.8: список журнала копируем только когда он изменился. */
    var sig = usedSig();
    if (rec.usedSig !== sig) { msg.used = usedList(); rec.usedSig = sig; }
    rec.w.postMessage(msg);
  } catch (e) {
    clearTimeout(rec.timer); rec.timer = 0;
    rec.current = null; rec.busy = false;
    /* 0.9: заготовку при сбое отправки отменяем. */
    req.cb(req.spec ? null : syncRun(req));
  }
}
/* 0.8: очередь с приоритетом — ответ огра раньше задачи, задача
   раньше заготовки. Внутри одного приоритета — порядок прихода. */
function reqRank(req) { return req.kind === "calc" ? 0 : (req.spec ? 2 : 1); }
function nextReq() {
  var best = -1, bestRank = 3;
  for (var i = 0; i < waitQueue.length; i++) {
    var r = reqRank(waitQueue[i]);
    if (r < bestRank) { bestRank = r; best = i; if (r === 0) break; }
  }
  if (best < 0) return null;
  return waitQueue.splice(best, 1)[0];
}
function drain() {
  while (waitQueue.length) {
    var rec = idleWorker();
    if (!rec) break;
    var req = nextReq();
    if (!req) break;
    dispatch(rec, req);
  }
}

/* ---------- Запросы и очередь ---------- */
function request(mode, level, seed, side, spec) {
  return new Promise(function (resolve) {
    if (!workersAvailable || !workers.length) {
      /* 0.9: без воркеров заготовки отменяем сразу — иначе до 8
         генераций подряд морозят экран (file://). */
      resolve(spec ? null : syncMake(mode, level, seed, side));
      return;
    }
    var req = {
      id: ++seq, kind: "gen", mode: mode, level: level, seed: seed, side: side,
      cb: resolve, epoch: epoch, spec: !!spec
    };
    var rec = idleWorker();
    if (rec) dispatch(rec, req);
    else waitQueue.push(req);
  });
}
function requestCalc(op, payload) {
  return new Promise(function (resolve) {
    var req = { id: ++seq, kind: "calc", op: op, pos: payload.pos, cb: resolve, epoch: epoch };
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
    if (q.mode !== mode || q.level !== level || q.side !== side) continue;
    /* 0.8: заготовка могла устареть — позицию уже показывали. */
    if (isUsed(q.task)) { readyQueue.splice(i, 1); i--; continue; }
    readyQueue.splice(i, 1);
    prefetch(mode, level, side);
    return q.task;
  }
  return null;
}
/* Ёмкость на ключ; заполняем обе стороны текущего режима. */
function fillKey(mode, level, side) {
  if (!conf.pregen || conf.queue <= 0) return;
  var k = key(mode, level, side);
  var myEpoch = epoch;
  while (countKey(mode, level, side) + (inflight[k] || 0) < conf.queue) {
    inflight[k] = (inflight[k] || 0) + 1;
    request(mode, level, util.randSeed(), side, true).then(function (t) {
      /* 0.8: результат прежнего поколения в очередь не кладём. */
      if (myEpoch !== epoch) return;
      inflight[k] = Math.max(0, (inflight[k] || 0) - 1);
      if (t) readyQueue.push({ mode: mode, level: level, side: side, task: t });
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
  epoch++;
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
