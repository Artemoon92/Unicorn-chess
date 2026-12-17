/* ============================================================
   rewards.js — сундук и награды (§7). Тринадцатый <script>.
   Сундук даёт обычные украшения; особенные — за достижения.
   Выдача идемпотентна. Мутации только через U.save.update.

   Изменения 0.4.4 (Э1):
   • SPECIAL_FOR.noLupa → SPECIAL_FOR.noHint — ключ семьи
     подсказки переименован вместе с сейвом и достижениями.
   • Каталог, названия и сама выдача пока прежние: гибридная
     выдача с редкостью и ~85 предметов — Э2.
============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config;

  var STARS_CHEST = 3;              // бонус за спасение
  var STARS_ACH = 5;                // бонус за достижение

  var NAMES = {
    crown: "Корона", bow: "Бант", cloak: "Плащ", wings: "Крылья",
    glasses: "Очки", hat: "Шляпа", hornColor: "Цветной рог",
    mane: "Грива", tailRibbon: "Лента на хвост", glow: "Свечение"
  };
  var PRINCESS_NAMES = ["Аврора", "Белла", "Селена"];

  // Особенные украшения — за конкретные достижения.
  var SPECIAL_FOR = { firstRescue: "crown", savior: "wings", noHint: "glow" };

  function itemName(id) { return NAMES[id] || id; }
  function princessName(v) { return PRINCESS_NAMES[v % PRINCESS_NAMES.length]; }

  function isUnlocked(id) {
    return U.save.state.deco.unlocked.indexOf(id) >= 0;
  }
  function unlock(id) {
    if (isUnlocked(id)) return false;
    U.save.update(function (s) { s.deco.unlocked.push(id); });
    return true;
  }

  function chestPool() {
    var st = U.save.state;
    return CFG.DECO.filter(function (d) {
      return !d.special && st.deco.unlocked.indexOf(d.id) < 0;
    });
  }

  /* Сундук: обычное украшение + звёзды. Возвращает предмет или null. */
  function grantChest() {
    var pool = chestPool();
    var item = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    if (item) unlock(item.id);
    U.save.update(function (s) { s.stars += STARS_CHEST; });
    return item;
  }

  /* Особенное украшение за достижение (вызывает achievements.js). */
  function grantSpecial(achId) {
    var id = SPECIAL_FOR[achId];
    if (!id) {
      U.save.update(function (s) { s.stars += STARS_ACH; });
      return null;
    }
    var item = null;
    CFG.DECO.forEach(function (d) { if (d.id === id) item = d; });
    unlock(id);
    U.save.update(function (s) { s.stars += STARS_ACH; });
    return item;
  }

  /* Сводка для уголка родителей / экрана достижений. */
  function summary() {
    var st = U.save.state;
    return {
      stars: st.stars,
      eaten: st.eaten,
      princesses: st.princesses.length,
      decoUnlocked: st.deco.unlocked.length,
      decoTotal: CFG.DECO.length,
      chestLeft: chestPool().length
    };
  }

  U.rewards = {
    grantChest: grantChest,
    grantSpecial: grantSpecial,
    unlock: unlock,
    isUnlocked: isUnlocked,
    chestPool: chestPool,
    itemName: itemName,
    princessName: princessName,
    summary: summary,
    SPECIAL_FOR: SPECIAL_FOR
  };
})();
