import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_COLUMNS, CHUNK_ROWS } from "../config";
import { chunkAt } from "../map/chunkCoords";
import type { ChunkLoader } from "./chunkLoader";
import { buildChunkMeshAsync, chunkMeshName, createChunkMaterial } from "./chunkMesh";

/** Пауза между сборками соседних чанков (по умолчанию — следующий rAF). */
export type ChunkScheduler = () => Promise<void>;

const nextFrame: ChunkScheduler = () =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });

export interface ChunkManagerOptions {
  scene: Scene;
  loadChunk: ChunkLoader;
  /** Обработчик ошибок загрузки; по умолчанию — печать в консоль. */
  onError?: (error: unknown, row: number, col: number) => void;
  /** Планировщик паузы между чанками (тесты подменяют на микрозадачу). */
  schedule?: ChunkScheduler;
}

/** Задержки последней загруженной чанка, мс. */
export interface ChunkLoadTimings {
  /** fetch + parse JSON. */
  fetchParseMs: number;
  /** Сборка меша из данных. */
  buildMs: number;
  /** От постановки в очередь до появления меша в сцене (включая ожидание очереди). */
  totalMs: number;
}

/**
 * Стриминг чанков в окне 3×3 вокруг камеры.
 *
 * update() вызывается каждый кадр: пересчитывает желаемое окно,
 * мгновенно выгружает чанки, вышедшие за него, и ставит в очередь новые.
 * Загрузка последовательная (по одному чанку): сборка меша 100×100 занимает
 * ~10–20 мс, поэтому подряд без пауз несколько чанков могут фризить кадр.
 * Если к моменту завершения загрузки чанк уже не нужен (камера ушла),
 * меш не создаётся.
 */
export class ChunkManager {
  private readonly scene: Scene;
  private readonly loadChunk: ChunkLoader;
  private readonly onError: (error: unknown, row: number, col: number) => void;
  private readonly schedule: ChunkScheduler;
  private readonly material: StandardMaterial;

  private readonly meshes = new Map<string, Mesh>();
  private readonly queue: string[] = [];
  private readonly queued = new Set<string>();
  private readonly inflight = new Set<string>();
  private readonly enqueuedAt = new Map<string, number>();
  private desired = new Set<string>();
  private processing = false;
  private disposed = false;
  private lastLoadTimings: ChunkLoadTimings | null = null;

  constructor(options: ChunkManagerOptions) {
    this.scene = options.scene;
    this.loadChunk = options.loadChunk;
    this.onError = options.onError ?? ((error: unknown) => console.error(error));
    this.schedule = options.schedule ?? nextFrame;
    this.material = createChunkMaterial(options.scene);
  }

  /** Количество чанков, загруженных в сцену. */
  get activeCount(): number {
    return this.meshes.size;
  }

  /** Количество чанков в очереди на загрузку. */
  get pendingCount(): number {
    return this.queue.length;
  }

  /** Задержки последней загруженной чанка (или null, если ещё ничего не загружено). */
  get lastLoad(): ChunkLoadTimings | null {
    return this.lastLoadTimings;
  }

  /** Пересчитывает окно 3×3 и запускает загрузку/выгрузку. */
  update(cameraX: number, cameraZ: number): void {
    if (this.disposed) {
      return;
    }

    const center = chunkAt(cameraX, cameraZ);
    const desired = new Set<string>();
    for (let row = center.row - 1; row <= center.row + 1; row++) {
      for (let col = center.col - 1; col <= center.col + 1; col++) {
        if (row < 0 || row >= CHUNK_ROWS || col < 0 || col >= CHUNK_COLUMNS) {
          continue; // окно обрезается по границам мира
        }
        desired.add(chunkMeshName(row, col));
      }
    }
    this.desired = desired;

    // Выгружаем всё, что вне окна — синхронно, memory не копится.
    for (const [name, mesh] of this.meshes) {
      if (!desired.has(name)) {
        mesh.dispose();
        this.meshes.delete(name);
      }
    }

    // Ставим в очередь новое (не загруженное, не в очереди, не в пути);
    // сначала ближайшие к камере чанки (центр окна), потом края.
    const missing: Array<{ name: string; row: number; col: number }> = [];
    for (const name of desired) {
      if (this.meshes.has(name) || this.queued.has(name) || this.inflight.has(name)) {
        continue;
      }
      const [row, col] = parseMeshName(name);
      missing.push({ name, row, col });
    }
    missing.sort(
      (a, b) =>
        Math.abs(a.row - center.row) + Math.abs(a.col - center.col) -
        (Math.abs(b.row - center.row) + Math.abs(b.col - center.col)),
    );
    for (const m of missing) {
      this.queued.add(m.name);
      this.queue.push(m.name);
      this.enqueuedAt.set(m.name, performance.now());
    }

    void this.processQueue();
  }

  /** Уничтожает все меши и материал; последующие update() — no-op. */
  dispose(): void {
    this.disposed = true;
    this.queue.length = 0;
    this.queued.clear();
    this.enqueuedAt.clear();
    for (const mesh of this.meshes.values()) {
      mesh.dispose();
    }
    this.meshes.clear();
    this.material.dispose();
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.disposed) {
      return;
    }
    this.processing = true;
    try {
      while (this.queue.length > 0 && !this.disposed) {
        // Один чанк на кадр: сборка ~8 мс; если строить три новых чанка
        // подряд в микрозадачах, получаем 25–33 мс фриз на границе чанка.
        await this.schedule();
        if (this.disposed || this.queue.length === 0) break;
        const name = this.queue.shift()!;
        this.queued.delete(name);
        this.inflight.add(name);
        const [row, col] = parseMeshName(name);
        try {
          const loadStart = performance.now();
          const chunk = await this.loadChunk(row, col);
          const fetchParseMs = performance.now() - loadStart;
          if (this.disposed || !this.desired.has(name)) {
            continue; // чанк уже не нужен — не тратим память
          }
          const { mesh, buildMs } = await buildChunkMeshAsync(
            chunk,
            row,
            col,
            this.scene,
            this.material,
            this.schedule,
          );
          this.meshes.set(name, mesh);
          const enqueued = this.enqueuedAt.get(name);
          this.lastLoadTimings = {
            fetchParseMs,
            buildMs,
            totalMs: enqueued !== undefined ? performance.now() - enqueued : 0,
          };
        } catch (error) {
          this.onError(error, row, col);
        } finally {
          this.inflight.delete(name);
          this.enqueuedAt.delete(name);
        }
      }
    } finally {
      this.processing = false;
    }
  }
}

function parseMeshName(name: string): [number, number] {
  const parts = name.split("_");
  return [Number(parts[1]), Number(parts[2])];
}