import { describe, expect, it } from "vitest";
import { TILESET_COLS, TILESET_ROWS, TILESET_TILE_SIZE, tilesetCell, tilesetCellRect } from "./tileset";
import { TILE_TYPES } from "./palette";

describe("tilesetCellRect", () => {
  it("первая ячейка занимает левую восьмую первой строки (V инвертирован + inset)", () => {
    const rect = tilesetCellRect(0);
    expect(rect.u0).toBeCloseTo(0.5 / 256, 9);
    expect(rect.u1).toBeCloseTo(0.125 - 0.5 / 256, 9);
    expect(rect.v0).toBeCloseTo(0.75 + 0.5 / 128, 9);
    expect(rect.v1).toBeCloseTo(1 - 0.5 / 128, 9);
  });

  it("ячейка 8 (ground-8) — левая восьмая второй строки", () => {
    const rect = tilesetCellRect(8);
    expect(rect.u0).toBeCloseTo(0.5 / 256, 9);
    expect(rect.u1).toBeCloseTo(0.125 - 0.5 / 256, 9);
    expect(rect.v0).toBeCloseTo(0.5 + 0.5 / 128, 9);
    expect(rect.v1).toBeCloseTo(0.75 - 0.5 / 128, 9);
  });

  it("ячейки типов палитры попадают в границы атласа", () => {
    for (const type of TILE_TYPES) {
      const rect = tilesetCellRect(type.cell);
      expect(rect.u0).toBeGreaterThanOrEqual(0);
      expect(rect.u1).toBeLessThanOrEqual(1);
      expect(rect.u1).toBeGreaterThan(rect.u0);
      expect(rect.v1).toBeLessThanOrEqual(1);
    }
  });

  it("атлас: четыре строки по восемь ячеек, размер ячейки 32 px", () => {
    expect(TILESET_TILE_SIZE).toBe(32);
    expect(TILESET_COLS).toBe(8);
    expect(TILESET_ROWS).toBe(4);
    // все ID палитры влезают в сетку ячеек
    for (const type of TILE_TYPES) {
      expect(type.cell).toBeLessThan(TILESET_COLS * TILESET_ROWS);
    }
  });

  it("ячейка = ID типа", () => {
    for (const type of TILE_TYPES) {
      expect(tilesetCell(type.id)).toBe(type.id);
    }
  });
});
