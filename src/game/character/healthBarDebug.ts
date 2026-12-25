/**
 * Отладочная шкала здоровья над головой персонажа: тёмная подложка +
 * цветная полоса (ширина = hp/maxHp; цвет по остатку: зелёный → жёлтый →
 * красный). Геометрия — переиспользуемые динамические буферы (DynamicQuads),
 * каждый кадр обновляются только позиции; следует за твином спрайта.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_FOOTPRINT, PLAYER_SPRITE_SIZE } from "../player";
import type { Character } from "./character";
import { DynamicQuads } from "../../debug/dynamicQuads";

/** Ширина шкалы в тайлах. */
export const BAR_WIDTH = 2;
/** Высота шкалы в тайлах. */
const BAR_HEIGHT = 0.3;
/** Зазор между верхом спрайта и шкалой. */
const BAR_GAP = 0.25;
/** Высота шкалы над спрайтом (PLAYER_Y = 0.15). */
const BAR_Y = 0.2;

/** Цвета полос по остатку HP: >0.5 зелёный, >0.25 жёлтый, иначе красный. */
const FILL_HIGH = "#6abe30";
const FILL_MID = "#ffcc00";
const FILL_LOW = "#ff4040";
const BG_COLOR = "#241a12";

type BarKind = "bg" | "high" | "mid" | "low";

function makeQuads(
  scene: Scene,
  name: string,
  color: string,
  alpha: number,
  alphaIndex: number,
): DynamicQuads {
  const quads = new DynamicQuads(scene, name, 128);
  const material = new StandardMaterial(`${name}Material`, scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString(color);
  material.alpha = alpha;
  material.backFaceCulling = false;
  // порядок прозрачных слоёв: подложка (0) рисуется раньше полосы (1)
  quads.mesh.alphaIndex = alphaIndex;
  quads.mesh.material = material;
  quads.mesh.position.y = BAR_Y;
  quads.mesh.renderingGroupId = 1;
  return quads;
}

export class HealthBarDebug {
  readonly bg: Mesh;
  readonly fillHigh: Mesh;
  readonly fillMid: Mesh;
  readonly fillLow: Mesh;
  private readonly groups: Record<BarKind, DynamicQuads>;
  private enabled = false;

  constructor(scene: Scene, name = "healthBar") {
    this.groups = {
      bg: makeQuads(scene, `${name}Bg`, BG_COLOR, 0.8, 0),
      high: makeQuads(scene, `${name}High`, FILL_HIGH, 0.95, 1),
      mid: makeQuads(scene, `${name}Mid`, FILL_MID, 0.95, 1),
      low: makeQuads(scene, `${name}Low`, FILL_LOW, 0.95, 1),
    };
    this.bg = this.groups.bg.mesh;
    this.fillHigh = this.groups.high.mesh;
    this.fillMid = this.groups.mid.mesh;
    this.fillLow = this.groups.low.mesh;
  }

  /** Число активных квадов в последней отрисовке (для тестов/отладки). */
  activeQuads(kind: BarKind): number {
    return this.groups[kind].activeCount;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const group of Object.values(this.groups)) group.setEnabled(enabled);
  }

  get visible(): boolean {
    return this.enabled;
  }

  /**
   * Перерисовать шкалы по персонажам; мёртвые пропускаются.
   * visualPosition — необязательная функция визуальной позиции
   * (твинящийся спрайт): тогда шкала едет плавно вместе со спрайтом.
   */
  update(
    characters: readonly Character[],
    visualPosition?: (character: Character) => { x: number; z: number },
  ): void {
    const { bg, high, mid, low } = this.groups;
    bg.begin();
    high.begin();
    mid.begin();
    low.begin();
    for (const character of characters) {
      if (!character.alive) continue;
      const { hp, maxHp } = character.stats;
      const fraction = Math.max(0, Math.min(1, hp / maxHp));
      // по центру футпринта по X; над головой — над верхом спрайта
      const pos = visualPosition
        ? visualPosition(character)
        : { x: character.col, z: character.row };
      const x0 = pos.x + (PLAYER_FOOTPRINT - BAR_WIDTH) / 2;
      const z0 = pos.z + PLAYER_SPRITE_SIZE + BAR_GAP;
      bg.add(x0, z0, x0 + BAR_WIDTH, z0 + BAR_HEIGHT);
      const width = BAR_WIDTH * fraction;
      if (width <= 0) continue;
      const batch = fraction > 0.5 ? high : fraction > 0.25 ? mid : low;
      batch.add(x0, z0, x0 + width, z0 + BAR_HEIGHT);
    }
    bg.commit(this.enabled);
    high.commit(this.enabled);
    mid.commit(this.enabled);
    low.commit(this.enabled);
  }
}
