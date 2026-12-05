import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { WORLD_SIZE } from "../config";
import { createTestEngine } from "../testUtils";
import { GRID_NAME, createDebugGrid } from "./grid";

const MINOR_STEP = 10;
const LINES_PER_AXIS = WORLD_SIZE / MINOR_STEP + 1;

describe("createDebugGrid", () => {
  it("строит сетку из линий по миру", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const grid = createDebugGrid(scene);

      expect(grid.name).toBe(GRID_NAME);
      expect(grid.isPickable).toBe(false);

      // В двух направлениях × (WORLD/STEP + 1) линий по 2 вершины
      expect(grid.getTotalVertices()).toBe(2 * LINES_PER_AXIS * 2);

      const positions = grid.getVerticesData("position");
      expect(positions).not.toBeNull();
      for (let i = 0; i < positions!.length; i += 3) {
        expect(positions![i + 1]).toBe(0.1); // высота над поверхностью
        expect(positions![i]).toBeGreaterThanOrEqual(0);
        expect(positions![i]).toBeLessThanOrEqual(WORLD_SIZE);
        expect(positions![i + 2]).toBeGreaterThanOrEqual(0);
        expect(positions![i + 2]).toBeLessThanOrEqual(WORLD_SIZE);
      }

      // Цвета заданы для всех вершин
      const colors = grid.getVerticesData("color");
      expect(colors).not.toBeNull();
      expect(colors!.length).toBe(grid.getTotalVertices() * 4);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});