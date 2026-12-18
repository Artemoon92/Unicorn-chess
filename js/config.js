/* ============================================================
   config.js — константы и справочные данные игры.
   Первый <script> в index.html. Создаёт глобальный объект U.
   Только данные: ничего не вычисляет, DOM не трогает,
   от других файлов не зависит. Изменяемые настройки игрока
   (звук, прогресс) живут в save.js, не здесь.

   Изменения 0.4.0 (Э3):
   • ACH_GOALS: 12 семей, у каждой три порога — бронза/серебро/
     золото. Всего 36 наград. Ключи семей — те же, что в сейве
     (ach.progress, ach.tiers), новые счётчики уже есть с Э1.
   • ACH_ORDER — порядок семей на экране наград.
   • ACH_TIERS, ACH_TIER_NAMES, ACH_TIER_KID, ACH_TIER_COLORS —
     уровни различаются не только цветом: подпись и палитра
     рамки/ленты берутся отсюда, рисунок — в achievements.js.
   • Каталог украшений, шахматы, генератор, режимы не менялись.

   Правки гардероба (четвёртая правка):
   • Гривы убраны: слот mane заменён на top (топики). Шесть
     топиков: четыре однотонных обычных, радужный и с узором —
     редкие. Каталог остаётся 87 предметов, баланс 63/18/6.
   • Порядок слоёв: плащ теперь поверх тела (читаются плечи и
     кромка), топик между телом и плащом, под подбородком.
   • Старые id грив в сейвах — сироты: фильтруются шагом rewards.

   Пятая правка: исправлена шапка комментария (убрано иноязычное
   слово). Состав каталога, слотов и слоёв прежний.

   Блок D (шестая правка):
   • Карта замков: пять регионов строгого маршрута (лето, море,
     горы, зима, лава), у каждого свой замок и цена в звёздах
     (10/25/50/90/150). Спасение автоматическое по маршруту при
     входе на карту замков, если звёзд хватает; цена списывается.
     Палитра региона задаёт стиль замка и область карты.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = {
  /* ---------- Версия и сохранение ---------- */
  VERSION: "0.4.0",
  SAVE_KEY: "unicorn-rescue-save",
  SAVE_SCHEMA: 2,                 // версия структуры localStorage
  /* ---------- Шахматы (§3) ----------
     Правила полные и нативные в chess.js — рокировка, взятие
     на проходе, промо, шах/мат/пат. Scope ребёнка прежний:
     промо всегда в ферзя, мат/пат определяются и завершают
     задачу, но не являются целью; рокировку и взятие на проходе
     ребёнок может исполнить когда легально, форсировать не нужно. */
  BOARD_SIZE: 8,
  SIDE_U: "u",                    // свои: единорого-коты (светлые)
  SIDE_O: "o",                    // огры (тёмные)
  PIECES: ["K", "Q", "R", "B", "N", "P"],
  PIECE_NAMES: {                  // id спрайта: side + "-" + name
    K: "king", Q: "queen", R: "rook",
    B: "bishop", N: "knight", P: "pawn"
  },
  PIECE_VALUE: { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 }, // K не оцениваем
  PROMOTE_TO: "Q",                // превращение всегда в ферзя
  // Индекс ряда: 0 = 8-я горизонталь (верх доски), 7 = 1-я (низ).
  PAWN_HOME: { u: 6, o: 1 },      // свои: 2-я горизонталь, огры: 7-я
  PAWN_DIR: { u: -1, o: 1 },      // направление движения пешки
  /* ---------- Ритуал хода и подсказка (§4) ---------- */
  HEARTS_PER_TASK: 3,
  HINT_AFTER_ERRORS: 2,           // текстовая подсказка после 2 ошибок
  HINT_ALWAYS_FREE: true,         // подсказка не тратит сердечки никогда
  /* ---------- Тропа и миссия (§7) ---------- */
  TRAIL_LENGTH: 7,
  TRAIL_MIN: 0,                   // ниже нуля не уходим
  STEP_SOLVED: 1,
  STEP_BLUNDER: -1,
  MISSION_TASKS_MIN: 6,
  MISSION_TASKS_MAX: 8,
  /* ---------- Карта замков (§7, блок D) ----------
     Строгий маршрут: замки спасаются по порядку, цена в звёздах.
     Спасение происходит при входе на карту замков, если звёзд
     хватает; цена списывается, регион даёт принцессу и особое
     украшение. Регион задаёт стиль замка и палитру области. */
  CASTLE_REGIONS: [
    { id: "summer",   name: "Летний луг",    ground: "#8FE3D4", accent: "#63CDBB", sky: "#CDBBF7" },
    { id: "sea",      name: "Морская бухта", ground: "#B8F2EC", accent: "#4ECDC4", sky: "#C6EFE9" },
    { id: "mountain", name: "Горный пик",    ground: "#D9D2EC", accent: "#A78BFA", sky: "#E9DDFB" },
    { id: "winter",   name: "Зимняя долина", ground: "#EFF4FB", accent: "#C6D0E0", sky: "#DCE9F7" },
    { id: "lava",     name: "Лавовый край",  ground: "#5A4470", accent: "#F06292", sky: "#3A2E55" }
  ],
  CASTLES: [
    { id: "castle-summer",   region: "summer",   name: "Замок Летнего луга",   cost: 10 },
    { id: "castle-sea",      region: "sea",      name: "Замок Морской бухты",  cost: 25 },
    { id: "castle-mountain", region: "mountain", name: "Замок Горного пика",   cost: 50 },
    { id: "castle-winter",   region: "winter",   name: "Замок Зимней долины",  cost: 90 },
    { id: "castle-lava",     region: "lava",     name: "Замок Лавового края",  cost: 150 }
  ],
  /* ---------- Режимы (§5) ---------- */
  MODE_IDS: ["develop", "hunt", "shield"],
  LEVELS_PER_MODE: 8,
  MODE_UNLOCK: { shield: { develop: 1, hunt: 1 } },
  /* ---------- Ручки сложности (§6) ----------
     Генератор эти поля не использует: они остаются метаданными
     ramp в задаче (вестигиаль, судьба — Э11). */
  DIFF_RAMP: [
    { pieces: 8,  traps: 1, guard: false, sneaky: false },
    { pieces: 9,  traps: 1, guard: false, sneaky: false },
    { pieces: 10, traps: 2, guard: false, sneaky: false },
    { pieces: 12, traps: 2, guard: true,  sneaky: false },
    { pieces: 13, traps: 2, guard: true,  sneaky: true  },
    { pieces: 14, traps: 3, guard: true,  sneaky: true  },
    { pieces: 16, traps: 3, guard: true,  sneaky: true  },
    { pieces: 18, traps: 3, guard: true,  sneaky: true  }
  ],
  /* ---------- Генератор (§6) ---------- */
  GEN_MAX_ATTEMPTS: 300,          // не используется с 0.3.0
  GEN_MAX_CANDIDATES: 40,         // симуляций ходов на позицию
  GEN_BANK_FALLBACK: true,        // не используется с 0.3.0
  /* ---------- Огр — педагогический движок (§6) ---------- */
  OGRE_DELAY_MIN_MS: 500,
  OGRE_DELAY_MAX_MS: 1000,
  OGRE_THREAT_CHANCE: 0.25,
  /* ---------- Производительность и эффекты (§13) ---------- */
  DPR_CAP: 2,
  PARTICLES_MAX: 300,
  CONFETTI_COUNT: 120,
  FX_MIN_FRAME_MS: 16,
  ALLOW_SVG_FILTERS: false,
  /* ---------- Длительности анимаций (мс) ---------- */
  MOVE_MS: 180,                   // оживает в Э6: ход копией
  CAPTURE_MS: 220,                // оживает в Э6: взятие
  GHOST_PULSE_MS: 1200,           // мёртв с 0.2.1: удаление в Э11
  HEART_BREAK_MS: 500,
  CHEST_OPEN_MS: 900,
  /* ---------- Звук (§14) ---------- */
  SOUND_DEFAULT_ON: true,
  MASTER_VOLUME: 0.6,

  /* ============================================================
     ГАРДЕРОБ (§7). Гибрид: якорные слоты и свободные слоты.
     ============================================================ */
  ANCHORS: ["head", "eyes", "cloak", "wings", "horn", "top"],
  FREE_SLOTS: { necklace: 2, bracelet: 3, earring: 2, tail: 3 },
  DECO_LAYERS: [
    "wings", "body", "top", "cloak", "horn",
    "head", "eyes", "earring", "necklace", "bracelet", "tail"
  ],
  DECO_RARITY: ["common", "rare", "special"],
  DECO_RARITY_NAMES: { common: "обычное", rare: "редкое", special: "особое" },
  DECO_MILESTONES: [5, 15, 30],
  DECO_COLORS: {
    gold:  { base: "#FFD166", dark: "#EFA93B", light: "#FFE9A8" },
    rose:  { base: "#FF8FAB", dark: "#F06292", light: "#FFD3E0" },
    turq:  { base: "#4ECDC4", dark: "#2FA9A0", light: "#B8F2EC" },
    lav:   { base: "#A78BFA", dark: "#7C5FD3", light: "#E9DDFB" },
    pearl: { base: "#FFFFFF", dark: "#D9D2EC", light: "#FFFFFF" }
  },
  DECO_COLOR_NAMES: {
    gold: "золото", rose: "роза", turq: "бирюза",
    lav: "сирень", pearl: "жемчуг"
  },
  DECO_FAMILY_NAMES: {
    head:     { crown: "Корона", hat: "Шляпа", cap: "Колпак", panama: "Панама" },
    eyes:     { round: "Круглые очки", square: "Квадратные очки", star: "Очки-звёзды", heart: "Очки-сердечки" },
    cloak:    { short: "Короткий плащ", long: "Длинный плащ", hood: "Плащ с капюшоном" },
    wings:    { feather: "Перьевые крылья", butterfly: "Крылья бабочки", fairy: "Крылья феи" },
    horn:     { spiral: "Витой рог", stripe: "Полосатый рог", gem: "Рог с самоцветами" },
    top:      { plain: "Топик", rainbow: "Радужный топик", pattern: "Топик с узором" },
    necklace: { beads: "Бусы", pendant: "Подвеска", chain: "Цепочка" },
    bracelet: { band: "Браслет-лента", beads: "Браслет из бусин", bell: "Браслет с бубенцом" },
    earring:  { drop: "Серьга-капелька", star: "Серьга-звезда", ring: "Серьга-кольцо" },
    tail:     { bow: "Бант на хвост", ribbon: "Лента на хвост", bell: "Бубенец на хвост" }
  },

  /* ---------- Каталог: 87 предметов ----------
     63 обычных (по одному за спасение), 18 редких, 6 особых
     (вехи и золотые уровни достижений). Дубли исключены выдачей.
     Гривы заменены топиками: 4 обычных однотонных + 2 редких. */
  DECO: [
    /* Головные: 4 формы × 3 цвета = 12 */
    { id: "head-crown-gold",      class: "anchor", slot: "head", family: "crown",     variant: 0, color: "gold",  rarity: "special" },
    { id: "head-crown-rose",      class: "anchor", slot: "head", family: "crown",     variant: 0, color: "rose",  rarity: "rare" },
    { id: "head-crown-turq",      class: "anchor", slot: "head", family: "crown",     variant: 0, color: "turq",  rarity: "rare" },
    { id: "head-hat-gold",        class: "anchor", slot: "head", family: "hat",       variant: 1, color: "gold",  rarity: "common" },
    { id: "head-hat-rose",        class: "anchor", slot: "head", family: "hat",       variant: 1, color: "rose",  rarity: "common" },
    { id: "head-hat-turq",        class: "anchor", slot: "head", family: "hat",       variant: 1, color: "turq",  rarity: "common" },
    { id: "head-cap-gold",        class: "anchor", slot: "head", family: "cap",       variant: 2, color: "gold",  rarity: "common" },
    { id: "head-cap-rose",        class: "anchor", slot: "head", family: "cap",       variant: 2, color: "rose",  rarity: "common" },
    { id: "head-cap-turq",        class: "anchor", slot: "head", family: "cap",       variant: 2, color: "turq",  rarity: "common" },
    { id: "head-panama-gold",     class: "anchor", slot: "head", family: "panama",    variant: 3, color: "gold",  rarity: "common" },
    { id: "head-panama-rose",     class: "anchor", slot: "head", family: "panama",    variant: 3, color: "rose",  rarity: "common" },
    { id: "head-panama-turq",     class: "anchor", slot: "head", family: "panama",    variant: 3, color: "turq",  rarity: "common" },

    /* Очки: 4 оправы × 3 цвета = 12 */
    { id: "eyes-round-lav",       class: "anchor", slot: "eyes", family: "round",     variant: 0, color: "lav",   rarity: "common" },
    { id: "eyes-round-turq",      class: "anchor", slot: "eyes", family: "round",     variant: 0, color: "turq",  rarity: "common" },
    { id: "eyes-round-gold",      class: "anchor", slot: "eyes", family: "round",     variant: 0, color: "gold",  rarity: "common" },
    { id: "eyes-square-lav",      class: "anchor", slot: "eyes", family: "square",    variant: 1, color: "lav",   rarity: "common" },
    { id: "eyes-square-turq",     class: "anchor", slot: "eyes", family: "square",    variant: 1, color: "turq",  rarity: "common" },
    { id: "eyes-square-gold",     class: "anchor", slot: "eyes", family: "square",    variant: 1, color: "gold",  rarity: "common" },
    { id: "eyes-star-lav",        class: "anchor", slot: "eyes", family: "star",      variant: 2, color: "lav",   rarity: "common" },
    { id: "eyes-star-turq",       class: "anchor", slot: "eyes", family: "star",      variant: 2, color: "turq",  rarity: "common" },
    { id: "eyes-star-gold",       class: "anchor", slot: "eyes", family: "star",      variant: 2, color: "gold",  rarity: "rare" },
    { id: "eyes-heart-lav",       class: "anchor", slot: "eyes", family: "heart",     variant: 3, color: "lav",   rarity: "rare" },
    { id: "eyes-heart-turq",      class: "anchor", slot: "eyes", family: "heart",     variant: 3, color: "turq",  rarity: "common" },
    { id: "eyes-heart-gold",      class: "anchor", slot: "eyes", family: "heart",     variant: 3, color: "gold",  rarity: "common" },

    /* Плащи: 3 формы × 3 цвета = 9 */
    { id: "cloak-short-lav",      class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "lav",   rarity: "common" },
    { id: "cloak-short-turq",     class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "turq",  rarity: "common" },
    { id: "cloak-short-rose",     class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "rose",  rarity: "common" },
    { id: "cloak-long-lav",       class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "lav",   rarity: "common" },
    { id: "cloak-long-turq",      class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "turq",  rarity: "common" },
    { id: "cloak-long-rose",      class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "rose",  rarity: "rare" },
    { id: "cloak-hood-lav",       class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "lav",   rarity: "rare" },
    { id: "cloak-hood-turq",      class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "turq",  rarity: "common" },
    { id: "cloak-hood-rose",      class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "rose",  rarity: "special" },

    /* Крылья: 3 формы × 2 цвета = 6 */
    { id: "wings-feather-pearl",  class: "anchor", slot: "wings", family: "feather",   variant: 0, color: "pearl", rarity: "common" },
    { id: "wings-feather-gold",   class: "anchor", slot: "wings", family: "feather",   variant: 0, color: "gold",  rarity: "rare" },
    { id: "wings-butterfly-pearl",class: "anchor", slot: "wings", family: "butterfly", variant: 1, color: "pearl", rarity: "common" },
    { id: "wings-butterfly-gold", class: "anchor", slot: "wings", family: "butterfly", variant: 1, color: "gold",  rarity: "rare" },
    { id: "wings-fairy-pearl",    class: "anchor", slot: "wings", family: "fairy",     variant: 2, color: "pearl", rarity: "rare" },
    { id: "wings-fairy-gold",     class: "anchor", slot: "wings", family: "fairy",     variant: 2, color: "gold",  rarity: "special" },

    /* Рог: 3 узора × 2 цвета = 6 */
    { id: "horn-spiral-gold",     class: "anchor", slot: "horn", family: "spiral",    variant: 0, color: "gold",  rarity: "common" },
    { id: "horn-spiral-turq",     class: "anchor", slot: "horn", family: "spiral",    variant: 0, color: "turq",  rarity: "common" },
    { id: "horn-stripe-gold",     class: "anchor", slot: "horn", family: "stripe",    variant: 1, color: "gold",  rarity: "common" },
    { id: "horn-stripe-turq",     class: "anchor", slot: "horn", family: "stripe",    variant: 1, color: "gold",  rarity: "common" },
    { id: "horn-gem-gold",        class: "anchor", slot: "horn", family: "gem",       variant: 2, color: "gold",  rarity: "special" },
    { id: "horn-gem-turq",        class: "anchor", slot: "horn", family: "gem",       variant: 2, color: "turq",  rarity: "rare" },

    /* Топики вместо грив: 4 однотонных обычных + 2 редких = 6 */
    { id: "top-plain-rose",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "rose",  rarity: "common" },
    { id: "top-plain-turq",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "turq",  rarity: "common" },
    { id: "top-plain-lav",        class: "anchor", slot: "top", family: "plain",      variant: 0, color: "lav",   rarity: "common" },
    { id: "top-plain-gold",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "gold",  rarity: "common" },
    { id: "top-rainbow-pearl",    class: "anchor", slot: "top", family: "rainbow",    variant: 1, color: "pearl", rarity: "rare" },
    { id: "top-pattern-rose",     class: "anchor", slot: "top", family: "pattern",    variant: 2, color: "rose",  rarity: "rare" },

    /* Бусы: 3 формы × 3 цвета = 9, два слота (короткое/длинное) */
    { id: "necklace-beads-gold",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "gold",  rarity: "common" },
    { id: "necklace-beads-turq",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "turq",  rarity: "common" },
    { id: "necklace-beads-rose",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "rose",  rarity: "common" },
    { id: "necklace-pendant-gold",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "gold",  rarity: "special" },
    { id: "necklace-pendant-turq",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "turq",  rarity: "common" },
    { id: "necklace-pendant-rose",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "rose",  rarity: "common" },
    { id: "necklace-chain-gold",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "gold",  rarity: "rare" },
    { id: "necklace-chain-turq",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "turq",  rarity: "common" },
    { id: "necklace-chain-rose",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "rose",  rarity: "common" },

    /* Браслеты: 3 формы × 3 цвета = 9, три слота по лапам */
    { id: "bracelet-band-gold",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "gold",  rarity: "common" },
    { id: "bracelet-band-turq",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "turq",  rarity: "common" },
    { id: "bracelet-band-rose",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "rose",  rarity: "common" },
    { id: "bracelet-beads-gold",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "gold",  rarity: "rare" },
    { id: "bracelet-beads-turq",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "turq",  rarity: "common" },
    { id: "bracelet-beads-rose",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "rose",  rarity: "common" },
    { id: "bracelet-bell-gold",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "gold",  rarity: "rare" },
    { id: "bracelet-bell-turq",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "turq",  rarity: "common" },
    { id: "bracelet-bell-rose",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "rose",  rarity: "common" },

    /* Серьги: 3 формы × 3 цвета = 9, два слота (левое/правое ухо) */
    { id: "earring-drop-gold",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "gold",  rarity: "common" },
    { id: "earring-drop-turq",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "turq",  rarity: "common" },
    { id: "earring-drop-rose",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "rose",  rarity: "common" },
    { id: "earring-star-gold",    class: "free", slot: "earring", family: "star",     variant: 1, color: "gold",  rarity: "rare" },
    { id: "earring-star-turq",    class: "free", slot: "earring", family: "star",     variant: 1, color: "turq",  rarity: "common" },
    { id: "earring-star-rose",    class: "free", slot: "earring", family: "star",     variant: 1, color: "rose",  rarity: "common" },
    { id: "earring-ring-gold",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "gold",  rarity: "rare" },
    { id: "earring-ring-turq",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "turq",  rarity: "common" },
    { id: "earring-ring-rose",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "rose",  rarity: "common" },

    /* Хвост: 3 формы × 3 цвета = 9, три позиции по длине */
    { id: "tail-bow-gold",        class: "free", slot: "tail", family: "bow",         variant: 0, color: "gold",  rarity: "common" },
    { id: "tail-bow-turq",        class: "free", slot: "tail", family: "bow",         variant: 0, color: "turq",  rarity: "common" },
    { id: "tail-bow-rose",        class: "free", slot: "tail", family: "bow",         variant: 0, color: "rose",  rarity: "common" },
    { id: "tail-ribbon-gold",     class: "free", slot: "tail", family: "ribbon",      variant: 1, color: "gold",  rarity: "rare" },
    { id: "tail-ribbon-turq",     class: "free", slot: "tail", family: "ribbon",      variant: 1, color: "turq",  rarity: "common" },
    { id: "tail-ribbon-rose",     class: "free", slot: "tail", family: "ribbon",      variant: 1, color: "rose",  rarity: "common" },
    { id: "tail-bell-gold",       class: "free", slot: "tail", family: "bell",        variant: 2, color: "gold",  rarity: "special" },
    { id: "tail-bell-turq",       class: "free", slot: "tail", family: "bell",        variant: 2, color: "turq",  rarity: "common" },
    { id: "tail-bell-rose",       class: "free", slot: "tail", family: "bell",        variant: 2, color: "rose",  rarity: "common" }
  ],

  /* ============================================================
     ДОСТИЖЕНИЯ (§7). 12 семей × 3 уровня = 36 наград.
     Пороги: бронза / серебро / золото.
     ============================================================ */
  ACH_ORDER: [
    "rescue", "cleanPaws", "hunter", "shield", "noHint", "firstSteps",
    "stargazer", "fashionista", "persistent", "explorer", "firstTry", "calmPaws"
  ],
  ACH_GOALS: {
    rescue:      [1, 5, 15],      // спасённых принцесс
    cleanPaws:   [10, 25, 50],    // ходов без зевков подряд
    hunter:      [10, 25, 50],    // взятий без размена
    shield:      [10, 25, 50],    // спасений своей фигуры
    noHint:      [10, 25, 50],    // ходов без подсказки подряд
    firstSteps:  [10, 50, 150],   // всего ходов
    stargazer:   [20, 60, 150],   // звёзд
    fashionista: [5, 20, 45],     // открыто украшений
    persistent:  [3, 10, 25],     // миссий
    explorer:    [3, 5, 8],       // уровень в КАЖДОЙ тропе
    firstTry:    [5, 20, 50],     // задач с первой попытки
    calmPaws:    [3, 10, 25]      // задач без ошибок подряд
  },
  ACH_TIERS: ["bronze", "silver", "gold"],
  ACH_TIER_NAMES: { bronze: "Бронза", silver: "Серебро", gold: "Золото" },
  ACH_TIER_KID: {
    bronze: "первый шаг",
    silver: "уже мастер",
    gold: "высший класс"
  },
  /* Палитра уровня: рамка бейджа, лента и подпись.
     Рисунок рамки и ленты различается по уровню в achievements.js. */
  ACH_TIER_COLORS: {
    bronze: { base: "#C98A4B", dark: "#8C5A2B", light: "#F2C79A" },
    silver: { base: "#C6D0E0", dark: "#8A97AF", light: "#EFF4FB" },
    gold:   { base: "#FFD166", dark: "#EFA93B", light: "#FFE9A8" }
  }
};
/* Заморозка от случайной правки в рантайме (рекурсивно). */
function deepFreeze(obj) {
  Object.freeze(obj);
  Object.keys(obj).forEach(function (k) {
    var v = obj[k];
    if (v && typeof v === "object" && !Object.isFrozen(v)) deepFreeze(v);
  });
  return obj;
}
U.config = deepFreeze(CFG);
})();
