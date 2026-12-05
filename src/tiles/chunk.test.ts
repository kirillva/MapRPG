import { TILES_PER_CHUNK_SIDE } from "../config";
import { describe, expect, it } from "vitest";
import { getTile, tileChunkFromTiles } from "./chunk";
import { GROUND_TILE_COUNT } from "./palette";

function tiles(fill = 0): Uint8Array {
  return new Uint8Array(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE).fill(fill);
}

describe("tileChunkFromTiles", () => {
  it("принимает валидный массив тайлов", () => {
    const data = tiles(1);
    const chunk = tileChunkFromTiles(data);
    expect(chunk.width).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.height).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.tiles).toBe(data);
    expect(chunk.tiles[0]).toBe(1);
  });

  it("отклоняет неверную длину", () => {
    expect(() => tileChunkFromTiles(new Uint8Array(99))).toThrow(RangeError);
    expect(() => tileChunkFromTiles(new Uint8Array(10001))).toThrow(RangeError);
  });

  it("отклоняет недопустимые ID", () => {
    const data = tiles();
    data[123] = 13; // резервный ID вне палитры
    expect(() => tileChunkFromTiles(data)).toThrow(RangeError);
    const data2 = tiles();
    data2[0] = 255;
    expect(() => tileChunkFromTiles(data2)).toThrow(RangeError);
  });
});

describe("getTile — границы", () => {
  it("бросает RangeError вне границ чанка", () => {
    const chunk = tileChunkFromTiles(tiles());
    expect(() => getTile(chunk, -1, 0)).toThrow(RangeError);
    expect(() => getTile(chunk, 0, -1)).toThrow(RangeError);
    expect(() => getTile(chunk, TILES_PER_CHUNK_SIDE, 0)).toThrow(RangeError);
    expect(() => getTile(chunk, 0, TILES_PER_CHUNK_SIDE)).toThrow(RangeError);
    expect(() => getTile(chunk, 1.5, 0)).toThrow(RangeError);
  });

  it("читает row-major: tiles[row * width + col]", () => {
    const data = new Uint8Array(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE);
    for (let row = 0; row < TILES_PER_CHUNK_SIDE; row++) {
      for (let col = 0; col < TILES_PER_CHUNK_SIDE; col++) {
        data[row * TILES_PER_CHUNK_SIDE + col] = (row * 3 + col) % GROUND_TILE_COUNT;
      }
    }
    const chunk = tileChunkFromTiles(data);
    expect(getTile(chunk, 0, 0)).toBe(0);
    expect(getTile(chunk, 5, 2)).toBe((2 * 3 + 5) % GROUND_TILE_COUNT);
    expect(getTile(chunk, 99, 99)).toBe((99 * 3 + 99) % GROUND_TILE_COUNT);
  });
});