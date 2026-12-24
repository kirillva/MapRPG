/**
 * Отладочная шкала здоровья над головой персонажа: тёмная подложка +
 * цветная полоса (ширина = hp/maxHp; цвет по остатку: зелёный → жёлтый →
 * красный). Перерисовывается по изменению состояния (версия), не каждый
 * кадр; позиция — РЫВОК по логической клетке (как контур футпринта).
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_FOOTPRINT, PLAYER_SPRITE_SIZE } from "../player";
import type { Character } from "./character";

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

interface QuadBatch {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const emptyBatch = (): QuadBatch => ({ positions: [], normals: [], uvs: [], indices: [] });

/** Квад в XZ-плоскости (y = 0; высота задаёт mesh.position.y). */
function addQuad(batch: QuadBatch, x0: number, z0: number, x1: number, z1: number): void {
  const base = batch.positions.length / 3;
  batch.positions.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
  for (let v = 0; v < 4; v++) {
    batch.normals.push(0, 1, 0);
    batch.uvs.push(0, 0);
  }
  batch.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function makeMesh(scene: Scene, name: string, color: string, alpha: number, alphaIndex: number): Mesh {
  const mesh = new Mesh(name, scene);
  const material = new StandardMaterial(`${name}Material`, scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString(color);
  material.alpha = alpha;
  material.backFaceCulling = false;
  // порядок прозрачных слоёв: подложка (0) рисуется раньше полосы (1),
  // иначе прозрачная подложка поверх перекрывает полосу
  mesh.alphaIndex = alphaIndex;
  mesh.material = material;
  mesh.position.y = BAR_Y;
  mesh.isPickable = false;
  mesh.renderingGroupId = 1; // поверх отладочных подсветок (группа 0)
  mesh.isVisible = false;
  return mesh;
}

export class HealthBarDebug {
  readonly bg: Mesh;
  readonly fillHigh: Mesh;
  readonly fillMid: Mesh;
  readonly fillLow: Mesh;
  private enabled = false;

  constructor(scene: Scene, name = "healthBar") {
    this.bg = makeMesh(scene, `${name}Bg`, BG_COLOR, 0.8, 0);
    this.fillHigh = makeMesh(scene, `${name}High`, FILL_HIGH, 0.95, 1);
    this.fillMid = makeMesh(scene, `${name}Mid`, FILL_MID, 0.95, 1);
    this.fillLow = makeMesh(scene, `${name}Low`, FILL_LOW, 0.95, 1);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const mesh of this.meshes()) {
      mesh.isVisible = enabled && mesh.getTotalVertices() > 0;
    }
  }

  get visible(): boolean {
    return this.enabled;
  }

  /**
   * Перерисовать шкалы по персонажам; мёртвые пропускаются.
   * visualPosition — необязательная функция визуальной позиции
   * (твинящийся меш): тогда шкала едет плавно вместе со спрайтом.
   */
  update(
    characters: readonly Character[],
    visualPosition?: (character: Character) => { x: number; z: number },
  ): void {
    const bg = emptyBatch();
    const high = emptyBatch();
    const mid = emptyBatch();
    const low = emptyBatch();
    for (const character of characters) {
      if (!character.alive) continue;
      const { hp, maxHp } = character.stats;
      const fraction = Math.max(0, Math.min(1, hp / maxHp));
      // по центру футпринта по X; над головой — над верхом спрайта
      // (спрайт выше футпринта и уходит вверх за его пределы)
      const pos = visualPosition
        ? visualPosition(character)
        : { x: character.col, z: character.row };
      const x0 = pos.x + (PLAYER_FOOTPRINT - BAR_WIDTH) / 2;
      const z0 = pos.z + PLAYER_SPRITE_SIZE + BAR_GAP;
      addQuad(bg, x0, z0, x0 + BAR_WIDTH, z0 + BAR_HEIGHT);
      const width = BAR_WIDTH * fraction;
      if (width <= 0) continue;
      const batch = fraction > 0.5 ? high : fraction > 0.25 ? mid : low;
      addQuad(batch, x0, z0, x0 + width, z0 + BAR_HEIGHT);
    }
    this.draw(this.bg, bg);
    this.draw(this.fillHigh, high);
    this.draw(this.fillMid, mid);
    this.draw(this.fillLow, low);
  }

  private draw(mesh: Mesh, batch: QuadBatch): void {
    if (batch.positions.length === 0) {
      mesh.isVisible = false;
      return;
    }
    const data = new VertexData();
    data.positions = new Float32Array(batch.positions);
    data.normals = new Float32Array(batch.normals);
    data.uvs = new Float32Array(batch.uvs);
    data.indices = new Uint32Array(batch.indices);
    data.applyToMesh(mesh);
    mesh.isVisible = this.enabled;
  }

  private meshes(): Mesh[] {
    return [this.bg, this.fillHigh, this.fillMid, this.fillLow];
  }
}