/* ============================================================
   rewards.js — сундук и награды (блок F). Выдача идемпотентна.
   Мутации только через U.save.update.

   Блок F:
   • Сундук: жребий редкости 75/20/5 (обычное/редкое/особое).
     Случайный ещё не открытый предмет выпавшей редкости; если её
     не осталось — добор из редкости, где ещё есть предметы.
     Всегда ровно один новый предмет, без дублей и пустых сундуков.
     Звёзд сундук НЕ добавляет (звёзды только за задачи).
   • Юбилеев 5/15/30 нет — нечему пропускаться.
   • Награды (достижения) дают только бейджи: grantSpecial ничего
     не выдаёт и не добавляет звёзд (потоп убран).
   • Замок даёт принцессу и праздник, но НЕ предмет: grantCastle
     возвращает null.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config;

  var PRINCESS_NAMES = ["Аврора", "Белла", "Селена"];

  /* ---------- Имена ---------- */
  function itemName(id) {
    var d = null;
    for (var i = 0; i < CFG.DECO.length; i++) if (CFG.DECO[i].id === id) { d = CFG.DECO[i]; break; }
    if (!d) return id;
    var fams = CFG.DECO_FAMILY_NAMES[d.slot] || {};
    var fam = fams[d.family] || d.family;
    var col = CFG.DECO_COLOR_NAMES[d.color] || d.color;
    return fam + " · " + col;
  }
  function rarityOf(id) {
    for (var i = 0; i < CFG.DECO.length; i++) if (CFG.DECO[i].id === id) return CFG.DECO[i].rarity;
    return null;
  }
  function rarityName(id) {
    var r = rarityOf(id);
    return r ? (CFG.DECO_RARITY_NAMES[r] || r) : "";
  }
  function princessName(v) { return PRINCESS_NAMES[v % PRINCESS_NAMES.length]; }

  /* ---------- Открытие предметов ---------- */
  function isUnlocked(id) { return U.save.state.deco.unlocked.indexOf(id) >= 0; }
  function unlock(id) {
    if (isUnlocked(id)) return false;
    U.save.update(function (s) { s.deco.unlocked.push(id); });
    return true;
  }

  function poolBy(rarities) {
    var un = U.save.state.deco.unlocked;
    return CFG.DECO.filter(function (d) {
      return rarities.indexOf(d.rarity) >= 0 && un.indexOf(d.id) < 0;
    });
  }
  function pick(list) {
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  /* Жребий редкости по шансам из config. */
  function rollRarity() {
    var c = CFG.CHEST_RARITY_CHANCE;
    var r = Math.random();
    if (r < c.common) return "common";
    if (r < c.common + c.rare) return "rare";
    return "special";
  }

  /* Пул сундука: выпавшая редкость, иначе добор из остатка. */
  function chestPool() {
    var rolled = rollRarity();
    var order = [rolled, "rare", "special", "common"];
    for (var i = 0; i < order.length; i++) {
      var p = poolBy([order[i]]);
      if (p.length) return p;
    }
    return [];
  }

  /* Сундук: один новый предмет. null — всё уже своё. Звёзд не даёт. */
  function grantChest() {
    var it = pick(chestPool());
    if (it) unlock(it.id);
    return it;
  }

  /* Награды: только бейджи. Ничего не выдаём и звёзд не добавляем. */
  function grantSpecial(achId, tier) {
    return null;
  }

  /* Замок: принцесса и праздник на карте; предмета нет. */
  function grantCastle() {
    return null;
  }

  function totalStars() {
    var s = U.save.state.stars || {};
    return (s.red || 0) + (s.blue || 0) + (s.green || 0);
  }

  function summary() {
    var st = U.save.state;
    return {
      stars: totalStars(),
      eaten: st.eaten,
      princesses: st.princesses.length,
      decoUnlocked: st.deco.unlocked.length,
      decoTotal: CFG.DECO.length,
      chestLeft: poolBy(["common", "rare", "special"]).length
    };
  }

  U.rewards = {
    grantChest: grantChest,
    grantSpecial: grantSpecial,
    grantCastle: grantCastle,
    unlock: unlock,
    isUnlocked: isUnlocked,
    chestPool: chestPool,
    itemName: itemName,
    rarityOf: rarityOf,
    rarityName: rarityName,
    princessName: princessName,
    summary: summary
  };
})();
