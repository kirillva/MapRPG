/**
 * Отладочная подсветка: клетки, занятые зонами персонажей (9 клеток у
 * каждого), полупрозрачным красным квадратом поверх земли. Геометрия —
 * переиспользуемый динамический буфер (DynamicQuads): обновляются только
 * позиции, без пересоздания GPU-буферов каждый кадр.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_FOOTPRINT } from "../player";
import { DynamicQuads } from "../../debug/dynamicQuads";
import type { Character } from "./character";
import type { CharacterView } from "./characterView";

/** Персонаж и его визуальное представление (для плавной позиции зоны). */
export interface BlockedDebugActor {
  character: Character;
  view: CharacterView;
}

const DEBUG_Y = 0.12;

export class BlockedCellsDebug {
  readonly mesh: Mesh;
  private readonly quads: DynamicQuads;
  private enabled = false;

  constructor(scene: Scene) {
    this.quads = new DynamicQuads(scene, "blockedCellsDebug", 128);
    this.mesh = this.quads.mesh;
    const material = new StandardMaterial("blockedCellsDebugMaterial", scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#ff2222");
    material.alpha = 0.35;
    material.backFaceCulling = false;
    // подсветка в группе 0; персонажи — в группе 1: рисуются поверх
    this.mesh.renderingGroupId = 0;
    this.mesh.material = material;
    this.mesh.position.y = DEBUG_Y;
  }

  /**
   * Перестроить квады зон 3×3 по ВИЗУАЛЬНЫМ (твинящимся) позициям
   * персонажей вокруг (centerX, centerZ), чтобы подсветка ехала вместе
   * со спрайтами, а не прыгала по логическим клеткам.
   */
  update(
    actors: readonly BlockedDebugActor[],
    centerX: number,
    centerZ: number,
    halfSpan: number,
  ): void {
    const q = this.quads;
    q.begin();
    const f = PLAYER_FOOTPRINT;
    const reach = halfSpan + f;
    for (const { character, view } of actors) {
      if (!character.alive) continue;
      const x = view.x;
      const z = view.z;
      if (Math.abs(x - centerX) > reach || Math.abs(z - centerZ) > reach) continue;
      q.add(x, z, x + f, z + f);
    }
    q.commit(this.enabled);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.quads.setEnabled(enabled);
  }

  get visible(): boolean {
    return this.mesh.isVisible;
  }
}
