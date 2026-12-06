/**
 * Отладочная подсветка: клетки, занятые зонами персонажей (9 клеток у
 * каждого), полупрозрачным красным квадратом поверх земли. Переключается
 * клавишей B; перестраивается под игроком, пока видима.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { CharacterWorld } from "./CharacterWorld";

const DEBUG_Y = 0.12;

export class BlockedCellsDebug {
  readonly mesh: Mesh;

  constructor(scene: Scene) {
    this.mesh = new Mesh("blockedCellsDebug", scene);
    const material = new StandardMaterial("blockedCellsDebugMaterial", scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#ff2222");
    material.alpha = 0.35;
    material.backFaceCulling = false;
    // подсветка в группе 0; персонажи — в группе 1: рисуются поверх
    // (прозрачная сортировка по расстоянию порядок гонит)
    this.mesh.renderingGroupId = 0;
    this.mesh.material = material;
    this.mesh.position.y = DEBUG_Y;
    this.mesh.isPickable = false;
    this.mesh.isVisible = false;
  }

  /** Перестроить квады занятых клеток вокруг (centerCol, centerRow). */
  update(world: CharacterWorld, centerCol: number, centerRow: number, halfSpan: number): void {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let col = centerCol - halfSpan; col <= centerCol + halfSpan; col++) {
      for (let row = centerRow - halfSpan; row <= centerRow + halfSpan; row++) {
        if (!world.isOccupied(col, row)) continue;
        const base = positions.length / 3;
        positions.push(col, 0, row, col + 1, 0, row, col + 1, 0, row + 1, col, 0, row + 1);
        for (let v = 0; v < 4; v++) normals.push(0, 1, 0);
        for (let v = 0; v < 4; v++) uvs.push(0, 0);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }

    const data = new VertexData();
    data.positions = new Float32Array(positions);
    data.normals = new Float32Array(normals);
    data.uvs = new Float32Array(uvs);
    data.indices = new Uint32Array(indices);
    data.applyToMesh(this.mesh);
  }

  setEnabled(enabled: boolean): void {
    this.mesh.isVisible = enabled;
  }

  get visible(): boolean {
    return this.mesh.isVisible;
  }
}
