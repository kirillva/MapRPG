/**
 * Стороны (фракции): ЧИСТЫЙ реестр данных — сторона-цвет и дружелюбные
 * связи. Поведенческих правил здесь нет (они в rules.ts), Babylon тоже.
 * Развитие: новая сторона = запись в FACTIONS + связи в RELATIONS.
 */

export type FactionId = "blue" | "red" | "green";

export interface FactionDef {
  id: FactionId;
  /** Цвет стороны на карте (приглушённая палитра проекта). */
  color: string;
  label: string;
}

/** Реестр сторон: «сторона-цвет». */
export const FACTIONS: Record<FactionId, FactionDef> = {
  blue: { id: "blue", color: "#4a7a9c", label: "синие" },
  red: { id: "red", color: "#a84a3a", label: "красные" },
  green: { id: "green", color: "#6a9a4a", label: "зелёные" },
};

export type Relation = "ally" | "enemy" | "neutral";

/**
 * Дружелюбные связи между сторонами (ЗАПОЛНЯТЬ СИММЕТРИЧНО — тесты
 * проверяют; незаполненные пары — neutral, чтобы новая сторона не дралась
 * случайно).
 * Пример: blue и green — союзники; red — враг обоих.
 */
const RELATIONS: Record<FactionId, Partial<Record<FactionId, Relation>>> = {
  blue: { green: "ally", red: "enemy" },
  red: { blue: "enemy", green: "enemy" },
  green: { blue: "ally", red: "enemy" },
};

/** Цвет стороны (для колец/подсветок/легенд). */
export function factionColor(id: FactionId): string {
  return FACTIONS[id].color;
}

/** Связь двух сторон; одна и та же сторона — всегда ally. */
export function relation(a: FactionId, b: FactionId): Relation {
  if (a === b) return "ally";
  return RELATIONS[a]?.[b] ?? "neutral";
}

export function isAllied(a: FactionId, b: FactionId): boolean {
  return relation(a, b) === "ally";
}

export function isEnemy(a: FactionId, b: FactionId): boolean {
  return relation(a, b) === "enemy";
}