import { readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { createDbChunkLoader } from "../chunks/chunkLoader";
import { CHUNK_COLUMNS, CHUNK_ROWS } from "../config";
import { generateChunk } from "./generate";
import { openMapDb } from "./mapDb";
import { writeMapDb } from "./mapDbWrite";

const require = createRequire(import.meta.url);
const WASM_BINARY = new Uint8Array(
  readFileSync(join(dirname(require.resolve("sql.js")), "sql-wasm.wasm")),
);

function tempDbPath(): string {
  return join(tmpdir(), `mapdb-test-${process.pid}-${Date.now()}.db`);
}

// Открытие БД из байтов с WASM sql.js, прочитанным из пакета
async function openTestDb(bytes: Uint8Array) {
  return openMapDb({ bytes, wasmBinary: WASM_BINARY });
}

describe("mapDb", () => {
  it("getChunk возвращает чанки, совпадающие с генератором", async () => {
    const path = tempDbPath();
    const db = await openTestDb(writeToTemp(path, 42));
    try {
      for (const [row, col] of [
        [0, 0],
        [3, 4],
        [CHUNK_ROWS - 1, CHUNK_COLUMNS - 1],
      ]) {
        const fromDb = db.getChunk(row, col);
        expect(fromDb).not.toBeNull();
        expect(Array.from(fromDb!.tiles)).toEqual(Array.from(generateChunk(42, row, col).tiles));
      }
      expect(db.getMeta("seed")).toBe("42");
      expect(db.getMeta("schema_version")).toBe("1");
      expect(db.getChunk(99, 99)).toBeNull();
      expect(db.getMeta("nope")).toBeNull();
    } finally {
      db.close();
      rmSync(path, { force: true });
    }
  });

  it("отклоняет повреждённые данные чанка", async () => {
    // пишем БД вручную с битым BLOB: длина неверна
    const path = tempDbPath();
    writeMapDb(path, 1);
    // подменяем tiles у одного чанка через прямой SQL
    const { DatabaseSync } = await import("node:sqlite");
    const raw = new DatabaseSync(path);
    raw.exec("UPDATE chunks SET tiles = x'000102' WHERE row = 0 AND col = 0");
    raw.close();
    const db = await openTestDb(readFileSync(path));
    try {
      expect(() => db.getChunk(0, 0)).toThrow(RangeError);
    } finally {
      db.close();
      rmSync(path, { force: true });
    }
  });
});

describe("createDbChunkLoader", () => {
  it("отдаёт чанк из БД и ругается на отсутствующий", async () => {
    const path = tempDbPath();
    const db = await openTestDb(writeToTemp(path, 7));
    try {
      const loader = createDbChunkLoader(async () => db);
      const chunk = await loader(1, 2);
      expect(Array.from(chunk.tiles)).toEqual(Array.from(generateChunk(7, 1, 2).tiles));

      await expect(loader(99, 99)).rejects.toThrow(/отсутствует/);
    } finally {
      db.close();
      rmSync(path, { force: true });
    }
  });
});

function writeToTemp(path: string, seed: number): Uint8Array {
  writeMapDb(path, seed);
  return new Uint8Array(readFileSync(path));
}