import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { TILES_PER_CHUNK_SIDE } from "../config";
import { createTestEngine } from "../testUtils";
import type { TileChunk } from "../tiles/chunk";
import type { ChunkLoader } from "./chunkLoader";
import { ChunkManager } from "./chunkManager";

function solidChunk(): TileChunk {
  return {
    width: TILES_PER_CHUNK_SIDE,
    height: TILES_PER_CHUNK_SIDE,
    tiles: new Uint8Array(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE),
  };
}

/** Дренаж всех микрозадач (загрузка чанков идёт через await). */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function setup(loader: ChunkLoader, onError?: (error: unknown, row: number, col: number) => void) {
  const engine = createTestEngine();
  const scene = new Scene(engine);
  const manager = new ChunkManager({
    scene,
    loadChunk: loader,
    schedule: () => Promise.resolve(),
    ...(onError ? { onError } : {}),
  });
  return { engine, scene, manager };
}

describe("ChunkManager", () => {
  it("грузит окно 3×3 вокруг камеры", async () => {
    const calls: string[] = [];
    const loader: ChunkLoader = async (row, col) => {
      calls.push(`${row},${col}`);
      return solidChunk();
    };
    const { engine, scene, manager } = setup(loader);
    try {
      manager.update(500, 500);
      expect(manager.activeCount).toBe(0);

      await flush();

      expect(manager.activeCount).toBe(9);
      expect(manager.pendingCount).toBe(0);
      expect(calls).toHaveLength(9);
      expect(scene.getMeshByName("chunk_4_4")).not.toBeNull();
      expect(scene.getMeshByName("chunk_6_6")).not.toBeNull();
      expect(scene.getMeshByName("chunk_3_3")).toBeNull();
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("при пересечении границы выгружает ушедшие чанки и грузит новые", async () => {
    const calls: string[] = [];
    const loader: ChunkLoader = async (row, col) => {
      calls.push(`${row},${col}`);
      return solidChunk();
    };
    const { engine, scene, manager } = setup(loader);
    try {
      manager.update(500, 500);
      await flush();
      expect(manager.activeCount).toBe(9);

      // Камера в чанк (6, 5): окно cols 5..7 — новые col 7, ушедший col 4
      manager.update(650, 500);
      // Выгрузка синхронная, загрузка новых — асинхронная
      expect(scene.getMeshByName("chunk_4_4")).toBeNull();

      await flush();

      expect(manager.activeCount).toBe(9);
      expect(calls).toHaveLength(12);
      expect(scene.getMeshByName("chunk_4_7")).not.toBeNull();
      expect(scene.getMeshByName("chunk_6_7")).not.toBeNull();
      expect(scene.getMeshByName("chunk_4_4")).toBeNull();
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("обрезает окно по границам мира", async () => {
    const loader: ChunkLoader = async () => solidChunk();
    const { engine, scene, manager } = setup(loader);
    try {
      manager.update(0, 0);
      await flush();

      // центр (0, 0) → окно rows -1..1 и cols -1..1 → валидны только 0..1
      expect(manager.activeCount).toBe(4);
      expect(scene.getMeshByName("chunk_0_0")).not.toBeNull();
      expect(scene.getMeshByName("chunk_1_1")).not.toBeNull();
      expect(scene.getMeshByName("chunk_2_2")).toBeNull();
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("не перегружает уже загруженные чанки при повторных update", async () => {
    let calls = 0;
    const loader: ChunkLoader = async () => {
      calls++;
      return solidChunk();
    };
    const { engine, scene, manager } = setup(loader);
    try {
      for (let i = 0; i < 5; i++) {
        manager.update(500, 500);
      }
      await flush();
      expect(calls).toBe(9);
      expect(manager.activeCount).toBe(9);
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("сообщает об ошибке загрузки и продолжает с остальными", async () => {
    const loader: ChunkLoader = async (_row, col) => {
      if (col === 5) {
        throw new Error("boom");
      }
      return solidChunk();
    };
    const errors: Array<[number, number]> = [];
    const { engine, scene, manager } = setup(loader, (error, row, col) => {
      errors.push([row, col]);
      void error;
    });
    try {
      manager.update(500, 500);
      await flush();

      expect(errors).toHaveLength(3); // col 5, rows 4..6
      expect(manager.activeCount).toBe(6);
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("не создаёт меш для чанка, устаревшего в очереди", async () => {
    const loader: ChunkLoader = async () => solidChunk();
    const { engine, scene, manager } = setup(loader);
    try {
      manager.update(500, 500); // очередь: 9 чанков вокруг (5, 5)
      manager.update(50, 50); // камера уехала в (0, 0) до завершения загрузки

      await flush();

      expect(manager.activeCount).toBe(4);
      expect(scene.getMeshByName("chunk_0_0")).not.toBeNull();
      expect(scene.getMeshByName("chunk_1_1")).not.toBeNull();
      expect(scene.getMeshByName("chunk_4_4")).toBeNull();
      expect(scene.getMeshByName("chunk_6_6")).toBeNull();
    } finally {
      manager.dispose();
      scene.dispose();
      engine.dispose();
    }
  });

  it("dispose убирает все меши и игнорирует последующие update", async () => {
    let calls = 0;
    const loader: ChunkLoader = async () => {
      calls++;
      return solidChunk();
    };
    const { engine, scene, manager } = setup(loader);
    try {
      manager.update(500, 500);
      await flush();
      expect(manager.activeCount).toBe(9);

      manager.dispose();
      expect(manager.activeCount).toBe(0);
      expect(scene.getMeshByName("chunk_5_5")).toBeNull();

      manager.update(500, 500);
      await flush();
      expect(calls).toBe(9);
      expect(manager.activeCount).toBe(0);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});