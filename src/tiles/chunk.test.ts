import { TILES_PER_CHUNK_SIDE } from "../config";
import { describe, expect, it } from "vitest";
import { CHUNK_DATA_VERSION, ChunkDataError, chunkFileName, getTile, parseChunkJson } from "./chunk";
import { TILE_COUNT } from "./palette";

const TILE_COUNT_TOTAL = TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE;

function validChunkJson(): Record<string, unknown> {
  return {
    version: CHUNK_DATA_VERSION,
    width: TILES_PER_CHUNK_SIDE,
    height: TILES_PER_CHUNK_SIDE,
    tiles: new Array<number>(TILE_COUNT_TOTAL).fill(0),
  };
}

describe("chunkFileName", () => {
  it("формирует имя файла chunk_<row>_<col>.json", () => {
    expect(chunkFileName(0, 0)).toBe("chunk_0_0.json");
    expect(chunkFileName(2, 5)).toBe("chunk_2_5.json");
    expect(chunkFileName(9, 9)).toBe("chunk_9_9.json");
  });
});

describe("parseChunkJson — валидные данные", () => {
  it("разбирает корректный чанк", () => {
    const chunk = parseChunkJson(validChunkJson());
    expect(chunk.width).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.height).toBe(TILES_PER_CHUNK_SIDE);
    expect(chunk.tiles).toBeInstanceOf(Uint8Array);
    expect(chunk.tiles.length).toBe(TILE_COUNT_TOTAL);
    expect(chunk.tiles.every((id) => id === 0)).toBe(true);
  });

  it("переживает JSON round-trip", () => {
    const json = JSON.parse(JSON.stringify(validChunkJson()));
    expect(() => parseChunkJson(json)).not.toThrow();
  });

  it("хранит тайлы row-major: tiles[row * width + col]", () => {
    const data = validChunkJson();
    const tiles = data.tiles as number[];
    // Асимметричный узор, чтобы перепутать col/row было нельзя
    for (let row = 0; row < TILES_PER_CHUNK_SIDE; row++) {
      for (let col = 0; col < TILES_PER_CHUNK_SIDE; col++) {
        tiles[row * TILES_PER_CHUNK_SIDE + col] = (row * 3 + col) % TILE_COUNT;
      }
    }
    const chunk = parseChunkJson(data);

    expect(getTile(chunk, 0, 0)).toBe(0);
    expect(getTile(chunk, 5, 2)).toBe((2 * 3 + 5) % TILE_COUNT);
    expect(getTile(chunk, 99, 99)).toBe((99 * 3 + 99) % TILE_COUNT);
    expect(getTile(chunk, 99, 0)).toBe(99 % TILE_COUNT);
    expect(getTile(chunk, 0, 99)).toBe((99 * 3) % TILE_COUNT);
  });
});

describe("getTile — границы", () => {
  it("бросает RangeError вне границ чанка", () => {
    const chunk = parseChunkJson(validChunkJson());
    expect(() => getTile(chunk, -1, 0)).toThrow(RangeError);
    expect(() => getTile(chunk, 0, -1)).toThrow(RangeError);
    expect(() => getTile(chunk, TILES_PER_CHUNK_SIDE, 0)).toThrow(RangeError);
    expect(() => getTile(chunk, 0, TILES_PER_CHUNK_SIDE)).toThrow(RangeError);
    expect(() => getTile(chunk, 1.5, 0)).toThrow(RangeError);
  });
});

describe("parseChunkJson — некорректные данные", () => {
  it("отклоняет не-объекты", () => {
    for (const bad of [null, undefined, [], "текст", 42, true]) {
      expect(() => parseChunkJson(bad)).toThrow(ChunkDataError);
    }
  });

  it("отклоняет неподдерживаемую версию", () => {
    const data = validChunkJson();
    data.version = CHUNK_DATA_VERSION + 1;
    expect(() => parseChunkJson(data)).toThrow(ChunkDataError);

    delete data.version;
    expect(() => parseChunkJson(data)).toThrow(ChunkDataError);
  });

  it("отклоняет неверный размер чанка", () => {
    const data = validChunkJson();
    data.width = 50;
    expect(() => parseChunkJson(data)).toThrow(ChunkDataError);

    const data2 = validChunkJson();
    data2.height = TILES_PER_CHUNK_SIDE + 1;
    expect(() => parseChunkJson(data2)).toThrow(ChunkDataError);
  });

  it("отклоняет tiles не-массив и неверную длину", () => {
    const data = validChunkJson();
    data.tiles = "не массив";
    expect(() => parseChunkJson(data)).toThrow(ChunkDataError);

    const data2 = validChunkJson();
    data2.tiles = new Array<number>(TILE_COUNT_TOTAL - 1).fill(0);
    expect(() => parseChunkJson(data2)).toThrow(ChunkDataError);
  });

  it("отклоняет недопустимые ID тайлов", () => {
    for (const badId of [TILE_COUNT, -1, 1.5, "0", null, NaN]) {
      const data = validChunkJson();
      (data.tiles as number[])[123] = badId as number;
      expect(() => parseChunkJson(data), `ID ${String(badId)}`).toThrow(ChunkDataError);
    }
  });

  it("включает имя файла в сообщение об ошибке", () => {
    expect(() => parseChunkJson(null, "chunk_3_4.json")).toThrow(/chunk_3_4\.json/);
  });

  it("ChunkDataError — потомок Error с именем класса", () => {
    const error = new ChunkDataError("тест");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ChunkDataError");
  });
});