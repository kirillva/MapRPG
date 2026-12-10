/**
 * Маркеры сторон на карте: цветное кольцо вокруг основания персонажа
 * (отладка, общий флаг O). Цвет кольца — из реестра сторон (factions.ts);
 * перерисовка по версии состояния, не каждый кадр. Кольцо — деколь у ног
 * (выше спрайта по y), торс его не перекрывает.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { FACTIONS, type FactionId } from "../factions";
import type { Character } from "./character";

/** Высота кольца: над спрайтом (PLAYER_Y = 0.15) — деколь у ног, чтобы
 *  торс его не перекрывал. */
const RING_Y = 0.16;
/** Сегментов в кольце (гладкость окружности из квадов). */
const SEGMENTS = 24;
/** Радиусы кольца вокруг ОСНОВАНИЯ (нижняя средняя клетка футпринта):
 *  компактное кольцо, тонкая полоса. */
const R_IN = 0.7;
const R_OUT = 0.95;

interface QuadBatch {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const emptyBatch = (): QuadBatch => ({ positions: [], normals: [], uvs: [], indices: [] });

/** Кольцо в XZ-плоскости вокруг центра футпринта (cx, cz). */
function addRing(batch: QuadBatch, cx: number, cz: number): void {
  for (let i = 0; i < SEGMENTS; i++) {
    const a0 = (i / SEGMENTS) * Math.PI * 2;
    const a1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
    const base = batch.positions.length / 3;
    batch.positions.push(
      cx + R_IN * Math.cos(a0), 0, cz + R_IN * Math.sin(a0),
      cx + R_OUT * Math.cos(a0), 0, cz + R_OUT * Math.sin(a0),
      cx + R_OUT * Math.cos(a1), 0, cz + R_OUT * Math.sin(a1),
      cx + R_IN * Math.cos(a1), 0, cz + R_IN * Math.sin(a1),
    );
    for (let v = 0; v < 4; v++) {
      batch.normals.push(0, 1, 0);
      batch.uvs.push(0, 0);
    }
    batch.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

export class FactionRings {
  private meshes = new Map<FactionId, Mesh>();
  private enabled = false;

  constructor(scene: Scene, name = "factionRings") {
    for (const def of Object.values(FACTIONS)) {
      const mesh = new Mesh(`${name}-${def.id}`, scene);
      const material = new StandardMaterial(`${name}-${def.id}-material`, scene);
      material.disableLighting = true;
      material.emissiveColor = Color3.FromHexString(def.color);
      material.alpha = 0.6;
      material.backFaceCulling = false;
      mesh.material = material;
      mesh.position.y = RING_Y;
      mesh.isPickable = false;
      mesh.renderingGroupId = 0; // группа не важна: ring выше спрайта по y,
      // depth-тест рисует его поверх торса (деколь у ног)
      mesh.isVisible = false;
      this.meshes.set(def.id, mesh);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const mesh of this.meshes.values()) {
      mesh.isVisible = enabled && mesh.getTotalVertices() > 0;
    }
  }

  get visible(): boolean {
    return this.enabled;
  }

  /** Перерисовать кольца по живым персонажам; мёртвые пропускаются. */
  update(characters: readonly Character[]): void {
    const batches = new Map<FactionId, QuadBatch>();
    for (const id of this.meshes.keys()) batches.set(id, emptyBatch());
    for (const character of characters) {
      if (!character.alive) continue;
      const batch = batches.get(character.faction);
      if (!batch) continue;
      // основание персонажа: центр нижней средней клетки футпринта 3×3
      // (row+ = вверх экрана, низ = row)
      addRing(batch, character.col + 1.5, character.row + 0.5);
    }
    for (const [id, mesh] of this.meshes) {
      const batch = batches.get(id);
      if (!batch || batch.positions.length === 0) {
        mesh.isVisible = false;
        continue;
      }
      const data = new VertexData();
      data.positions = new Float32Array(batch.positions);
      data.normals = new Float32Array(batch.normals);
      data.uvs = new Float32Array(batch.uvs);
      data.indices = new Uint32Array(batch.indices);
      data.applyToMesh(mesh);
      mesh.isVisible = this.enabled;
    }
  }

  /** Меш стороны (для тестов/отладки). */
  meshOf(id: FactionId): Mesh | undefined {
    return this.meshes.get(id);
  }
}