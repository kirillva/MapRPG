import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { TILES_PER_CHUNK_SIDE } from "../config";
import { createTestEngine } from "../testUtils";
import type { TileChunk } from "../tiles/chunk";
import { buildChunkMesh, CHUNK_GEOMETRY_BYTES, createChunkMaterial } from "../chunks/chunkMesh";
import { PERF_PANEL_ID, PerfMonitor, createPerfPanel, meshGeometryBytes, sceneGeometryBytes } from "./perf";

function solidChunk(): TileChunk {
  return {
    width: TILES_PER_CHUNK_SIDE,
    height: TILES_PER_CHUNK_SIDE,
    tiles: new Uint8Array(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE),
  };
}

describe("PerfMonitor", () => {
  it("собирает время кадров и фаз", () => {
    const perf = new PerfMonitor();
    for (let i = 0; i < 10; i++) {
      perf.beginFrame();
      perf.beginPhase("manager");
      perf.endPhase("manager");
      perf.beginPhase("render");
      perf.endPhase("render");
      perf.endFrame();
    }
    const stats = perf.getStats();
    expect(stats.frameAvgMs).toBeGreaterThanOrEqual(0);
    expect(stats.frameMaxMs).toBeGreaterThanOrEqual(stats.frameAvgMs);
    expect(stats.frameP95Ms).toBeGreaterThanOrEqual(stats.frameAvgMs);
    expect(stats.phases["manager"]).toBeDefined();
    expect(stats.phases["render"]).toBeDefined();
    expect(stats.fps).toBeGreaterThan(0);
    expect(stats.intervalAvgMs).toBeGreaterThanOrEqual(0);
    expect(stats.intervalMaxMs).toBeGreaterThanOrEqual(stats.intervalAvgMs);
    perf.dispose();
  });

  it("ограничивает скользящее окно 60 кадрами", () => {
    const perf = new PerfMonitor();
    for (let i = 0; i < 200; i++) {
      perf.beginFrame();
      perf.endFrame();
    }
    const stats = perf.getStats();
    // 200 кадров прошло, но статистика остаётся валидной и конечной
    expect(Number.isFinite(stats.frameAvgMs)).toBe(true);
    expect(Number.isFinite(stats.frameMaxMs)).toBe(true);
    perf.dispose();
  });

  it("endPhase без beginPhase игнорируется", () => {
    const perf = new PerfMonitor();
    expect(() => perf.endPhase("ghost")).not.toThrow();
    perf.dispose();
  });
});

describe("geometry bytes", () => {
  it("чанк весит ровно столько, сколько предсказывает формула", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const mesh = buildChunkMesh(solidChunk(), 0, 0, scene, createChunkMaterial(scene));
    try {
      expect(meshGeometryBytes(mesh)).toBe(CHUNK_GEOMETRY_BYTES);
      expect(
        sceneGeometryBytes(scene, (m) => m.name.startsWith("chunk_")),
      ).toBe(CHUNK_GEOMETRY_BYTES);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});

describe("perf panel", () => {
  it("скрыта по умолчанию, переключается и пишет текст", () => {
    const panel = createPerfPanel(document.body);
    try {
      const element = document.getElementById(PERF_PANEL_ID);
      expect(element).not.toBeNull();
      expect(element!.style.display).toBe("none");

      const monitor = new PerfMonitor();
      monitor.beginFrame();
      monitor.beginPhase("manager");
      monitor.endPhase("manager");
      monitor.endFrame();

      // закрытая панель текст не форматирует — открываем
      expect(panel.visible).toBe(false);
      panel.toggle();
      expect(panel.visible).toBe(true);
      expect(element!.style.display).toBe("block");

      panel.update(monitor.getStats(), {
        drawCalls: 12,
        activeMeshes: 12,
        geomBytes: CHUNK_GEOMETRY_BYTES,
        heapUsedBytes: null,
        chunksActive: 9,
        chunksPending: 0,
        load: { fetchParseMs: 1, buildMs: 2, totalMs: 3 },
      });
      expect(element!.textContent).toContain("fps");
      expect(element!.textContent).toContain("chunks 9");
      monitor.dispose();

      panel.toggle();
      expect(element!.style.display).toBe("none");
      expect(panel.visible).toBe(false);
    } finally {
      panel.dispose();
    }
  });

  it("dispose убирает панель из DOM", () => {
    const panel = createPerfPanel(document.body);
    panel.dispose();
    expect(document.getElementById(PERF_PANEL_ID)).toBeNull();
  });
});