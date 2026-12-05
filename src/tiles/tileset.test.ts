import { describe, expect, it } from "vitest";
import { TILESET_COLS, TILESET_ROWS, TILESET_TILE_SIZE, tilesetCell, tilesetCellRect } from "./tileset";
import { TILE_TYPES } from "./palette";

describe("tilesetCellRect", () => {
  it("первая ячейка занимает левую восьмую первой строки", () => {
    expect(tilesetCellRect(0)).toEqual({ u0: 0, v0: 0, u1: 0.125, v1: 0.5 });
  });

  it("ячейка 8 (ground-8) — левая восьмая второй строки", () => {
    expect(tilesetCellRect(8)).toEqual({ u0: 0, v0: 0.5, u1: 0.125, v1: 1 });
  });

  it("ячейки типов палитры земли попадают в занятую часть атласа", () => {
    for (const type of TILE_TYPES) {
      if (type.id > 12) continue; // legacy-ячеек в атласе пока нет
      const rect = tilesetCellRect(type.cell);
      expect(rect.u0).toBeGreaterThanOrEqual(0);
      expect(rect.u1).toBeLessThanOrEqual(1);
      expect(rect.u1).toBeGreaterThan(rect.u0);
      expect(rect.v1).toBeLessThanOrEqual(1);
    }
  });

  it("атлас: две строки по восемь ячеек, размер ячейки 32 px", () => {
    expect(TILESET_TILE_SIZE).toBe(32);
    expect(TILESET_COLS).toBe(8);
    expect(TILESET_ROWS).toBe(2);
  });

  it("ячейка = ID типа", () => {
    for (const type of TILE_TYPES) {
      expect(tilesetCell(type.id)).toBe(type.id);
    }
  });
});
