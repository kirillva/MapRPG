import { TILES_PER_CHUNK_SIDE } from "../config";
import { tileChunkFromTiles } from "../tiles/chunk";
import { GROUND_TILE_COUNT } from "../tiles/palette";
import { describe, expect, it } from "vitest";
import { chunkSeed, generateChunk, mulberry32 } from "./generate";

describe("mulberry32", () => {
  it("детерминирован: один сид — одна последовательность", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      expect(a()).toBe(b());
    }
  });

  it("разные сиды дают разные последовательности", () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    let anyDiff = false;
    for (let i = 0; i < 10; i++) {
      if (a() !== b()) {
        anyDiff = true;
      }
    }
    expect(anyDiff).toBe(true);
  });

  it("возвращает значения в диапазоне [0, 1)", () => {
    const rng = mulberry32(123);
    for (let i = 0; i < 10000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("chunkSeed", () => {
  it("детерминирован и зависит от сида и координат", () => {
    expect(chunkSeed(7, 1, 2)).toBe(chunkSeed(7, 1, 2));
    expect(chunkSeed(7, 1, 2)).not.toBe(chunkSeed(7, 1, 3));
    expect(chunkSeed(7, 1, 2)).not.toBe(chunkSeed(7, 2, 2));
    expect(chunkSeed(7, 1, 2)).not.toBe(chunkSeed(8, 1, 2));
  });
});

describe("generateChunk", () => {
  it("воспроизводится точно при тех же сиде и координатах", () => {
    const a = generateChunk(2026, 3, 4);
    const b = generateChunk(2026, 3, 4);
    expect(Array.from(a.tiles)).toEqual(Array.from(b.tiles));
  });

  it("другие координаты или сид дают другие тайлы", () => {
    const base = Array.from(generateChunk(2026, 0, 0).tiles);
    expect(Array.from(generateChunk(2026, 0, 1).tiles)).not.toEqual(base);
    expect(Array.from(generateChunk(2026, 1, 0).tiles)).not.toEqual(base);
    expect(Array.from(generateChunk(2027, 0, 0).tiles)).not.toEqual(base);
  });

  it("генерирует валидные ID на всём чанке", () => {
    const chunk = generateChunk(2026, 5, 5);
    expect(chunk.width).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.height).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.tiles.length).toBe(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE);
    for (let i = 0; i < chunk.tiles.length; i++) {
      const id = chunk.tiles[i];
      expect(id).toBeGreaterThanOrEqual(0);
      expect(id).toBeLessThan(GROUND_TILE_COUNT);
    }
  });

  it("распределение тайлов примерно равномерное", () => {
    const chunk = generateChunk(2026, 9, 9);
    const counts = new Array<number>(GROUND_TILE_COUNT).fill(0);
    for (const id of chunk.tiles) {
      counts[id]++;
    }
    // Ожидание: ~770 на вариант (10000/13), σ ≈ 27. Диапазон 550–1000 —
    // флейкать не может, но сломанный ГСЧ (константа, перекос) поймает.
    for (let id = 0; id < GROUND_TILE_COUNT; id++) {
      expect(counts[id]).toBeGreaterThan(550);
      expect(counts[id]).toBeLessThan(1000);
    }
  });

  it("сгенерированный чанк проходит валидацию формата", () => {
    const chunk = generateChunk(2026, 2, 7);
    expect(() => tileChunkFromTiles(chunk.tiles)).not.toThrow();
    const reparsed = tileChunkFromTiles(chunk.tiles);
    expect(Array.from(reparsed.tiles)).toEqual(Array.from(chunk.tiles));
  });
});