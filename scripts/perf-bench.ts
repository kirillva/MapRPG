/**
 * Headless-бенчмарк производительности (без браузера, NullEngine + sql.js).
 *
 * Что меряет:
 * - генерация чанка, запись и открытие map.db, SQL-запрос чанка;
 * - сборка меша чанка;
 * - тур камеры через границы: CPU-время на кадр и дельта JS heap после gc;
 * - детектор утечек: число чанк-мешей == размеру окна, байты геометрии ==
 *   формуле CHUNK_GEOMETRY_BYTES × число чанков.
 *
 * Запуск: npm run perf  (node --expose-gc --import tsx scripts/perf-bench.ts)
 * Печатает таблицу, дописывает строку в perf-history.jsonl;
 * при превышении порогов — код выхода 1.
 */
import { appendFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Scene } from "@babylonjs/core/scene";
import { buildChunkMesh, CHUNK_GEOMETRY_BYTES, CHUNK_MESH_PREFIX, createChunkMaterial } from "../src/chunks/chunkMesh";
import { ChunkManager } from "../src/chunks/chunkManager";
import { createDbChunkLoader } from "../src/chunks/chunkLoader";
import { sceneGeometryBytes } from "../src/debug/perf";
import { CHUNK_COLUMNS, CHUNK_ROWS } from "../src/config";
import { chunkAt } from "../src/map/chunkCoords";
import { openMapDb, type MapDb } from "../src/map/mapDb";
import { generateChunk } from "../src/map/generate";
import { writeMapDb } from "../src/map/mapDbWrite";
import { createTestEngine } from "../src/testUtils";

const require = createRequire(import.meta.url);
const WASM_BINARY = new Uint8Array(
  readFileSync(join(dirname(require.resolve("sql.js")), "sql-wasm.wasm")),
);

const THRESHOLDS = {
  queryAvgMs: 1,
  buildAvgMs: 25,
  // тур включает ~44 сборки мешей и шум машины — порог тревожный, не точный
  tourCpuMsPerFrame: 2,
  // чистый overhead update() без загрузок — точный per-frame сигнал
  microUpdateMsPerFrame: 0.2,
  heapDeltaMB: 5,
};

const MB = 1024 * 1024;
const results: string[] = [];

function report(label: string, value: string, limit?: number): void {
  const ok = limit === undefined ? "" : ` (порог ${limit})`;
  results.push(`${label}: ${value}${ok}`);
}

const engine = createTestEngine();
const scene = new Scene(engine);
const material = createChunkMaterial(scene, false);

// ---- 1. генерация ----
const SEED = 20261205;
const genLoopStart = performance.now();
for (let row = 0; row < CHUNK_ROWS; row++) {
  for (let col = 0; col < CHUNK_COLUMNS; col++) {
    generateChunk(SEED, row, col);
  }
}
const genMs = (performance.now() - genLoopStart) / (CHUNK_ROWS * CHUNK_COLUMNS);
report("generate чанка", `${genMs.toFixed(3)} мс`);

// ---- 2. запись / открытие / запрос map.db ----
const dbPath = join(tmpdir(), `perf-map-${process.pid}.db`);
if (existsSync(dbPath)) {
  rmSync(dbPath);
}
const writeStart = performance.now();
writeMapDb(dbPath, SEED);
const writeMs = performance.now() - writeStart;
report("запись map.db (100 чанков)", `${writeMs.toFixed(1)} мс`);

const openStart = performance.now();
const db: MapDb = await openMapDb({
  bytes: new Uint8Array(readFileSync(dbPath)),
  wasmBinary: WASM_BINARY,
});
const openMs = performance.now() - openStart;
report("открытие map.db (wasm init + load)", `${openMs.toFixed(1)} мс`);

const queryStart = performance.now();
const dbChunks: Array<ReturnType<MapDb["getChunk"]>> = [];
for (let row = 0; row < CHUNK_ROWS; row++) {
  for (let col = 0; col < CHUNK_COLUMNS; col++) {
    dbChunks.push(db.getChunk(row, col));
  }
}
const queryAvgMs = (performance.now() - queryStart) / (CHUNK_ROWS * CHUNK_COLUMNS);
report("запрос чанка из БД", `${queryAvgMs.toFixed(4)} мс`, THRESHOLDS.queryAvgMs);
rmSync(dbPath);

// ---- 3. сборка меша ----
const BUILD_RUNS = 20;
const buildStart = performance.now();
for (let i = 0; i < BUILD_RUNS; i++) {
  const chunk = dbChunks[i % dbChunks.length];
  if (!chunk) {
    throw new Error(`чанк ${i} не загружен из БД`);
  }
  const mesh = buildChunkMesh(chunk, 0, 0, scene, material);
  mesh.dispose();
}
const buildAvgMs = (performance.now() - buildStart) / BUILD_RUNS;
report("build чанка", `${buildAvgMs.toFixed(2)} мс`, THRESHOLDS.buildAvgMs);

