import { CHUNK_COLUMNS, CHUNK_ROWS, CHUNK_SIZE } from "../config";
import { describe, expect, it } from "vitest";
import { chunkAt } from "./chunkCoords";

describe("chunkAt", () => {
  it("находит чанк в его середине", () => {
    expect(chunkAt(CHUNK_SIZE * 5 + 50, CHUNK_SIZE * 5 + 50)).toEqual({ col: 5, row: 5 });
  });

  it("начало координат — чанк (0, 0)", () => {
    expect(chunkAt(0, 0)).toEqual({ col: 0, row: 0 });
  });

  it("точка непосредственно перед границей — ещё в предыдущем чанке", () => {
    expect(chunkAt(CHUNK_SIZE - 0.1, 0)).toEqual({ col: 0, row: 0 });
    expect(chunkAt(0, CHUNK_SIZE - 0.1)).toEqual({ col: 0, row: 0 });
  });

  it("точка на границе — в следующем чанке", () => {
    expect(chunkAt(CHUNK_SIZE, 2 * CHUNK_SIZE)).toEqual({ col: 1, row: 2 });
  });

  it("дальний край мира зажимается в последний чанк", () => {
    expect(chunkAt(CHUNK_COLUMNS * CHUNK_SIZE, CHUNK_ROWS * CHUNK_SIZE)).toEqual({
      col: CHUNK_COLUMNS - 1,
      row: CHUNK_ROWS - 1,
    });
    expect(chunkAt(CHUNK_COLUMNS * CHUNK_SIZE - 0.1, CHUNK_ROWS * CHUNK_SIZE - 0.1)).toEqual({
      col: CHUNK_COLUMNS - 1,
      row: CHUNK_ROWS - 1,
    });
  });

  it("отрицательные координаты зажимаются в (0, 0)", () => {
    expect(chunkAt(-50, -50)).toEqual({ col: 0, row: 0 });
  });
});