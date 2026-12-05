import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_COLUMNS, CHUNK_ROWS } from "../config";
import { chunkAt } from "../map/chunkCoords";
import type { ChunkLoader } from "./chunkLoader";
import { buildChunkMesh, chunkMeshName, createChunkMaterial } from "./chunkMesh";

export interface ChunkManagerOptions {
  scene: Scene;
  loadChunk: ChunkLoader;
  /** Обработчик ошибок загрузки; по умолчанию — печать в консоль. */
  onError?: (error: unknown, row: number, col: number) => void;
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

    // Ставим в очередь новое (не загруженное, не в очереди, не в пути).
    for (const name of desired) {
      if (this.meshes.has(name) || this.queued.has(name) || this.inflight.has(name)) {
        continue;
      }
      this.queued.add(name);
      this.queue.push(name);
      this.enqueuedAt.set(name, performance.now());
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
          const buildStart = performance.now();
          const mesh = buildChunkMesh(chunk, row, col, this.scene, this.material);
          const buildMs = performance.now() - buildStart;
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