import { describe, expect, it } from "vitest";
import {
  TILESET_COLS,
  TILESET_ROWS,
  TILESET_TILE_SIZE,
  TILESET_VARIANTS,
  tilesetCell,
  tilesetCellRect,
} from "./tileset";
import { TILE_TYPES } from "./palette";

describe("tilesetCellRect", () => {
  it("первая ячейка занимает левую восьмую первой строки", () => {
    expect(tilesetCellRect(0)).toEqual({ u0: 0, v0: 0, u1: 0.125, v1: 0.5 });
  });

  it("ячейка 4 (rock) — u ∈ [0.5, 0.625], первая строка", () => {
    expect(tilesetCellRect(4)).toEqual({ u0: 0.5, v0: 0, u1: 0.625, v1: 0.5 });
  });

  it("ячейка варианта 1 лежит во второй строке", () => {
    expect(tilesetCellRect(tilesetCell(0, 1))).toEqual({ u0: 0, v0: 0.5, u1: 0.125, v1: 1 });
  });

  it("ячейки типов палитры попадают в занятую часть атласа", () => {
    for (const type of TILE_TYPES) {
      const rect = tilesetCellRect(type.cell);
      expect(rect.u0).toBeGreaterThanOrEqual(0);
      expect(rect.u1).toBeLessThanOrEqual(1);
      expect(rect.u1).toBeGreaterThan(rect.u0);
      expect(rect.v1).toBe(1 / TILESET_ROWS);
    }
  });

  it("атлас: две строки по восемь ячеек, размер ячейки 32 px", () => {
    expect(TILESET_TILE_SIZE).toBe(32);
    expect(TILESET_COLS).toBe(8);
    expect(TILESET_ROWS).toBe(2);
    expect(TILESET_VARIANTS).toBe(2);
  });

  it("ячейка = вариант * COLS + ID типа", () => {
    expect(tilesetCell(0, 0)).toBe(0);
    expect(tilesetCell(4, 0)).toBe(4);
    expect(tilesetCell(0, 1)).toBe(8);
    expect(tilesetCell(2, 1)).toBe(10);
  });
});