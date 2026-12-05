import { Color4 } from "@babylonjs/core/Maths/math.color";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_SIZE, WORLD_SIZE } from "../config";

export const GRID_NAME = "debugGrid";

/** Шаг тонких линий сетки, единиц мира. */
const MINOR_STEP = 10;

/** Высота сетки над поверхностью — чтобы не было z-fighting. */
const GRID_Y = 0.1;

const MINOR_COLOR = new Color4(0.45, 0.55, 0.45, 0.3);
const MAJOR_COLOR = new Color4(0.65, 0.8, 0.65, 0.75);

/**
 * Отладочная сетка поверх мира: тонкие линии каждые MINOR_STEP единиц,
 * яркие — границы чанков (каждые CHUNK_SIZE).
 * Временная мера до появления настоящих тайлов (этап 5).
 */
export function createDebugGrid(scene: Scene): LinesMesh {
  const lines: Vector3[][] = [];
  const colors: Color4[][] = [];

  for (let v = 0; v <= WORLD_SIZE; v += MINOR_STEP) {
    const color = v % CHUNK_SIZE === 0 ? MAJOR_COLOR : MINOR_COLOR;
    lines.push([new Vector3(v, GRID_Y, 0), new Vector3(v, GRID_Y, WORLD_SIZE)]);
    colors.push([color, color]);
    lines.push([new Vector3(0, GRID_Y, v), new Vector3(WORLD_SIZE, GRID_Y, v)]);
    colors.push([color, color]);
  }

  const grid = MeshBuilder.CreateLineSystem(GRID_NAME, { lines, colors, useVertexAlpha: true }, scene);
  grid.isPickable = false;
  return grid;
}