/* ============================================================
   rewards.js — сундук и награды (§7). Тринадцатый <script>.
   Выдача идемпотентна. Мутации только через U.save.update.

   Изменения 0.4.0 (Э2):
   • Имена параметрические: семейство + цвет из config.
     Таблица названий на каждый id больше не нужна.
   • Гибридная выдача: за спасение — случайное ещё не открытое
     ОБЫЧНОЕ; на вехах 5/15/30 спасений — редкое или особое.
     Обычные кончились — идут редкие, потом особые, потом сундук
     сообщает, что всё уже своё. Дубли исключены.
   • grantSpecial(achId, tier): редкое/особое только за ЗОЛОТОЙ
     уровень (tier 3). Пока Э3 не передаёт уровень, достижения
     дают звёзды, а редкость приходит с вех.
   • Жёсткая привязка «достижение → конкретный предмет» убрана:
     её заменяет редкость.

   Блок D (третья правка):
   • grantCastle(): награда за спасение замка на карте — особое
     украшение, а если особые кончились — редкое. Звёзд НЕ
     добавляет: замок их тратит, а не зарабатывает. Дубли
     исключены тем же пулом ещё не открытых предметов.
   ============================================================ */
(function () {
  "use strict";
  window.U = window.U || {};
  var CFG = U.config;

  var STARS_CHEST = 3;              // бонус за спасение
  var STARS_ACH = 5;                // бонус за достижение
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

  /* Пул ещё не открытых предметов заданной редкости. */
  function poolBy(rarities) {
    var un = U.save.state.deco.unlocked;
    return CFG.DECO.filter(function (d) {
      return rarities.indexOf(d.rarity) >= 0 && un.indexOf(d.id) < 0;
    });
  }
  function pick(list) {
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  function isMilestone(n) { return CFG.DECO_MILESTONES.indexOf(n) >= 0; }

  /* Пул ближайшего сундука: веха — редкое/особое, иначе обычное;
     дальше по убыванию редкости, пока что-то осталось. */
  function chestPool() {
    if (isMilestone(U.save.state.princesses.length)) {
      var hi = poolBy(["rare", "special"]);
      if (hi.length) return hi;
    }
    var c = poolBy(["common"]);
    if (c.length) return c;
    var r = poolBy(["rare"]);
    if (r.length) return r;
    return poolBy(["special"]);
  }

  /* Сундук: предмет + звёзды. null — всё уже своё. */
  function grantChest() {
    var it = pick(chestPool());
    if (it) unlock(it.id);
    U.save.update(function (s) { s.stars += STARS_CHEST; });
    return it;
  }

  /* Награда за достижение. Золотой уровень — редкое или особое. */
  function grantSpecial(achId, tier) {
    U.save.update(function (s) { s.stars += STARS_ACH; });
    if (tier !== 3) return null;
    var pool = poolBy(["special"]);
    if (!pool.length) pool = poolBy(["rare"]);
    var it = pick(pool);
    if (it) unlock(it.id);
    return it;
  }

  /* Награда за спасение замка на карте: особое, иначе редкое.
     Звёзд не добавляет — замок их тратит. null — всё уже своё. */
  function grantCastle() {
    var pool = poolBy(["special"]);
    if (!pool.length) pool = poolBy(["rare"]);
    var it = pick(pool);
    if (it) unlock(it.id);
    return it;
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
