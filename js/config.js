/* ============================================================
   config.js — константы и справочные данные игры.
   Первый <script> в index.html. Создаёт глобальный объект U.
   Только данные: ничего не вычисляет, DOM не трогает,
   от других файлов не зависит. Изменяемые настройки игрока
   (звук, прогресс) живут в save.js, не здесь.

   0.8.0 (раунд 0.8, блок H — рейтинг и звания): VERSION = 0.8.0,
   SAVE_SCHEMA = 4 (сейвы ломаем сознательно: чужая схема →
   дефолты, переносится только звук). Добавлен блок рейтинга:
   лесенка рейтинга задач по уровням, награды и штрафы по уровням,
   коэффициенты второй попытки и эксперта, задержка подбора
   уровня, 11 званий с порогами. Свой рейтинг у каждой базовой
   тропы (старт и пол 100); эксперт своего рейтинга не имеет —
   очки и штраф идут в выпавшую тропу, общий — среднее трёх.
   Награда только за решение с 1-й/2-й попытки без подсказки;
   после подсказки и после второй ошибки награды нет. Штраф один
   раз за задачу — в момент второй ошибки, если подсказка не
   взята. Уровень задачи подбирается по рейтингу тропы вместо
   роста «+1 за 7 решённых». Рейтинг ничего не запирает. Каталог
   предметов, замки, достижения и все игровые константы не
   менялись; глубины, бюджеты и пороги приёма прежние.

   0.7.0 (раунд 0.7, качество кота и гардероб): VERSION = 0.7.0.
   Объявлен новый раунд — только внешний вид кота, неподвижный
   кот в гардеробе и правило рога под уборами (шляпа/колпак/
   панама прячут целиком, корона частично). Каталог предметов,
   замки, достижения и все игровые константы не менялись;
   глубины, бюджеты и пороги приёма прежние. Метки ?v
   поднимаются по файлам в index.html в конце блока.

   0.6.0 (раунд 0.6, ускорение расчёта): VERSION = 0.6.0. Объявлен
   новый раунд — только оптимизация счёта задач и оценки позиций
   (блоки A/B/C). PWA и NNUE не делаем. Каталог предметов,
   замки, достижения и все игровые константы не менялись;
   глубины, бюджеты и пороги приёма прежние. Метки ?v сбрасываются
   на базу 0.6.0 в index.html в конце блока.

   0.5.0 (чистка E, раунд 0.5): VERSION = 0.5.0. Убраны мёртвые
   константы: HEARTS_PER_TASK, HEART_BREAK_MS, GHOST_PULSE_MS,
   MISSION_TASKS_MIN/MAX, DECO_MILESTONES, DIFF_RAMP,
   GEN_MAX_ATTEMPTS/GEN_MAX_CANDIDATES/GEN_BANK_FALLBACK.
   Каталог предметов, замки, достижения — без изменений.

   Блок F (шахматы + прогресс), правка 0.4.8:
   • Семь замков: Лесной, Морской, Горный, Снежный, Лавовый,
     Цветочный, Конфетный. Сумма порогов на цвет прежняя (78),
     пороги перераспределены на семь замков: 2/5/8/11/14/18/20.
   • Достижение «Спаситель» под семь замков: 1/4/7.
   Остальное — как в 0.4.7: звёзды трёх цветов копятся, замки по
   порогам всех трёх цветов без списания, тропа до сундука (5),
   сундук 75/20/5, уровни +1/7, награды только бейджи, щит сразу,
   эксперт с первого замка, сердечки убраны, перебор/журнал/шаги.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = {
  /* ---------- Версия и сохранение ---------- */
  VERSION: "0.8.0",
  SAVE_KEY: "unicorn-rescue-save",
  SAVE_SCHEMA: 4,
  /* ---------- Шахматы ---------- */
  BOARD_SIZE: 8,
  SIDE_U: "u",
  SIDE_O: "o",
  PIECES: ["K", "Q", "R", "B", "N", "P"],
  PIECE_NAMES: {
    K: "king", Q: "queen", R: "rook",
    B: "bishop", N: "knight", P: "pawn"
  },
  PIECE_VALUE: { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 },
  PROMOTE_TO: "Q",
  PAWN_HOME: { u: 6, o: 1 },
  PAWN_DIR: { u: -1, o: 1 },
  /* ---------- Подсказка ---------- */
  HINT_AFTER_ERRORS: 2,
  HINT_ALWAYS_FREE: true,
  /* ---------- Перебор и приём ходов ---------- */
  SEARCH_DEPTH: 3,
  SEARCH_MARGIN: 0.5,
  /* ---------- Звёзды трёх цветов ---------- */
  STAR_COLOR: { develop: "red", hunt: "blue", shield: "green" },
  STAR_HEX: { red: "#FF5A5F", blue: "#4C8DFF", green: "#3DC96F" },
  STAR_COLOR_NAMES: { red: "красные", blue: "синие", green: "зелёные" },
  /* ---------- Тропа до сундука ---------- */
  TRAIL_LENGTH: 5,
  TRAIL_MIN: 0,
  STEP_SOLVED: 1,
  STEP_BLUNDER: 0,
  /* ---------- Сундук и предметы ---------- */
  CHEST_RARITY_CHANCE: { common: 0.75, rare: 0.20, special: 0.05 },
  /* ---------- Карта замков (0.4.8: семь замков) ----------
     Строгий маршрут; замок открывается при наборе нужного
     количества КАЖДОГО цвета, без списания. Предметов не даёт.
     Сумма порогов на цвет = 78 (как у пяти замков), не увеличена. */
  CASTLE_REGIONS: [
    { id: "forest",   name: "Лесной",     ground: "#8FE3A8", accent: "#4CAF6D", sky: "#DFF3E0" },
    { id: "sea",      name: "Морской",    ground: "#B8F2EC", accent: "#4ECDC4", sky: "#C6EFE9" },
    { id: "mountain", name: "Горный",     ground: "#D9D2EC", accent: "#A78BFA", sky: "#E9DDFB" },
    { id: "snow",     name: "Снежный",    ground: "#EFF4FB", accent: "#C6D0E0", sky: "#DCE9F7" },
    { id: "lava",     name: "Лавовый",    ground: "#5A4470", accent: "#F06292", sky: "#3A2E55" },
    { id: "flower",   name: "Цветочный",  ground: "#FFD3E0", accent: "#F06292", sky: "#FFE9F2" },
    { id: "candy",    name: "Конфетный",  ground: "#FFE9A8", accent: "#EFA93B", sky: "#FFF6E9" }
  ],
  CASTLES: [
    { id: "castle-forest",   region: "forest",   name: "Лесной замок",    need: { red: 2,  blue: 2,  green: 2 } },
    { id: "castle-sea",      region: "sea",      name: "Морской замок",   need: { red: 5,  blue: 5,  green: 5 } },
    { id: "castle-mountain", region: "mountain", name: "Горный замок",    need: { red: 8,  blue: 8,  green: 8 } },
    { id: "castle-snow",     region: "snow",     name: "Снежный замок",   need: { red: 11, blue: 11, green: 11 } },
    { id: "castle-lava",     region: "lava",     name: "Лавовый замок",   need: { red: 14, blue: 14, green: 14 } },
    { id: "castle-flower",   region: "flower",   name: "Цветочный замок", need: { red: 18, blue: 18, green: 18 } },
    { id: "castle-candy",    region: "candy",    name: "Конфетный замок", need: { red: 20, blue: 20, green: 20 } }
  ],
  /* ---------- Режимы ---------- */
  MODE_IDS: ["develop", "hunt", "shield", "expert"],
  LEVELS_PER_MODE: 8,
  LEVEL_TASKS: 7,
  MODE_UNLOCK: {
    shield: null,
    expert: { castle: 1 }
  },
  /* ---------- Многоходовые задачи ---------- */
  HUNT_STEP2_LEVEL: 4,
  HUNT_STEP3_LEVEL: 6,
  DEVELOP_STEP2_LEVEL: 5,
  SHIELD_STEP2_LEVEL: 5,
  /* ---------- Рейтинг мастерства (блок H, раунд 0.8) ----------
     Свой рейтинг у каждой базовой тропы из RATING_MODES; эксперт
     своего рейтинга не имеет — очки и штраф идут в выпавшую
     тропу. Общий рейтинг — среднее трёх; звание строго от
     текущего общего, может понизиться. Индекс массивов ниже =
     уровень − 1. Лесенка задач: шаг 250. Награда с первой
     попытки: 8 + 2×уровень; штраф: 13 − уровень (чем труднее
     задача, тем меньше штраф). Со второй попытки без подсказки
     ×0.75 с округлением до целого; эксперт ×1.5 / ×1.0, штраф
     эксперта — по той же таблице без множителя. Награды нет
     после подсказки и после второй ошибки; штраф один раз за
     задачу — в момент второй ошибки, если подсказка не взята.
     Подбор уровня: ближайшая ступень лесенки к рейтингу тропы,
     задержка 25 очков, чтобы уровень не дёргался у границы.
     Ниже пола рейтинг не падает. Звёзды/сундуки/замки/достижения
     живут отдельно, рейтинг ничего не запирает. */
  RATING_MODES: ["develop", "hunt", "shield"],
  RATING_START: 100,
  RATING_FLOOR: 100,
  RATING_TASK_LADDER: [100, 350, 600, 850, 1100, 1350, 1600, 1850],
  RATING_LEVEL_HYSTERESIS: 25,
  RATING_REWARD: [10, 12, 14, 16, 18, 20, 22, 24],
  RATING_PENALTY: [12, 11, 10, 9, 8, 7, 6, 5],
  RATING_TRY2: 0.75,
  RATING_EXPERT_TRY1: 1.5,
  RATING_EXPERT_TRY2: 1.0,
  RATING_PENALTY_ERRORS: 2,
  RATING_REWARD_MAX_ERRORS: 1,
  /* Звания: порог at — по общему рейтингу. icon/num — данные
     значка для ребёнка (пешка/конь с цифрой, звезда, корона,
     корона со звездой, единорог); рисует screens.js. name —
     полное для титула и «Родителям», short — короткое слово. */
  RATING_TITLES: [
    { id: "y4",     at: 100,  name: "4-й юношеский разряд", short: "Юный 4",     icon: "pawn",      num: 4 },
    { id: "y3",     at: 200,  name: "3-й юношеский разряд", short: "Юный 3",     icon: "pawn",      num: 3 },
    { id: "y2",     at: 300,  name: "2-й юношеский разряд", short: "Юный 2",     icon: "pawn",      num: 2 },
    { id: "y1",     at: 400,  name: "1-й юношеский разряд", short: "Юный 1",     icon: "pawn",      num: 1 },
    { id: "a3",     at: 550,  name: "3-й взрослый разряд",  short: "Взрослый 3", icon: "knight",    num: 3 },
    { id: "a2",     at: 700,  name: "2-й взрослый разряд",  short: "Взрослый 2", icon: "knight",    num: 2 },
    { id: "a1",     at: 850,  name: "1-й взрослый разряд",  short: "Взрослый 1", icon: "knight",    num: 1 },
    { id: "cms",    at: 1050, name: "Кандидат в мастера",   short: "КМС",        icon: "star",      num: 0 },
    { id: "master", at: 1250, name: "Мастер",               short: "Мастер",     icon: "crown",     num: 0 },
    { id: "im",     at: 1500, name: "Международный мастер", short: "ММ",         icon: "crownstar", num: 0 },
    { id: "gm",     at: 1750, name: "Гроссмейстер",         short: "ГМ",         icon: "unicorn",   num: 0 }
  ],
  /* ---------- Огр ---------- */
  OGRE_DELAY_MIN_MS: 500,
  OGRE_DELAY_MAX_MS: 1000,
  OGRE_THREAT_CHANCE: 0.25,
  OGRE_VAR_RANDOM: 0.25,
  OGRE_VAR_WEAK: 0.15,
  /* ---------- Журнал расстановок ---------- */
  FENLOG_KEY: "unicorn-rescue-fenlog",
  FENLOG_LIMIT: 500,
  /* ---------- Производительность и эффекты ---------- */
  DPR_CAP: 2,
  PARTICLES_MAX: 300,
  CONFETTI_COUNT: 120,
  FX_MIN_FRAME_MS: 16,
  ALLOW_SVG_FILTERS: false,
  /* ---------- Длительности анимаций ---------- */
  MOVE_MS: 180,
  CAPTURE_MS: 220,
  CHEST_OPEN_MS: 900,
  /* ---------- Звук ---------- */
  SOUND_DEFAULT_ON: true,
  MASTER_VOLUME: 0.6,

  /* ============================================================
     ГАРДЕРОБ.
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
    { id: "cloak-short-lav",      class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "lav",   rarity: "common" },
    { id: "cloak-short-turq",     class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "turq",  rarity: "common" },
    { id: "cloak-short-rose",     class: "anchor", slot: "cloak", family: "short",    variant: 0, color: "rose",  rarity: "common" },
    { id: "cloak-long-lav",       class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "lav",   rarity: "common" },
    { id: "cloak-long-turq",      class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "turq",  rarity: "common" },
    { id: "cloak-long-rose",      class: "anchor", slot: "cloak", family: "long",     variant: 1, color: "rose",  rarity: "rare" },
    { id: "cloak-hood-lav",       class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "lav",   rarity: "rare" },
    { id: "cloak-hood-turq",      class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "turq",  rarity: "common" },
    { id: "cloak-hood-rose",      class: "anchor", slot: "cloak", family: "hood",     variant: 2, color: "rose",  rarity: "special" },
    { id: "wings-feather-pearl",  class: "anchor", slot: "wings", family: "feather",   variant: 0, color: "pearl", rarity: "common" },
    { id: "wings-feather-gold",   class: "anchor", slot: "wings", family: "feather",   variant: 0, color: "gold",  rarity: "rare" },
    { id: "wings-butterfly-pearl",class: "anchor", slot: "wings", family: "butterfly", variant: 1, color: "pearl", rarity: "common" },
    { id: "wings-butterfly-gold", class: "anchor", slot: "wings", family: "butterfly", variant: 1, color: "gold",  rarity: "rare" },
    { id: "wings-fairy-pearl",    class: "anchor", slot: "wings", family: "fairy",     variant: 2, color: "pearl", rarity: "rare" },
    { id: "wings-fairy-gold",     class: "anchor", slot: "wings", family: "fairy",     variant: 2, color: "gold",  rarity: "special" },
    { id: "horn-spiral-gold",     class: "anchor", slot: "horn", family: "spiral",    variant: 0, color: "gold",  rarity: "common" },
    { id: "horn-spiral-turq",     class: "anchor", slot: "horn", family: "spiral",    variant: 0, color: "turq",  rarity: "common" },
    { id: "horn-stripe-gold",     class: "anchor", slot: "horn", family: "stripe",    variant: 1, color: "gold",  rarity: "common" },
    { id: "horn-stripe-turq",     class: "anchor", slot: "horn", family: "stripe",    variant: 1, color: "gold",  rarity: "common" },
    { id: "horn-gem-gold",        class: "anchor", slot: "horn", family: "gem",       variant: 2, color: "gold",  rarity: "special" },
    { id: "horn-gem-turq",        class: "anchor", slot: "horn", family: "gem",       variant: 2, color: "turq",  rarity: "rare" },
    { id: "top-plain-rose",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "rose",  rarity: "common" },
    { id: "top-plain-turq",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "turq",  rarity: "common" },
    { id: "top-plain-lav",        class: "anchor", slot: "top", family: "plain",      variant: 0, color: "lav",   rarity: "common" },
    { id: "top-plain-gold",       class: "anchor", slot: "top", family: "plain",      variant: 0, color: "gold",  rarity: "common" },
    { id: "top-rainbow-pearl",    class: "anchor", slot: "top", family: "rainbow",    variant: 1, color: "pearl", rarity: "rare" },
    { id: "top-pattern-rose",     class: "anchor", slot: "top", family: "pattern",    variant: 2, color: "rose",  rarity: "rare" },
    { id: "necklace-beads-gold",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "gold",  rarity: "common" },
    { id: "necklace-beads-turq",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "turq",  rarity: "common" },
    { id: "necklace-beads-rose",  class: "free", slot: "necklace", family: "beads",   variant: 0, color: "rose",  rarity: "common" },
    { id: "necklace-pendant-gold",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "gold",  rarity: "special" },
    { id: "necklace-pendant-turq",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "turq",  rarity: "common" },
    { id: "necklace-pendant-rose",class: "free", slot: "necklace", family: "pendant", variant: 1, color: "rose",  rarity: "common" },
    { id: "necklace-chain-gold",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "gold",  rarity: "rare" },
    { id: "necklace-chain-turq",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "turq",  rarity: "common" },
    { id: "necklace-chain-rose",  class: "free", slot: "necklace", family: "chain",   variant: 2, color: "rose",  rarity: "common" },
    { id: "bracelet-band-gold",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "gold",  rarity: "common" },
    { id: "bracelet-band-turq",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "turq",  rarity: "common" },
    { id: "bracelet-band-rose",   class: "free", slot: "bracelet", family: "band",    variant: 0, color: "rose",  rarity: "common" },
    { id: "bracelet-beads-gold",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "gold",  rarity: "rare" },
    { id: "bracelet-beads-turq",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "turq",  rarity: "common" },
    { id: "bracelet-beads-rose",  class: "free", slot: "bracelet", family: "beads",   variant: 1, color: "rose",  rarity: "common" },
    { id: "bracelet-bell-gold",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "gold",  rarity: "rare" },
    { id: "bracelet-bell-turq",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "turq",  rarity: "common" },
    { id: "bracelet-bell-rose",   class: "free", slot: "bracelet", family: "bell",    variant: 2, color: "rose",  rarity: "common" },
    { id: "earring-drop-gold",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "gold",  rarity: "common" },
    { id: "earring-drop-turq",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "turq",  rarity: "common" },
    { id: "earring-drop-rose",    class: "free", slot: "earring", family: "drop",     variant: 0, color: "rose",  rarity: "common" },
    { id: "earring-star-gold",    class: "free", slot: "earring", family: "star",     variant: 1, color: "gold",  rarity: "rare" },
    { id: "earring-star-turq",    class: "free", slot: "earring", family: "star",     variant: 1, color: "turq",  rarity: "common" },
    { id: "earring-star-rose",    class: "free", slot: "earring", family: "star",     variant: 1, color: "rose",  rarity: "common" },
    { id: "earring-ring-gold",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "gold",  rarity: "rare" },
    { id: "earring-ring-turq",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "turq",  rarity: "common" },
    { id: "earring-ring-rose",    class: "free", slot: "earring", family: "ring",     variant: 2, color: "rose",  rarity: "common" },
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
     rescue под семь замков: 1/4/7.
     ============================================================ */
  ACH_ORDER: [
    "rescue", "cleanPaws", "hunter", "shield", "noHint", "firstSteps",
    "stargazer", "fashionista", "persistent", "explorer", "firstTry", "calmPaws"
  ],
  ACH_GOALS: {
    rescue:      [1, 4, 7],
    cleanPaws:   [10, 25, 50],
    hunter:      [10, 25, 50],
    shield:      [10, 25, 50],
    noHint:      [10, 25, 50],
    firstSteps:  [10, 50, 150],
    stargazer:   [20, 60, 150],
    fashionista: [5, 20, 45],
    persistent:  [3, 10, 25],
    explorer:    [3, 5, 8],
    firstTry:    [5, 20, 50],
    calmPaws:    [3, 10, 25]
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
