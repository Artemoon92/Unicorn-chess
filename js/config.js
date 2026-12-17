/* ============================================================
   config.js — константы и справочные данные игры.
   Первый <script> в index.html. Создаёт глобальный объект U.
   Только данные: ничего не вычисляет, DOM не трогает,
   от других файлов не зависит. Изменяемые настройки игрока
   (звук, прогресс) живут в save.js, не здесь.

   Изменения 0.3.0:
   • VERSION 0.3.0.
   • CASTLING и EN_PASSANT убраны: полные правила теперь нативно
     в chess.js, эти флаги больше никем не читаются.
   • Бюджеты генератора (уровни движка, число партий, лимит ходов)
     живут в gen.js и здесь НЕ дублируются — иначе появились бы
     мёртвые ключи, которые никто не читает.
   • GEN_MAX_ATTEMPTS и GEN_BANK_FALLBACK помечены как неиспользуемые
     генератором 0.3.0; удаление — по согласованию.
   ============================================================ */
(function () {
"use strict";
window.U = window.U || {};
var CFG = {
  /* ---------- Версия и сохранение ---------- */
  VERSION: "0.3.0",
  SAVE_KEY: "unicorn-rescue-save",
  SAVE_SCHEMA: 1,                 // версия структуры localStorage
  /* ---------- Шахматы (§3) ----------
     0.3.0: правила полные и нативные в chess.js — рокировка,
     взятие на проходе, промо, шах/мат/пат. Scope ребёнка прежний:
     промо всегда в ферзя, мат/пат определяются и завершают задачу,
     но не являются целью; рокировку и ep ребёнок может исполнить
     когда легально, форсировать их не нужно. */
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
  // Свои стоят внизу и идут вверх, огры — вверху и идут вниз.
  // Ряды старта/промо chess.js выводит из PAWN_DIR, PAWN_HOME —
  // справочные данные для генератора и подсказок.
  PAWN_HOME: { u: 6, o: 1 },      // свои: 2-я горизонталь, огры: 7-я
  PAWN_DIR: { u: -1, o: 1 },      // направление движения пешки
  /* ---------- Ритуал хода и подсказка Котика (§4) ---------- */
  HEARTS_PER_TASK: 3,
  // Ход выполняется сразу по клику на клетку (0.2.1): подтверждения
  // хода нет. Подсказка Котика (бывшая лупа) в начале каждой задачи
  // заблокирована и открывается после первого зевка в задаче.
  // Принудительной проверки перед ходом больше нет: поле
  // FORCED_LUPA_LEVELS убрано по согласованию.
  HINT_AFTER_ERRORS: 2,           // текстовая подсказка после 2 ошибок
  LUPA_ALWAYS_FREE: true,         // подсказка не тратит сердечки никогда
  /* ---------- Тропа и миссия (§7) ---------- */
  TRAIL_LENGTH: 7,
  TRAIL_MIN: 0,                   // ниже нуля не уходим
  STEP_SOLVED: 1,
  STEP_BLUNDER: -1,
  MISSION_TASKS_MIN: 6,
  MISSION_TASKS_MAX: 8,
  /* ---------- Режимы (§5) ---------- */
  MODE_IDS: ["develop", "hunt", "shield"],
  LEVELS_PER_MODE: 8,
  // «Щит» открывается после 1 миссии в каждом из первых двух
  MODE_UNLOCK: { shield: { develop: 1, hunt: 1 } },
  /* ---------- Ручки сложности (§6), данные для gen/modes ----------
     pieces — фигур на доске помимо двух королей;
     traps  — число ловушек; guard — требовать защиту клетки;
     sneaky — хитрые линии (конь/пешка) вместо очевидных ладья/слон.
     Генератор 0.3.0 эти поля не использует: они остаются
     метаданными ramp в задаче (вестигиаль, судьба — отдельно). */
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
  /* ---------- Генератор (§6) ----------
     0.3.0: позиции рождаются из партий движка; бюджеты считаются
     в ходах и живут в gen.js. GEN_MAX_ATTEMPTS и GEN_BANK_FALLBACK
     генератором 0.3.0 не читаются (оставлены до согласования чистки).
     GEN_MAX_CANDIDATES читается ogreMove. */
  GEN_MAX_ATTEMPTS: 300,          // не используется с 0.3.0
  GEN_MAX_CANDIDATES: 40,         // симуляций ходов на позицию
  GEN_BANK_FALLBACK: true,        // не используется с 0.3.0: банк всегда запас
  /* ---------- Огр — педагогический движок (§6) ---------- */
  OGRE_DELAY_MIN_MS: 500,         // пауза «огр думает»: читаемость
  OGRE_DELAY_MAX_MS: 1000,
  OGRE_THREAT_CHANCE: 0.25,       // режим 1: изредка будущая угроза
  /* ---------- Производительность и эффекты (§13) ----------
     Потолки подняты по согласованию: упор на качество графики
     и анимаций, запуск через GitHub Pages. */
  DPR_CAP: 2,                     // pixel ratio для canvas-частиц
  PARTICLES_MAX: 300,             // жёсткий потолок частиц
  CONFETTI_COUNT: 120,            // частиц в праздничном залпе
  FX_MIN_FRAME_MS: 16,            // частицы каждый кадр
  ALLOW_SVG_FILTERS: false,       // без размытий/теней-фильтров
  /* ---------- Длительности анимаций (мс, для JS-эффектов) ---------- */
  MOVE_MS: 180,
  CAPTURE_MS: 220,
  GHOST_PULSE_MS: 1200,           // мёртв с 0.2.1: призрак удалён из игры
  HEART_BREAK_MS: 500,
  CHEST_OPEN_MS: 900,
  /* ---------- Звук (§14) ---------- */
  SOUND_DEFAULT_ON: true,         // старт после первого жеста
  MASTER_VOLUME: 0.6,
  /* ---------- Гардероб (§7): слои с якорями ---------- */
  ANCHORS: ["head", "back", "horn", "tail"],
  DECO: [
    { id: "crown",      anchor: "head", special: true  },
    { id: "bow",        anchor: "tail", special: false },
    { id: "cloak",      anchor: "back", special: false },
    { id: "wings",      anchor: "back", special: true  },
    { id: "glasses",    anchor: "head", special: false },
    { id: "hat",        anchor: "head", special: false },
    { id: "hornColor",  anchor: "horn", special: false },
    { id: "mane",       anchor: "head", special: false },
    { id: "tailRibbon", anchor: "tail", special: false },
    { id: "glow",       anchor: "back", special: true  }
  ],
  /* ---------- Достижения (§7): пороги прогресса ---------- */
  ACH_GOALS: {
    firstRescue: 1,               // Первое спасение
    cleanPaws: 10,                // 10 ходов без зевков подряд
    hunter: 10,                   // 10 даровых взятий
    shield: 10,                   // 10 спасений фигуры
    savior: 5,                    // 5 спасённых принцесс
    noLupa: 10                    // 10 безопасных ходов без подсказки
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