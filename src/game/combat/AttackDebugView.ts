/**
 * Отладочная подсветка клеток атаки: прозрачный голубой поверх задетых
 * паттерном клеток. Меши в группе 0 — под персонажами (группа 1).
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

const DEBUG_Y = 0.13;

export class AttackDebugView {
  readonly mesh: Mesh;
  /** Есть ли клетки в последней отрисовке. */
  private hasCells = false;

  constructor(scene: Scene, color = "#22ccff", name = "attackDebug") {
    this.mesh = new Mesh(name, scene);
    const material = new StandardMaterial(`${name}Material`, scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString(color);
    material.alpha = 0.45;
    material.backFaceCulling = false;
    this.mesh.material = material;
    this.mesh.position.y = DEBUG_Y;
    this.mesh.isPickable = false;
    this.mesh.isVisible = false;
  }

  /** Флаг видимости из debug-флагов; сам меш гасится через isVisible. */
  private enabled = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.mesh.isVisible = enabled && this.hasCells;
  }

  get visible(): boolean {
    return this.enabled;
  }

  /** Перерисовать квады по клеткам атаки. Пустой массив — скрыть меш. */
  update(cells: readonly { col: number; row: number }[]): void {
    this.hasCells = cells.length > 0;
    this.mesh.isVisible = this.enabled && this.hasCells;
    if (!this.hasCells) return;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (const { col, row } of cells) {
      const base = positions.length / 3;
      positions.push(col, 0, row, col + 1, 0, row, col + 1, 0, row + 1, col, 0, row + 1);
      for (let v = 0; v < 4; v++) normals.push(0, 1, 0);
      for (let v = 0; v < 4; v++) uvs.push(0, 0);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    const data = new VertexData();
    data.positions = new Float32Array(positions);
    data.normals = new Float32Array(normals);
    data.uvs = new Float32Array(uvs);
    data.indices = new Uint32Array(indices);
    data.applyToMesh(this.mesh);
  }
}
