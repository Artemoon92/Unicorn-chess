/* ============================================================
   bench.js — замер скорости генерации и загрузки (блок G, 0.6.1).
   0.6.1 (починка замера «Фон»): фоновый ответ/наказание меряется на
   ОТДЕЛЬНЫХ свежих позициях (другие seed), которые воркер ещё не
   считал, — холодный TT. Раньше «фон» шёл на той же позиции, что и
   синхронный замер/предгенерация, и показывал hit кэша 0–1 мс вместо
   реального счёта. Подписи колонок уточнены («холодный кэш»).
   Игра и движок не менялись.
   0.6.0 (Э5): добавлен замер фоновых операций Э4 (nextStep/punish);
   список «Задач на тропу» получил id/name и связь с подписью (блок C).
   Панель в «Родителям»: сравнивает три пути по каждой тропе:
     • синхронно (главный поток, интерфейс замирает на время счёта);
     • воркер (фоновый поток, раунд-трип сообщения);
     • из очереди (готовая задача, почти мгновенно).
   Показывает среднее/максимум мс, прирост ×, холодный старт
   воркера и время взятия из очереди. Синхронный замер идёт
   по одной задаче с паузой между, чтобы прогресс успевал рисоваться.
   API: run(opts)→Promise<results>, mountPanel(container).
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = U.config, util = U.util, E = util.el, on = util.on;
var MODES = ["develop", "hunt", "shield"];
var LEVEL = 3;

function now() {
  return (window.performance && performance.now) ? performance.now() : Date.now();
}
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
function mx(a) { return a.length ? Math.max.apply(null, a) : 0; }
function side(i) { return i % 2 ? CFG.SIDE_O : CFG.SIDE_U; }

/* ---------- Замер ---------- */
function run(opts) {
  opts = opts || {};
  var per = opts.perMode || 5;
  var modes = opts.modes || MODES;
  var prog = opts.onProgress || function () {};
  var res = { per: per, coldMs: 0, sync: {}, worker: {}, queue: {}, speedup: {}, calc: {} };
  var coldDone = false;

  function syncMode(mode) {
    var arr = [];
    var chain = Promise.resolve();
    for (var i = 0; i < per; i++) {
      (function (i) {
        chain = chain.then(function () {
          prog("Синхронно: " + mode + " " + (i + 1) + "/" + per + " (интерфейс замирает)…");
          return tick().then(function () {
            var t0 = now();
            U.gen.makeTask(mode, LEVEL, util.randSeed(), side(i));
            arr.push(now() - t0);
          });
        });
      })(i);
    }
    return chain.then(function () {
      res.sync[mode] = { avg: avg(arr), max: mx(arr), n: arr.length };
    });
  }
  function workerMode(mode) {
    var arr = [];
    var chain = Promise.resolve();
    for (var i = 0; i < per; i++) {
      (function (i) {
        chain = chain.then(function () {
          prog("Воркер: " + mode + " " + (i + 1) + "/" + per + "…");
          var t0 = now();
          return U.pool.request(mode, LEVEL, util.randSeed(), side(i)).then(function () {
            var dt = now() - t0;
            if (!coldDone) { res.coldMs = dt; coldDone = true; }
            else arr.push(dt);
          });
        });
      })(i);
    }
    return chain.then(function () {
      res.worker[mode] = { avg: avg(arr), max: mx(arr), n: arr.length };
    });
  }
  function queueMode(mode) {
    prog("Очередь: " + mode + "…");
    U.pool.prefetch(mode, LEVEL, CFG.SIDE_U);
    return new Promise(function (resolve) {
      var tries = 0;
      (function poll() {
        var t0 = now();
        var t = U.pool.take(mode, LEVEL, CFG.SIDE_U);
        var dt = now() - t0;
        if (t) { res.queue[mode] = { avg: dt, max: dt, n: 1 }; resolve(); return; }
        if (++tries > 100) { res.queue[mode] = { avg: 0, max: 0, n: 0 }; resolve(); return; }
        setTimeout(poll, 50);
      })();
    });
  }
  function calcMode(mode) {
    var t = U.gen.makeTask(mode, LEVEL, util.randSeed(), CFG.SIDE_U);
    if (!t || !t.good || !t.good.length) { res.calc[mode] = null; return Promise.resolve(); }
    var pos = t.pos, mv = t.good[0], sd = CFG.SIDE_U;
    /* Отдельные свежие позиции для фонового замера: воркер их ещё не
       считал (холодный TT), иначе «фон» показывал бы hit кэша 0–1 мс. */
    var t2 = U.gen.makeTask(mode, LEVEL, util.randSeed(), CFG.SIDE_U);
    var ok2 = !!(t2 && t2.good && t2.good.length);
    var pos2 = ok2 ? t2.pos : pos, mv2 = ok2 ? t2.good[0] : mv;
    var t3 = U.gen.makeTask(mode, LEVEL, util.randSeed(), CFG.SIDE_U);
    var pos3 = (t3 && t3.good && t3.good.length) ? t3.pos : pos;
    prog("Фон (ответ огра/наказание, холодный кэш): " + mode + "…");
    return tick().then(function () {
      var a = now(); U.gen.nextStep(pos, mode, sd, LEVEL, mv); var nextSync = now() - a;
      var b = now(); U.gen.punishMove(pos); var punishSync = now() - b;
      var c = now();
      return U.pool.requestCalc("nextStep", { pos: pos2, mode: mode, side: sd, level: LEVEL, move: mv2 }).then(function () {
        var nextWorker = now() - c;
        var d = now();
        return U.pool.requestCalc("punish", { pos: pos3 }).then(function () {
          var punishWorker = now() - d;
          res.calc[mode] = { nextSync: nextSync, nextWorker: nextWorker, punishSync: punishSync, punishWorker: punishWorker };
        });
      });
    });
  }

  var chain = Promise.resolve();
  modes.forEach(function (m) {
    chain = chain.then(function () { return syncMode(m); })
                 .then(function () { return workerMode(m); })
                 .then(function () { return queueMode(m); })
                 .then(function () {
                   var s = res.sync[m].avg, w = res.worker[m].avg;
                   res.speedup[m] = w > 0 ? s / w : 0;
                 })
                 .then(function () { return calcMode(m); });
  });
  return chain.then(function () { prog("Готово."); return res; });
}

