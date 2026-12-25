/**
 * Батч всех персонажей: один меш + один общий материал + один атлас частей.
 * Квады собираются каждый кадр только для видимых персонажей (culling камерой),
 * сортируются по Z (нижний на экране — поверх), idle/walk анимация применяется
 * трансформами костей к квадам. Никаких текстур/материалов на персонажа.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Scene } from "@babylonjs/core/scene";
import {
  ATLAS_PX_PER_UNIT,
  CHAR_ATLAS_URL,
  type AtlasManifest,
} from "../../characters/atlasTypes";
import {
  emptyCharacterPose,
  writeCharacterPose,
  type CharacterPose,
} from "../../characters/characterSprite";
import type { CatalogEntry } from "../../characters/items";
import { PLAYER_FOOTPRINT, PLAYER_SPRITE_SIZE } from "../player";
import type { CharacterView } from "./characterView";

const CHARACTER_Y = 0.15;
const VIEWBOX = 64;
const SCALE = PLAYER_SPRITE_SIZE / VIEWBOX;
const SIDE_X = (PLAYER_FOOTPRINT - PLAYER_SPRITE_SIZE) / 2;
const CULL_MARGIN = 2;
/** Начальная ёмкость батча в квадах (растёт по мере надобности). */
const INITIAL_CAPACITY = 512;

export class CharacterBatch {
  private readonly manifest: AtlasManifest;
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly texture: Texture;
  private capacity = 0;
  private positions = new Float32Array(0);
  private uvs = new Float32Array(0);
  private indices = new Uint32Array(0);
  private clock = 0;
  private lastQuadCount = -1;
  private lastUvHash = -1;
  private readonly visibleViews: CharacterView[] = [];
  private readonly pose: CharacterPose = emptyCharacterPose();
  private readonly invW: number;
  private readonly invH: number;

  constructor(scene: Scene, manifest: AtlasManifest) {
    this.manifest = manifest;
    this.invW = 1 / manifest.width;
    this.invH = 1 / manifest.height;

    // Атлас 4 px/ед. viewBox (суперсэмпл 2× к экрану): билинейная фильтрация
    // сглаживает края при поворотах/анимациях, не превращая спрайт в мыло.
    this.texture = new Texture(CHAR_ATLAS_URL, scene, {
      noMipmap: true,
      samplingMode: Texture.BILINEAR_SAMPLINGMODE,
    });
    this.texture.hasAlpha = true;
    this.texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;

    this.material = new StandardMaterial("characterBatchMaterial", scene);
    this.material.disableLighting = true;
    this.material.emissiveColor = Color3.White();
    this.material.specularColor = Color3.Black();
    this.material.diffuseTexture = this.texture;
    this.material.useAlphaFromDiffuseTexture = true;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;

    this.mesh = new Mesh("characterBatch", scene);
    this.mesh.material = this.material;
    this.mesh.isPickable = false;
    this.mesh.renderingGroupId = 1;
    // сортируется раньше отладочных прозрачных оверлеев (у тех alphaIndex = MAX)
    this.mesh.alphaIndex = -100;
    this.mesh.alwaysSelectAsActiveMesh = true;

    this.ensureCapacity(INITIAL_CAPACITY);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.texture.dispose();
  }

