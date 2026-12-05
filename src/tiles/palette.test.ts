import { describe, expect, it } from "vitest";
import {
  GROUND_TILE_COUNT,
  GROUND_VARIANTS,
  TILE_TYPES,
  getTileType,
  isTileId,
} from "./palette";

const GROUND_IDS = Array.from({ length: GROUND_TILE_COUNT }, (_, id) => id);
const LEGACY_IDS = [16, 17, 18];

describe("палитра", () => {
  it("земля: ID 0..GROUND_TILE_COUNT-1, cell = id", () => {
    const ground = TILE_TYPES.filter((type) => GROUND_IDS.includes(type.id));
    expect(ground.length).toBe(GROUND_TILE_COUNT);
    ground.forEach((type, index) => {
      expect(type.id).toBe(index);
      expect(type.cell).toBe(index);
      expect(type.name).toBe(`ground-${index}`);
    });
    expect(GROUND_VARIANTS.length).toBe(GROUND_TILE_COUNT);
  });

  it("legacy-типы 16..18 зарезервированы", () => {
    for (const id of LEGACY_IDS) {
      const type = getTileType(id);
      expect(type.id).toBe(id);
    }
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
    for (const type of TILE_TYPES) {
      expect(getTileType(type.id)).toBe(type);
    }
  });

  it("бросает RangeError для неизвестного ID", () => {
    expect(() => getTileType(13)).toThrow(RangeError); // резерв
    expect(() => getTileType(19)).toThrow(RangeError);
    expect(() => getTileType(-1)).toThrow(RangeError);
    expect(() => getTileType(1.5)).toThrow(RangeError);
  });
});

describe("isTileId", () => {
  it("принимает ID земли и legacy", () => {
    for (const id of [...GROUND_IDS, ...LEGACY_IDS]) {
      expect(isTileId(id)).toBe(true);
    }
  });

  it("отклоняет всё остальное", () => {
    expect(isTileId(13)).toBe(false);
    expect(isTileId(19)).toBe(false);
    expect(isTileId(255)).toBe(false);
    expect(isTileId(-1)).toBe(false);
    expect(isTileId(1.5)).toBe(false);
    expect(isTileId("0")).toBe(false);
    expect(isTileId(null)).toBe(false);
    expect(isTileId(undefined)).toBe(false);
    expect(isTileId(NaN)).toBe(false);
    expect(isTileId(Infinity)).toBe(false);
  });
});