// ---- 4. тур камеры через границы ----
let loaderCalls = 0;
let loaderMs = 0;
const rawLoader = createDbChunkLoader(async () => db);
const loader = async (row: number, col: number) => {
  loaderCalls++;
  const start = performance.now();
  const chunk = await rawLoader(row, col);
  loaderMs += performance.now() - start;
  return chunk;
};
const manager = new ChunkManager({ scene, loadChunk: loader });
const FRAMES = 300;
const tourWallStart = performance.now();
const cpuStart = process.cpuUsage();
if (global.gc) {
  global.gc();
}
const heapBefore = process.memoryUsage().heapUsed;

let lastX = 0;
let lastZ = 0;
for (let i = 0; i < FRAMES; i++) {
  const t = i / FRAMES;
  lastX = 50 + t * 900;
  lastZ = 50 + t * 900;
  manager.update(lastX, lastZ);
  await new Promise((resolve) => setImmediate(resolve));
}

const cpuDelta = process.cpuUsage(cpuStart);
const tourCpuMs = (cpuDelta.user + cpuDelta.system) / 1000;
const tourWallMs = performance.now() - tourWallStart;
const tourCpuMsPerFrame = tourCpuMs / FRAMES;
report("тур: CPU на кадр", `${tourCpuMsPerFrame.toFixed(3)} мс`, THRESHOLDS.tourCpuMsPerFrame);
report("тур: загрузок чанков", `${loaderCalls} шт, суммарно ${loaderMs.toFixed(1)} мс`);
report("тур: wall", `${tourWallMs.toFixed(0)} мс / ${FRAMES} кадров`);

// ---- 4b. микро-бенчмарк update() без загрузок ----
// Позиция == финальная позиция тура: desired == текущее окно,
// ни выгрузок, ни загрузок — чистый overhead update().
const microStart = process.cpuUsage();
for (let i = 0; i < FRAMES; i++) {
  manager.update(lastX, lastZ);
}
const microCpuMs = (process.cpuUsage(microStart).user + process.cpuUsage(microStart).system) / 1000;
const microCpuMsPerFrame = microCpuMs / FRAMES;
report("update() на кадр (без загрузок)", `${microCpuMsPerFrame.toFixed(4)} мс`, THRESHOLDS.microUpdateMsPerFrame);

// ---- 5. утечки и геометрия ----
if (global.gc) {
  global.gc();
}
const heapDeltaMB = (process.memoryUsage().heapUsed - heapBefore) / MB;
report("heap дельта после тура+gc", `${heapDeltaMB.toFixed(2)} МБ`, THRESHOLDS.heapDeltaMB);

const center = chunkAt(lastX, lastZ);
let expectedChunks = 0;
for (let row = Math.max(0, center.row - 1); row <= Math.min(CHUNK_ROWS - 1, center.row + 1); row++) {
  for (let col = Math.max(0, center.col - 1); col <= Math.min(CHUNK_COLUMNS - 1, center.col + 1); col++) {
    expectedChunks++;
  }
}
const chunkMeshes = scene.meshes.filter((mesh) => mesh.name.startsWith(CHUNK_MESH_PREFIX));
const geomBytes = sceneGeometryBytes(scene, (mesh) => mesh.name.startsWith(CHUNK_MESH_PREFIX));
const expectedGeomBytes = expectedChunks * CHUNK_GEOMETRY_BYTES;

const leaks = chunkMeshes.length !== expectedChunks || geomBytes !== expectedGeomBytes;
report("чанк-мешей", `${chunkMeshes.length} (ожидалось ${expectedChunks})`);
report("геометрия чанков", `${(geomBytes / MB).toFixed(2)} МБ (формула ${(expectedGeomBytes / MB).toFixed(2)} МБ)`);

manager.dispose();
db.close();
scene.dispose();
engine.dispose();

// ---- итог ----
const verdict =
  leaks ||
  buildAvgMs > THRESHOLDS.buildAvgMs ||
  queryAvgMs > THRESHOLDS.queryAvgMs ||
  tourCpuMsPerFrame > THRESHOLDS.tourCpuMsPerFrame ||
  microCpuMsPerFrame > THRESHOLDS.microUpdateMsPerFrame ||
  heapDeltaMB > THRESHOLDS.heapDeltaMB
    ? "fail"
    : "ok";

results.push(`verdict: ${verdict}`);
console.log(results.join("\n"));

appendHistory({
  ts: new Date().toISOString(),
  node: process.version,
  storage: "sqlite",
  genAvgMs: Number(genMs.toFixed(4)),
  writeMs: Number(writeMs.toFixed(2)),
  openMs: Number(openMs.toFixed(2)),
  queryAvgMs: Number(queryAvgMs.toFixed(4)),
  buildAvgMs: Number(buildAvgMs.toFixed(3)),
  tourFrames: FRAMES,
  tourCpuMsPerFrame: Number(tourCpuMsPerFrame.toFixed(4)),
  microUpdateMsPerFrame: Number(microCpuMsPerFrame.toFixed(4)),
  tourWallMs: Number(tourWallMs.toFixed(1)),
  heapDeltaMB: Number(heapDeltaMB.toFixed(3)),
  chunkMeshes: chunkMeshes.length,
  geomMB: Number((geomBytes / MB).toFixed(3)),
  verdict,
});

if (verdict === "fail") {
  process.exit(1);
}

function appendHistory(row: Record<string, unknown>): void {
  appendFileSync("perf-history.jsonl", JSON.stringify(row) + "\n");
}