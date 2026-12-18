/* ============================================================
   config.js — константы и справочные данные игры.
   Первый <script> в index.html. Создаёт глобальный объект U.
   Только данные: ничего не вычисляет, DOM не трогает,
   от других файлов не зависит. Изменяемые настройки игрока
   (звук, прогресс) живут в save.js, не здесь.

   Блок F (шахматы + прогресс), итоговая схема:
   • Схема сейва 3: тренажёр не в релизе, слом сейвов разрешён.
   • Звёзды ТРЁХ цветов (развитие=красная, охота=синяя,
     щит=зелёная), только копятся, никогда не тратятся.
     Эксперт даёт звезду спрятанного типа.
   • Замки (5) открываются при наборе нужного количества
     КАЖДОГО цвета, без списания; предметов не дают.
   • Тропа = «до сундука»: 5 задач любого цвета → сундук.
   • Сундук: жребий 75/20/5 (обычное/редкое/особое) + добор
     из остатка; всегда один новый предмет, без дублей.
   • Уровни троп: +1 за каждые 7 решённых задач, максимум 8.
   • Награды: только бейджи, без звёздных бонусов.
   • Щит открыт сразу; эксперт — с первого замка.
   • Сердечки убраны; константы ниже мёртвые до блока E.
   • Перебор: глубина 3 + досчёт взятий, порог 0.5 пешки.
   • Вариативность огра 25%/15%; журнал расстановок 500.
   • Многоходовые: охота 2-й шаг с 4 ур., 3-й с 6;
     развитие/щит 2-й шаг с 5 ур.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = {
  /* ---------- Версия и сохранение ---------- */
  VERSION: "0.4.0",
  SAVE_KEY: "unicorn-rescue-save",
  SAVE_SCHEMA: 3,                 // версия структуры localStorage (блок F: тестовый слом)
  /* ---------- Шахматы (§3) ---------- */
  BOARD_SIZE: 8,
  SIDE_U: "u",                    // белые
  SIDE_O: "o",                    // чёрные
  PIECES: ["K", "Q", "R", "B", "N", "P"],
  PIECE_NAMES: {
    K: "king", Q: "queen", R: "rook",
    B: "bishop", N: "knight", P: "pawn"
  },
  PIECE_VALUE: { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 },
  PROMOTE_TO: "Q",
  PAWN_HOME: { u: 6, o: 1 },
  PAWN_DIR: { u: -1, o: 1 },
  /* ---------- Подсказка (§4) ----------
     Сердечки убраны (блок F): ресурса нет, попытки бесконечные.
     Константы сердечек ниже — мёртвые, удаление в блоке E. */
  HEARTS_PER_TASK: 3,             // мёртв с блока F: удаление в E
  HINT_AFTER_ERRORS: 2,
  HINT_ALWAYS_FREE: true,
  /* ---------- Перебор и приём ходов (блок F) ---------- */
  SEARCH_DEPTH: 3,                // полуходов вперёд + досчёт взятий
  SEARCH_MARGIN: 0.5,             // порог близости оценки, в пешках
  /* ---------- Звёзды трёх цветов (блок F) ---------- */
  STAR_COLOR: { develop: "red", hunt: "blue", shield: "green" },
  STAR_HEX: { red: "#FF5A5F", blue: "#4C8DFF", green: "#3DC96F" },
  STAR_COLOR_NAMES: { red: "красные", blue: "синие", green: "зелёные" },
  /* ---------- Тропа до сундука (блок F) ---------- */
  TRAIL_LENGTH: 5,                // задач любого цвета до сундука
  TRAIL_MIN: 0,
  STEP_SOLVED: 1,
  STEP_BLUNDER: 0,                // зевок не отнимает шаг
  MISSION_TASKS_MIN: 6,           // мёртв с блока F: миссия-до-башни ушла
  MISSION_TASKS_MAX: 8,           // мёртв с блока F
  /* ---------- Сундук и предметы (блок F) ---------- */
  CHEST_RARITY_CHANCE: { common: 0.75, rare: 0.20, special: 0.05 },
  DECO_MILESTONES: [5, 15, 30],   // мёртв с блока F: юбилеи ушли
  /* ---------- Карта замков (блок F) ----------
     Строгий маршрут; замок открывается при наборе нужного
     количества КАЖДОГО цвета, без списания. Предметов не даёт. */
  CASTLE_REGIONS: [
    { id: "summer",   name: "Летний луг",    ground: "#8FE3D4", accent: "#63CDBB", sky: "#CDBBF7" },
    { id: "sea",      name: "Морская бухта", ground: "#B8F2EC", accent: "#4ECDC4", sky: "#C6EFE9" },
    { id: "mountain", name: "Горный пик",    ground: "#D9D2EC", accent: "#A78BFA", sky: "#E9DDFB" },
    { id: "winter",   name: "Зимняя долина", ground: "#EFF4FB", accent: "#C6D0E0", sky: "#DCE9F7" },
    { id: "lava",     name: "Лавовый край",  ground: "#5A4470", accent: "#F06292", sky: "#3A2E55" }
  ],
  CASTLES: [
    { id: "castle-summer",   region: "summer",   name: "Замок Летнего луга",   need: { red: 4,  blue: 4,  green: 4 } },
    { id: "castle-sea",      region: "sea",      name: "Замок Морской бухты",  need: { red: 8,  blue: 8,  green: 8 } },
    { id: "castle-mountain", region: "mountain", name: "Замок Горного пика",   need: { red: 14, blue: 14, green: 14 } },
    { id: "castle-winter",   region: "winter",   name: "Замок Зимней долины",  need: { red: 22, blue: 22, green: 22 } },
    { id: "castle-lava",     region: "lava",     name: "Замок Лавового края",  need: { red: 30, blue: 30, green: 30 } }
  ],
  /* ---------- Режимы (блок F) ---------- */
  MODE_IDS: ["develop", "hunt", "shield", "expert"],
  LEVELS_PER_MODE: 8,
  LEVEL_TASKS: 7,                 // решённых задач тропы на уровень
  MODE_UNLOCK: {
    shield: null,                 // открыт сразу
    expert: { castle: 1 }         // с первого спасённого замка
  },
  /* ---------- Многоходовые задачи (блок F) ---------- */
  HUNT_STEP2_LEVEL: 4,
  HUNT_STEP3_LEVEL: 6,
  DEVELOP_STEP2_LEVEL: 5,
  SHIELD_STEP2_LEVEL: 5,
  /* ---------- Ручки сложности (вестигиаль, судьба — E) ---------- */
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
  /* ---------- Генератор ---------- */
  GEN_MAX_ATTEMPTS: 300,          // не используется с 0.3.0
  GEN_MAX_CANDIDATES: 40,
  GEN_BANK_FALLBACK: true,        // не используется с 0.3.0
  /* ---------- Огр (блок F) ---------- */
  OGRE_DELAY_MIN_MS: 500,
  OGRE_DELAY_MAX_MS: 1000,
  OGRE_THREAT_CHANCE: 0.25,
  OGRE_VAR_RANDOM: 0.25,          // доля случайных ходов в розыгрыше
  OGRE_VAR_WEAK: 0.15,            // доля откровенно слабых ходов
  /* ---------- Журнал расстановок (блок F) ---------- */
  FENLOG_KEY: "unicorn-rescue-fenlog",
  FENLOG_LIMIT: 500,
  /* ---------- Производительность и эффекты ---------- */
  DPR_CAP: 2,
  PARTICLES_MAX: 300,
  CONFETTI_COUNT: 120,
  FX_MIN_FRAME_MS: 16,
  ALLOW_SVG_FILTERS: false,
  /* ---------- Длительности анимаций (мс) ---------- */
  MOVE_MS: 180,
  CAPTURE_MS: 220,
  GHOST_PULSE_MS: 1200,           // мёртв с 0.2.1: удаление в E
  HEART_BREAK_MS: 500,            // мёртв с блока F: удаление в E
  CHEST_OPEN_MS: 900,
  /* ---------- Звук ---------- */
  SOUND_DEFAULT_ON: true,
  MASTER_VOLUME: 0.6,

  /* ============================================================
     ГАРДЕРОБ. Гибрид: якорные слоты и свободные слоты.
     ============================================================ */
  ANCHORS: ["head", "eyes", "cloak", "wings", "horn", "top"],
  FREE_SLOTS: { necklace: 2, bracelet: 3, earring: 2, tail: 3 },
  DECO_LAYERS: [
    "wings", "body", "top", "cloak", "horn",
    "head", "eyes", "earring", "necklace", "bracelet", "tail"
  ],
  DECO_RARITY: ["common", "rare", "special"],
  DECO_RARITY_NAMES: { common: "обычное", rare: "редкое", special: "особое" },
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

  /* ---------- Каталог: 87 предметов (63/18/6) ---------- */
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
    /* Топики: 4 обычных + 2 редких = 6 */
    { id: "top-plain-rose",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "rose",  rarity: "common" },
    { id: "top-plain-turq",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "turq",  rarity: "common" },
    { id: "top-plain-lav",        class: "anchor", slot: "top", family: "plain",      variant: 0, color: "lav",   rarity: "common" },
    { id: "top-plain-gold",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "gold",  rarity: "common" },
    { id: "top-rainbow-pearl",    class: "anchor", slot: "top", family: "rainbow",    variant: 1, color: "pearl", rarity: "rare" },
    { id: "top-pattern-rose",     class: "anchor", slot: "top", family: "pattern",    variant: 2, color: "rose",  rarity: "rare" },
    /* Бусы: 3 формы × 3 цвета = 9 */
    { id: "necklace-beads-gold",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "gold",  rarity: "common" },
    { id: "necklace-beads-turq",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "turq",  rarity: "common" },
    { id: "necklace-beads-rose",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "rose",  rarity: "common" },
    { id: "necklace-pendant-gold",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "gold",  rarity: "special" },
    { id: "necklace-pendant-turq",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "turq",  rarity: "common" },
    { id: "necklace-pendant-rose",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "rose",  rarity: "common" },
    { id: "necklace-chain-gold",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "gold",  rarity: "rare" },
    { id: "necklace-chain-turq",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "turq",  rarity: "common" },
    { id: "necklace-chain-rose",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "rose",  rarity: "common" },
    /* Браслеты: 3 формы × 3 цвета = 9 */
    { id: "bracelet-band-gold",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "gold",  rarity: "common" },
    { id: "bracelet-band-turq",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "turq",  rarity: "common" },
    { id: "bracelet-band-rose",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "rose",  rarity: "common" },
    { id: "bracelet-beads-gold",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "gold",  rarity: "rare" },
    { id: "bracelet-beads-turq",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "turq",  rarity: "common" },
    { id: "bracelet-beads-rose",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "rose",  rarity: "common" },
    { id: "bracelet-bell-gold",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "gold",  rarity: "rare" },
    { id: "bracelet-bell-turq",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "turq",  rarity: "common" },
    { id: "bracelet-bell-rose",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "rose",  rarity: "common" },
    /* Серьги: 3 формы × 3 цвета = 9 */
    { id: "earring-drop-gold",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "gold",  rarity: "common" },
    { id: "earring-drop-turq",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "turq",  rarity: "common" },
    { id: "earring-drop-rose",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "rose",  rarity: "common" },
    { id: "earring-star-gold",    class: "free", slot: "earring", family: "star",     variant: 1, color: "gold",  rarity: "rare" },
    { id: "earring-star-turq",    class: "free", slot: "earring", family: "star",     variant: 1, color: "turq",  rarity: "common" },
    { id: "earring-star-rose",    class: "free", slot: "earring", family: "star",     variant: 1, color: "rose",  rarity: "common" },
    { id: "earring-ring-gold",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "gold",  rarity: "rare" },
    { id: "earring-ring-turq",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "turq",  rarity: "common" },
    { id: "earring-ring-rose",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "rose",  rarity: "common" },
    /* Хвост: 3 формы × 3 цвета = 9 */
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
     ДОСТИЖЕНИЯ. 12 наград × 3 ступени = 36 бейджей.
     Блок F: только бейджи, без звёздных бонусов.
     rescue = замки (максимум 5) → пороги 1/3/5.
     persistent = сундуки. stargazer = сумма трёх цветов.
     explorer = меньший уровень среди базовых троп.
     ============================================================ */
  ACH_ORDER: [
    "rescue", "cleanPaws", "hunter", "shield", "noHint", "firstSteps",
    "stargazer", "fashionista", "persistent", "explorer", "firstTry", "calmPaws"
  ],
  ACH_GOALS: {
    rescue:      [1, 3, 5],       // спасённых замков
    cleanPaws:   [10, 25, 50],    // ходов без зевков подряд
    hunter:      [10, 25, 50],    // взятий без размена
    shield:      [10, 25, 50],    // спасений своей фигуры
    noHint:      [10, 25, 50],    // ходов без подсказки подряд
    firstSteps:  [10, 50, 150],   // всего ходов
    stargazer:   [20, 60, 150],   // сумма звёзд трёх цветов
    fashionista: [5, 20, 45],     // открыто украшений
    persistent:  [3, 10, 25],     // открыто сундуков
    explorer:    [3, 5, 8],       // уровень в каждой базовой тропе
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
