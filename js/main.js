/* ============================================================
   main.js — точка входа. Пятнадцатый <script>, последний в списке.
   Порядок: save.load → fx.init → screens.init (внутри audio.init).
   Boot строго один раз. Узлы #app и #fx создаются, если их нет.
   Первый жест и видимость владеют audio/save — здесь не дублируются.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};

  var booted = false;
  var errorCount = 0;
  var rejectionCount = 0;

  function ensureNode(tag, id, className, parent) {
    var n = document.getElementById(id);
    if (n) return n;
    n = document.createElement(tag);
    n.id = id;
    if (className) n.className = className;
    (parent || document.body).appendChild(n);
    return n;
  }

  function fail(err) {
    var host = document.getElementById("app") || document.body;
    host.innerHTML = "";
    var box = document.createElement("div");
    box.className = "boot-fail";
    box.appendChild(document.createTextNode("Игра не смогла запуститься. Покажи это взрослым:"));
    var pre = document.createElement("pre");
    pre.textContent = String(err && err.message ? err.message : err);
    box.appendChild(pre);
    var again = document.createElement("button");
    again.type = "button";
    again.className = "btn";
    again.textContent = "Перезапустить";
    again.addEventListener("click", function () { window.location.reload(); });
    box.appendChild(again);
    host.appendChild(box);
  }

  /* Ошибки после запуска не должны ломать игру молча: считаем их
     и показываем один мягкий тост, не перекрывая доску. */
  function watchErrors() {
    window.addEventListener("error", function (e) {
      errorCount++;
      if (errorCount === 1 && U.screens && U.screens.toast) {
        U.screens.toast("Что-то пошло не так. Можно нажать «Заново».");
      }
      if (e && e.error && window.console) console.error(e.error);
    });
    // Отклонённые обещания медиа (запрет автозапуска звука) — не ошибка игры.
    window.addEventListener("unhandledrejection", function (e) {
      rejectionCount++;
      if (e && e.preventDefault) e.preventDefault();
    });
  }

  function boot() {
    if (booted) return;
    booted = true;
    try {
      /* 1. Сейв: читает прогресс, считает сессию, пишет дефолты. */
      U.save.load();

      /* 2. Узлы оболочки и слоя эффектов. */
      var app = ensureNode("div", "app", "app");
      var fxCanvas = ensureNode("canvas", "fx", "fx-canvas");
      var z = parseInt(getComputedStyle(document.documentElement)
        .getPropertyValue("--z-fx"), 10);
      fxCanvas.style.position = "fixed";
      fxCanvas.style.left = "0";
      fxCanvas.style.top = "0";
      fxCanvas.style.pointerEvents = "none";
      fxCanvas.style.zIndex = String(isFinite(z) ? z : 60);

      /* 3. Эффекты: один rAF-цикл, cap DPR, лимит частиц. */
      U.fx.init(fxCanvas);

      /* 4. Оболочка: панель, экраны, кнопка звука (audio.init внутри). */
      U.screens.init(app);

      /* 5. Примирение достижений и нарядов после загрузки сейва. */
      U.achievements.track();
      U.wardrobe.refreshAll();

      /* 6. Уход со страницы: сброс отложенной записи и частиц. */
      window.addEventListener("pagehide", function () {
        U.save.flush();
        U.fx.clear();
      });
    } catch (err) {
      fail(err);
    }
  }

  /* QA (§17): живые подписки, частицы, цикл, дубли узлов, ошибки. */
  function debug() {
    return {
      booted: booted,
      version: U.config.VERSION,
      screen: U.screens.current(),
      game: U.game.state().phase,
      listeners: U.util.listenerCount(),
      particles: U.fx.count(),
      fxRunning: U.fx.running(),
      boards: document.querySelectorAll(".brd").length,
      heroes: document.querySelectorAll(".wrd-hero").length,
      canvases: document.querySelectorAll(".fx-canvas").length,
      chests: document.querySelectorAll(".game-chest").length,
      storage: U.save.available(),
      sound: !U.audio.isMuted(),
      errors: errorCount,
      rejections: rejectionCount
    };
  }

  U.debug = debug;
  U.boot = boot;

  watchErrors();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();