/**
 * Действие — атом игрового хода: шаг, атака, ожидание (будущие действия
 * — предметы/скилы —Joinятся к тому же union). Игрок и ИИ действуют одним
 * каналом: brain.decide возвращает Action, TurnSystem.resolve применяет.
 */
import type { AttackPattern } from "../combat/attackPattern";

export type Action =
  | { kind: "step"; dcol: number; drow: number }
  | { kind: "attack"; pattern: AttackPattern }
  | { kind: "wait" };
