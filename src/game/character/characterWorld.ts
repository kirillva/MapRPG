/**
 * Сцена-занятость: непроходимая зона персонажа — его 9 клеток (футпринт
 * 3×3). В клетке не может быть двух персонажей: футпринты не пересекаются.
 * Своя зона снимается на время проверки шага — шаг «в себя же» разрешён.
 * Статические препятствия карты приходят снаружи (MapSource); сама карта —
 * всё ещё не весь мир: у сцены одна карта, миром владеет GameWorld.
 */
import { WORLD_SIZE } from "../../config";
import { PLAYER_FOOTPRINT } from "../player";
import { EmptyMap, type MapSource } from "../mapSource";
import type { Character } from "./character";

export class CharacterWorld {
  /** Статические препятствия карты; по умолчанию — пустая карта. */
  constructor(private readonly map: MapSource = EmptyMap) {}

  /**
   * Занятость клеток с УЧЁТОМ ВЛАДЕЛЬЦЕВ: сколько персонажей держат клетку.
   * Простой Set ломался бы при пересечении зон (remove одного снимал бы
   * клетки, занятые и другим).
   */
  private occupied = new Map<number, number>();
  /** Реестр живых персонажей (для ИИ: поиск врагов). */
  private readonly characters = new Set<Character>();
  private readonly size = WORLD_SIZE;

  private key(col: number, row: number): number {
    return col * this.size + row;
  }

  private cells(col: number, row: number): number[] {
    const out: number[] = [];
    for (let dc = 0; dc < PLAYER_FOOTPRINT; dc++) {
      for (let dr = 0; dr < PLAYER_FOOTPRINT; dr++) {
        out.push(this.key(col + dc, row + dr));
      }
    }
    return out;
  }

  add(character: Character): void {
    this.characters.add(character);
    for (const cell of this.cells(character.col, character.row)) {
      this.occupied.set(cell, (this.occupied.get(cell) ?? 0) + 1);
    }
  }

  remove(character: Character): void {
    this.characters.delete(character);
    for (const cell of this.cells(character.col, character.row)) {
      const count = (this.occupied.get(cell) ?? 0) - 1;
      if (count <= 0) this.occupied.delete(cell);
      else this.occupied.set(cell, count);
    }
  }

  /** Все живые персонажи в мире (для ИИ: поиск врагов). */
  all(): readonly Character[] {
    return [...this.characters];
  }

  /** Занята ли клетка чьей-то зоной (для отладочной подсветки). */
  isOccupied(col: number, row: number): boolean {
    return (this.occupied.get(this.key(col, row)) ?? 0) > 0;
  }

  /** Может ли персонаж стоять на (col, row): весь футпринт свободен и не заблокирован картой. */
  canStand(col: number, row: number): boolean {
    const max = this.size - PLAYER_FOOTPRINT;
    if (col < 0 || row < 0 || col > max || row > max) return false;
    for (let dc = 0; dc < PLAYER_FOOTPRINT; dc++) {
      for (let dr = 0; dr < PLAYER_FOOTPRINT; dr++) {
        if (this.map.isBlocked(col + dc, row + dr)) return false;
        if ((this.occupied.get(this.key(col + dc, row + dr)) ?? 0) !== 0) return false;
      }
    }
    return true;
  }

  /**
   * Шаг с проверкой зоны: отменяется, если новый футпринт пересекает чужую
   * зону или уходит за мир. Своя зона снимается на время проверки.
   */
  tryStep(character: Character, dcol: number, drow: number): boolean {
    const targetCol = character.col + dcol;
    const targetRow = character.row + drow;
    this.remove(character);
    const ok = this.canStand(targetCol, targetRow);
    if (!ok) {
      this.add(character);
      return false;
    }
    // зона добавляется ПОСЛЕ шага: старая позиция освобождается,
    // иначе за персонажем остаётся непроходимый шлейф
    const moved = character.step(dcol, drow);
    this.add(character);
    return moved;
  }
}
