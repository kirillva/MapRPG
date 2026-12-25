/**
 * Отладочная подсветка клеток: прозрачный квад поверх задетых клеток.
 * Геометрия — переиспользуемый динамический буфер (DynamicQuads) без
 * пересоздания GPU-буферов на каждое обновление.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { DynamicQuads } from "../../debug/dynamicQuads";

const DEBUG_Y = 0.13;

export class AttackDebugView {
  readonly mesh: Mesh;
  private readonly quads: DynamicQuads;
  /** Есть ли клетки в последней отрисовке. */
  private hasCells = false;
  /** Флаг видимости из debug-флагов; сам меш гасится через isVisible. */
  private enabled = false;

  constructor(scene: Scene, color = "#22ccff", name = "attackDebug") {
    this.quads = new DynamicQuads(scene, name, 64);
    this.mesh = this.quads.mesh;
    const material = new StandardMaterial(`${name}Material`, scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString(color);
    material.alpha = 0.45;
    material.backFaceCulling = false;
    this.mesh.material = material;
    this.mesh.position.y = DEBUG_Y;
  }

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
    const q = this.quads;
    q.begin();
    for (const { col, row } of cells) {
      q.add(col, row, col + 1, row + 1);
    }
    q.commit(this.enabled);
  }
}
