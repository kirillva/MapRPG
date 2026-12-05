import { describe, expect, it } from "vitest";
import { TILE_COUNT, TILE_TYPES, getTileType, isTileId } from "./palette";

describe("TILE_TYPES", () => {
  it("ID идут последовательно от 0", () => {
    TILE_TYPES.forEach((type, index) => {
      expect(type.id).toBe(index);
    });
    expect(TILE_COUNT).toBe(TILE_TYPES.length);
  });

  it("имена уникальны", () => {
    const names = TILE_TYPES.map((type) => type.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("цвета — валидный hex #RRGGBB", () => {
    for (const type of TILE_TYPES) {
      expect(type.color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("getTileType", () => {
  it("возвращает тип для каждого валидного ID", () => {
    for (let id = 0; id < TILE_COUNT; id++) {
      expect(getTileType(id)).toBe(TILE_TYPES[id]);
    }
  });

  it("бросает RangeError для неизвестного ID", () => {
    expect(() => getTileType(TILE_COUNT)).toThrow(RangeError);
    expect(() => getTileType(-1)).toThrow(RangeError);
    expect(() => getTileType(1.5)).toThrow(RangeError);
  });
});

describe("isTileId", () => {
  it("принимает целые из диапазона [0, TILE_COUNT)", () => {
    for (let id = 0; id < TILE_COUNT; id++) {
      expect(isTileId(id)).toBe(true);
    }
  });

  it("отклоняет всё остальное", () => {
    expect(isTileId(-1)).toBe(false);
    expect(isTileId(TILE_COUNT)).toBe(false);
    expect(isTileId(1.5)).toBe(false);
    expect(isTileId("0")).toBe(false);
    expect(isTileId(null)).toBe(false);
    expect(isTileId(undefined)).toBe(false);
    expect(isTileId(NaN)).toBe(false);
    expect(isTileId(Infinity)).toBe(false);
  });
});