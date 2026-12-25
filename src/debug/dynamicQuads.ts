/**
 * Переиспользуемый динамический буфер квадов для отладочных оверлеев:
 * GPU-буферы создаются один раз (capacity растёт при необходимости), в кадре
 * обновляются только позиции. Убирает per-frame пересоздание VertexData
 * (applyToMesh), которое давало GPU/driver-столлы при движении.
 */
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";

const INITIAL_CAPACITY = 64;

export class DynamicQuads {
  readonly mesh: Mesh;
  private capacity: number;
  private count = 0;
  private lastCount = 0;
  private positions: Float32Array;
  private lastEnabled = false;

  constructor(scene: Scene, name: string, capacity = INITIAL_CAPACITY) {
    this.capacity = Math.max(1, capacity);
    this.positions = new Float32Array(this.capacity * 4 * 3);
    this.mesh = new Mesh(name, scene);
    this.mesh.isPickable = false;
    this.mesh.isVisible = false;
    // квады двигаются в мировых координатах, а геометрия локальная у нуля —
    // без этого culling по нулевому bbox выкидывает меш из рендера
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.initBuffers();
  }

  get activeCount(): number {
    return this.count;
  }

  get isEnabled(): boolean {
    return this.lastEnabled;
  }

  /** Начать новый кадр/обновление. */
  begin(): void {
    this.count = 0;
  }

  /** Добавить квад в XZ-плоскости (y=0; высота — position.y меша). */
  add(x0: number, z0: number, x1: number, z1: number): void {
    if (this.count >= this.capacity) {
      this.grow(this.capacity * 2);
    }
    const p = this.count * 12;
    const pos = this.positions;
    pos[p] = x0;
    pos[p + 1] = 0;
    pos[p + 2] = z0;
    pos[p + 3] = x1;
    pos[p + 4] = 0;
    pos[p + 5] = z0;
    pos[p + 6] = x1;
    pos[p + 7] = 0;
    pos[p + 8] = z1;
    pos[p + 9] = x0;
    pos[p + 10] = 0;
    pos[p + 11] = z1;
    this.count++;
  }

  /** Залить изменения в GPU и обновить видимость. */
  commit(enabled: boolean): void {
    this.lastEnabled = enabled;
    if (this.count < this.lastCount) {
      const from = this.count * 12;
      const to = this.lastCount * 12;
      // погасить хвост в вырожденные квады (вершины в 0 → нулевая площадь)
      this.positions.fill(0, from, to);
    }
    if (this.count > 0 || this.lastCount > 0) {
      this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions, false, false);
    }
    this.mesh.isVisible = enabled && this.count > 0;
    this.lastCount = this.count;
  }

  /** Однострочное обновление видимости без пересборки. */
  setEnabled(enabled: boolean): void {
    this.lastEnabled = enabled;
    this.mesh.isVisible = enabled && this.lastCount > 0;
  }

  dispose(): void {
    this.mesh.dispose();
  }

  private initBuffers(): void {
    const cap = this.capacity;
    const normals = new Float32Array(cap * 4 * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    const uvs = new Float32Array(cap * 4 * 2);
    const indices = new Uint32Array(cap * 6);
    for (let q = 0; q < cap; q++) {
      const base = q * 4;
      const i = q * 6;
      indices[i] = base;
      indices[i + 1] = base + 1;
      indices[i + 2] = base + 2;
      indices[i + 3] = base;
      indices[i + 4] = base + 2;
      indices[i + 5] = base + 3;
    }
    this.mesh.setVerticesData(VertexBuffer.PositionKind, this.positions, true);
    this.mesh.setVerticesData(VertexBuffer.NormalKind, normals, true);
    this.mesh.setVerticesData(VertexBuffer.UVKind, uvs, true);
    this.mesh.setIndices(indices, cap * 4, true);
  }

  private grow(newCapacity: number): void {
    const oldPositions = this.positions;
    const oldCount = this.count;
    this.capacity = newCapacity;
    this.positions = new Float32Array(newCapacity * 4 * 3);
    this.positions.set(oldPositions.subarray(0, oldCount * 12));
    this.count = oldCount;
    this.lastCount = 0;
    this.initBuffers();
  }
}