  /** Пересобрать квады видимых персонажей и обновить GPU-буферы. */
  update(
    views: readonly CharacterView[],
    camera: TargetCamera,
    dtSeconds: number,
    catalog: Map<string, CatalogEntry>,
  ): void {
    this.clock += dtSeconds;
    const visible = this.visibleViews;
    visible.length = 0;

    const left = camera.orthoLeft;
    const right = camera.orthoRight;
    const top = camera.orthoTop;
    const bottom = camera.orthoBottom;
    const hasBounds = left !== null && right !== null && top !== null && bottom !== null;
    const camX = camera.position.x;
    const camZ = camera.position.z;
    const minX = hasBounds ? camX + left! - CULL_MARGIN : -Infinity;
    const maxX = hasBounds ? camX + right! + CULL_MARGIN : Infinity;
    // экранный верх (+Z) — orthoTop
    const minZ = hasBounds ? camZ + bottom! - CULL_MARGIN : -Infinity;
    const maxZ = hasBounds ? camZ + top! + CULL_MARGIN : Infinity;

    for (const view of views) {
      if (!view.visible) continue;
      if (hasBounds) {
        const x0 = view.x + SIDE_X;
        const x1 = x0 + PLAYER_SPRITE_SIZE;
        const z0 = view.z;
        const z1 = view.z + PLAYER_SPRITE_SIZE;
        if (x1 < minX || x0 > maxX || z1 < minZ || z0 > maxZ) continue;
      }
      visible.push(view);
    }

    // дальние (больший Z) — первыми; слои внутри персонажа уже back-to-front
    visible.sort((a, b) => b.z - a.z || a.x - b.x);

    let quads = 0;
    for (const view of visible) {
      quads += view.getSprite(this.manifest, catalog).layers.length;
    }
    this.ensureCapacity(quads);

    const { positions, uvs, indices, invW, invH, pose } = this;
    let p = 0;
    let u = 0;
    let index = 0;
    let q = 0;
    let uvHash = 0;

    for (const view of visible) {
      const sprite = view.getSprite(this.manifest, catalog);
      writeCharacterPose(sprite.rig, this.clock, view.phase, view.moving, pose);
      const baseX = view.x + SIDE_X;
      const baseZ = view.z;
      for (const layer of sprite.layers) {
        const cell = layer.cell;
        const vw = cell.w / ATLAS_PX_PER_UNIT;
        const vh = cell.h / ATLAS_PX_PER_UNIT;
        const lx = cell.vx + layer.dx;
        const ly = cell.vy + layer.dy;

        let cos = 1;
        let sin = 0;
        let pvx = 0;
        let pvy = 0;
        let tx = 0;
        let ty = 0;
        const bone = layer.bone;
        if (bone !== "static") {
          const bp = bone === "head" ? pose.head : bone === "armL" ? pose.armL : pose.armR;
          cos = Math.cos(bp.angle);
          sin = Math.sin(bp.angle);
          pvx = bp.pivot.x;
          pvy = bp.pivot.y;
          tx = bp.tx;
          ty = bp.ty;
        }

        // 4 угла в viewBox: TL, TR, BR, BL — без промежуточных объектов
        for (let corner = 0; corner < 4; corner++) {
          const qx = corner === 1 || corner === 2 ? lx + vw : lx;
          const qy = corner >= 2 ? ly + vh : ly;
          let x = qx;
          let y = qy;
          if (bone !== "static") {
            const dx = qx - pvx;
            const dy = qy - pvy;
            x = pvx + dx * cos - dy * sin + tx;
            y = pvy + dx * sin + dy * cos + ty;
          }
          positions[p++] = baseX + x * SCALE;
          positions[p++] = CHARACTER_Y;
          positions[p++] = baseZ + (1 - y / VIEWBOX) * PLAYER_SPRITE_SIZE;
        }
        const u0 = cell.x * invW;
        const u1 = (cell.x + cell.w) * invW;
        const vTop = 1 - cell.y * invH;
        const vBottom = 1 - (cell.y + cell.h) * invH;
        uvs[u++] = u0;
        uvs[u++] = vTop;
        uvs[u++] = u1;
        uvs[u++] = vTop;
        uvs[u++] = u1;
        uvs[u++] = vBottom;
        uvs[u++] = u0;
        uvs[u++] = vBottom;
        uvHash = Math.imul(uvHash ^ cell.x, 16777619) ^ cell.y;
        uvHash = Math.imul(uvHash ^ cell.w, 16777619) ^ cell.h;

        const vi = q * 4;
        indices[index++] = vi;
        indices[index++] = vi + 1;
        indices[index++] = vi + 2;
        indices[index++] = vi;
        indices[index++] = vi + 2;
        indices[index++] = vi + 3;
        q++;
      }
    }

    const countChanged = q !== this.lastQuadCount;
    if (countChanged) {
      for (let i = index; i < Math.max(0, this.lastQuadCount) * 6; i++) indices[i] = 0;
      this.lastQuadCount = q;
    }
    const uvChanged = countChanged || uvHash !== this.lastUvHash;
    if (uvChanged) this.lastUvHash = uvHash;

    this.mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false, false);
    if (uvChanged) this.mesh.updateVerticesData(VertexBuffer.UVKind, uvs, false, false);
    if (countChanged) this.mesh.updateIndices(indices, 0, false);
  }

  private ensureCapacity(quads: number): void {
    if (quads <= this.capacity) return;
    let cap = Math.max(INITIAL_CAPACITY, this.capacity || 1);
    while (cap < quads) cap *= 2;
    this.capacity = cap;
    this.positions = new Float32Array(cap * 4 * 3);
    this.uvs = new Float32Array(cap * 4 * 2);
    this.indices = new Uint32Array(cap * 6);
    const normals = new Float32Array(cap * 4 * 3);
    for (let i = 0; i < normals.length; i += 3) normals[i + 1] = 1;
    const vertices = cap * 4;
    this.mesh.setVerticesData(VertexBuffer.PositionKind, this.positions, true);
    this.mesh.setVerticesData(VertexBuffer.NormalKind, normals, true);
    this.mesh.setVerticesData(VertexBuffer.UVKind, this.uvs, true);
    this.mesh.setIndices(this.indices, vertices, true);
    this.lastQuadCount = -1;
    this.lastUvHash = -1;
  }
}
