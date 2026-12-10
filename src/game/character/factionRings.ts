/**
 * Маркеры сторон на карте: цветное кольцо вокруг основания персонажа
 * (отладка, общий флаг O). Цвет кольца — из реестра сторон (factions.ts).
 * Кольцо — деколь у ног (выше спрайта по y), торс его не перекрывает.
 * Меши колец персональные и двигаются ТЕМ ЖЕ твином, что и спрайт
 * (PLAYER_MOVE_RESPONSE), поэтому при перемещении кольцо не прыгает.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { FACTIONS, type FactionId } from "../factions";
import { PLAYER_MOVE_RESPONSE } from "../player";
import type { Character } from "./character";

/** Высота кольца: над спрайтом (PLAYER_Y = 0.15) — деколь у ног. */
const RING_Y = 0.16;
/** Сегментов в кольце (гладкость окружности из квадов). */
const SEGMENTS = 24;
/** Радиусы кольца вокруг ОСНОВАНИЯ (нижняя средняя клетка футпринта):
 *  компактное кольцо, тонкая полоса. */
const R_IN = 0.7;
const R_OUT = 0.95;

/** Геометрия кольца вокруг начала координат; общая для всех мешей. */
function buildRingGeometry(): VertexData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const a0 = (i / SEGMENTS) * Math.PI * 2;
    const a1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
    const base = positions.length / 3;
    positions.push(
      R_IN * Math.cos(a0), 0, R_IN * Math.sin(a0),
      R_OUT * Math.cos(a0), 0, R_OUT * Math.sin(a0),
      R_OUT * Math.cos(a1), 0, R_OUT * Math.sin(a1),
      R_IN * Math.cos(a1), 0, R_IN * Math.sin(a1),
    );
    for (let v = 0; v < 4; v++) {
      normals.push(0, 1, 0);
      uvs.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const data = new VertexData();
  data.positions = new Float32Array(positions);
  data.normals = new Float32Array(normals);
  data.uvs = new Float32Array(uvs);
  data.indices = new Uint32Array(indices);
  return data;
}

export class FactionRings {
  private materials = new Map<FactionId, StandardMaterial>();
  private rings = new Map<Character, Mesh>();
  private enabled = false;
  private readonly geometry: VertexData;
  private readonly scene: Scene;

  constructor(scene: Scene, name = "factionRings") {
    this.scene = scene;
    for (const def of Object.values(FACTIONS)) {
      const material = new StandardMaterial(`${name}-${def.id}-material`, scene);
      material.disableLighting = true;
      material.emissiveColor = Color3.FromHexString(def.color);
      material.alpha = 0.6;
      material.backFaceCulling = false;
      this.materials.set(def.id, material);
    }
    this.geometry = buildRingGeometry();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      for (const mesh of this.rings.values()) mesh.isVisible = false;
    }
  }

  get visible(): boolean {
    return this.enabled;
  }

  /**
   * Каждый кадр: кольцо для нового персонажа создаётся, затем позиция
   * твинится к основанию тем же blend, что и у спрайта. Мёртвые и
   * отсутствующие в ростере скрываются.
   */
  sync(characters: readonly Character[], dt: number): void {
    const present = new Set<Character>();
    const blend = Math.min(1, dt * PLAYER_MOVE_RESPONSE);
    for (const character of characters) {
      if (!character.alive) continue;
      present.add(character);
      let mesh = this.rings.get(character);
      if (!mesh) {
        mesh = new Mesh(`factionRing-${character.id}`, this.scene);
        mesh.material = this.materials.get(character.faction) ?? null;
        this.geometry.applyToMesh(mesh);
        mesh.position.y = RING_Y;
        mesh.isPickable = false;
        // группа не важна: ring выше спрайта по y, depth рисует поверх
        mesh.renderingGroupId = 0;
        // стартуем сразу у основания: без влёта из нуля
        mesh.position.x = character.col + 1.5;
        mesh.position.z = character.row + 0.5;
        this.rings.set(character, mesh);
      }
      mesh.position.x += (character.col + 1.5 - mesh.position.x) * blend;
      mesh.position.z += (character.row + 0.5 - mesh.position.z) * blend;
      mesh.isVisible = this.enabled;
    }
    for (const [character, mesh] of this.rings) {
      if (!present.has(character)) mesh.isVisible = false;
    }
  }

  /** Меш кольца персонажа (для тестов/отладки). */
  ringOf(character: Character): Mesh | undefined {
    return this.rings.get(character);
  }
}