/* ---------- Панель ---------- */
function mountPanel(container) {
  var box = E("div", { class: "scr-bench" });
  box.appendChild(E("h3", { text: "Замер скорости" }));
  box.appendChild(E("p", { class: "scr-note", text: "Сравнивает счёт задачи в главном потоке (синхронно, с заморозкой), в воркере и взятие готовой из очереди. Синхронный замер кратко замораживает интерфейс — это и есть измеряемая величина." }));
  var row = E("div", { class: "scr-bench-row" });
  row.appendChild(E("span", { class: "scr-perf-label", id: "bench-per-label", text: "Задач на тропу" }));
  var sel = E("select", { class: "scr-perf-select", id: "bench-per", name: "bench-per", "aria-labelledby": "bench-per-label" });
  [3, 5, 10].forEach(function (n) { sel.appendChild(E("option", { value: String(n), text: String(n) })); });
  sel.value = "5";
  row.appendChild(sel);
  var btn = E("button", { class: "btn go", type: "button", text: "Замерить" });
  row.appendChild(btn);
  box.appendChild(row);
  var prog = E("div", { class: "scr-bench-prog", text: "" });
  box.appendChild(prog);
  var table = E("div", { class: "scr-bench-table" });
  box.appendChild(table);
  container.appendChild(box);

  function render(res) {
    table.textContent = "";
    var head = E("div", { class: "scr-bench-tr scr-bench-th" });
    ["Тропа", "Синхронно, мс", "Воркер, мс", "Прирост", "Из очереди, мс"].forEach(function (h) {
      head.appendChild(E("span", { text: h }));
    });
    table.appendChild(head);
    MODES.forEach(function (m) {
      var s = res.sync[m] || { avg: 0 }, w = res.worker[m] || { avg: 0 }, q = res.queue[m] || { avg: 0 };
      var tr = E("div", { class: "scr-bench-tr" });
      tr.appendChild(E("span", { text: U.modes.get(m).kid }));
      tr.appendChild(E("span", { text: Math.round(s.avg) + " (макс " + Math.round(s.max) + ")" }));
      tr.appendChild(E("span", { text: Math.round(w.avg) + " (макс " + Math.round(w.max) + ")" }));
      tr.appendChild(E("span", { class: "scr-bench-x", text: "×" + (res.speedup[m] || 0).toFixed(1) }));
      tr.appendChild(E("span", { text: q.n ? Math.round(q.avg) : "—" }));
      table.appendChild(tr);
    });
    var cold = E("div", { class: "scr-bench-cold", text: "Холодный старт воркера (первая задача): " + Math.round(res.coldMs) + " мс. Из очереди — почти 0 мс, потому что задача уже посчитана заранее." });
    table.appendChild(cold);
    var sep = E("div", { class: "scr-bench-cold", text: "Фон: ответ огра и наказание (Э4) — считаются в воркере на холодном кэше (отдельные свежие позиции), доска не замирает." });
    table.appendChild(sep);
    var ch = E("div", { class: "scr-bench-tr scr-bench-th" });
    ["Тропа", "Ответ: синхронно", "Ответ: фон (холодный)", "Наказание: синхронно", "Наказание: фон (холодный)"].forEach(function (h) {
      ch.appendChild(E("span", { text: h }));
    });
    table.appendChild(ch);
    MODES.forEach(function (m) {
      var c = res.calc[m];
      var tr = E("div", { class: "scr-bench-tr" });
      tr.appendChild(E("span", { text: U.modes.get(m).kid }));
      if (c) {
        tr.appendChild(E("span", { text: Math.round(c.nextSync) + " мс" }));
        tr.appendChild(E("span", { text: Math.round(c.nextWorker) + " мс" }));
        tr.appendChild(E("span", { text: Math.round(c.punishSync) + " мс" }));
        tr.appendChild(E("span", { text: Math.round(c.punishWorker) + " мс" }));
      } else {
        for (var k = 0; k < 4; k++) tr.appendChild(E("span", { text: "—" }));
      }
      table.appendChild(tr);
    });
  }

  on(btn, "click", function () {
    btn.disabled = true;
    table.textContent = "";
    run({
      perMode: +sel.value,
      onProgress: function (t) { prog.textContent = t; }
    }).then(function (res) {
      render(res);
      btn.disabled = false;
    }).catch(function (e) {
      prog.textContent = "Ошибка замера: " + e;
      btn.disabled = false;
    });
  });
  return { destroy: function () { if (box.parentNode) box.parentNode.removeChild(box); } };
}

U.bench = { run: run, mountPanel: mountPanel };
})();