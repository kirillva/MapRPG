/**
 * Мир персонажей: непроходимая зона персонажа — его 9 клеток (футпринт
 * 3×3). В клетке не может быть двух персонажей: футпринты не пересекаются.
 * Своя зона снимается на время проверки шага — шаг «в себя же» разрешён.
 */
import { WORLD_SIZE } from "../../config";
import { PLAYER_FOOTPRINT } from "../player";
import type { Character } from "./Character";

export class CharacterWorld {
  /** Занятые клетки: col * WORLD_SIZE + row. */
  private occupied = new Set<number>();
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
    for (const cell of this.cells(character.col, character.row)) this.occupied.add(cell);
  }

  remove(character: Character): void {
    for (const cell of this.cells(character.col, character.row)) this.occupied.delete(cell);
  }

  /** Занята ли клетка чьей-то зоной (для отладочной подсветки). */
  isOccupied(col: number, row: number): boolean {
    return this.occupied.has(this.key(col, row));
  }

  /** Может ли персонаж стоять на (col, row): весь футпринт свободен. */
  canStand(col: number, row: number): boolean {
    const max = this.size - PLAYER_FOOTPRINT;
    if (col < 0 || row < 0 || col > max || row > max) return false;
    return this.cells(col, row).every((cell) => !this.occupied.has(cell));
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
