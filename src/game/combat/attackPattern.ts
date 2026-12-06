/**
 * Паттерн атаки: битовая маска в пространстве направления взгляда.
 * Маска рисуется для facing=front (низ строки = вперёд по взгляду);
 * для других направлений offsets поворачиваются на 90/180/270°.
 * Любая сложная схема (крест, дуга, диагональ) — просто маска, без кода.
 */

export interface Facing {
  dcol: number;
  drow: number;
}

/** Направление взгляда по позе спрайта. */
export const FACING_BY_POSE: Readonly<Record<string, Facing>> = {
  front: { dcol: 0, drow: -1 },
  back: { dcol: 0, drow: 1 },
  left: { dcol: -1, drow: 0 },
  right: { dcol: 1, drow: 0 },
};

export interface AttackPattern {
  /** Нечётный размер сетки паттерна. */
  size: number;
  /**
   * Строки маски в ориентации facing=front:
   * `0` / `.` — пусто,
   * `1`..`9` — клетка удара; цифра — надбавка силы: урон клетки =
   *   damage × (1 + цифра × DIGIT_DAMAGE_STEP), т.е. ×1.1..×1.9 — база
   *   остаётся основной, цифра лишь модулирует,
   * `#` — legacy-клетка удара (цифра 1),
   * `@` — точка взгляда персонажа (начало координат паттерна);
   * если `@` нет, начало — центр сетки (size - 1) / 2.
   */
  rows: readonly string[];
  /** Базовый урон паттерна (основа урона любой клетки). */
  damage: number;
}

/** Шаг надбавки за цифру силы клетки: 9 → +90% к базовому урону. */
export const DIGIT_DAMAGE_STEP = 0.1;

/** Символ клетки → цифра силы (0..9) или null, если клетка пуста. */
export function cellDigit(ch: string | undefined): number | null {
  if (ch === undefined || ch === "0" || ch === ".") return null;
  if (ch === "#") return 1; // legacy
  const d = Number(ch);
  return Number.isInteger(d) && d >= 0 && d <= 9 ? d : null;
}

/** Урон клетки паттерна при цифре силы digit. */
export function cellDamage(pattern: AttackPattern, digit: number): number {
  return pattern.damage * (1 + digit * DIGIT_DAMAGE_STEP);
}

/**
 * Поворот offset'а маски под направление взгляда.
 * Маска: dy+ = вперёд по взгляду, dx+ = вправо персонажа; мировые оси:
 * row+ = вверх экрана, col+ = вправо экрана.
 */
export function rotateOffset(
  dx: number,
  dy: number,
  facing: Facing,
): { x: number; y: number } {
  // -0 нормализуем в 0: иначе сравнения результатов путаются
  const n = (v: number): number => (v === 0 ? 0 : v);
  if (facing.dcol === 1 && facing.drow === 0) return { x: n(dy), y: n(-dx) }; // right
  if (facing.dcol === -1 && facing.drow === 0) return { x: n(-dy), y: n(dx) }; // left
  if (facing.drow === 1) return { x: n(dx), y: n(dy) }; // up (back)
  return { x: n(-dx), y: n(-dy) }; // down (front)
}

/** Клетка удара в мире: позиция + урон с учётом цифры силы. */
export interface AttackCell {
  col: number;
  row: number;
  damage: number;
}

/** Клетки мира, задетые паттерном вокруг (col, row) при взгляде facing. */
export function attackCells(
  pattern: AttackPattern,
  col: number,
  row: number,
  facing: Facing,
): AttackCell[] {
  // начало координат: точка взгляда `@` в маске, иначе центр сетки
  let originCol = (pattern.size - 1) / 2;
  let originRow = (pattern.size - 1) / 2;
  for (let r = 0; r < pattern.size; r++) {
    const q = pattern.rows[r]?.indexOf("@") ?? -1;
    if (q >= 0) {
      originCol = q;
      originRow = r;
      break;
    }
  }
  const out: AttackCell[] = [];
  for (let r = 0; r < pattern.size; r++) {
    for (let q = 0; q < pattern.size; q++) {
      const digit = cellDigit(pattern.rows[r]?.[q]);
      if (digit === null) continue;
      const { x, y } = rotateOffset(q - originCol, r - originRow, facing);
      out.push({ col: col + x, row: row + y, damage: cellDamage(pattern, digit) });
    }
  }
  return out;
}

/**
 * Меч: прямоугольник 4×3 вперёд и вправо персонажа (= экранно влево при
 * взгляде front, как на референсе). Маска: dy+ = вперёд, dx+ = вправо;
 * начало координат — точка взгляда `@` (4,4); зона ГГ = 3..5.
 * Сила: ближний край клинка (рядом с персонажем) — 3, кончик — 2.
 */
export const SWORD_PATTERN: AttackPattern = {
  size: 9,
  damage: 3,
  rows: [
    "000000000",
    "000000000",
    "000000000",
    "000000000",
    "0000@0000",
    "000000000",
    "000333300",
    "000333300",
    "000222200",
  ],
};
