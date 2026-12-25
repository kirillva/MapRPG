import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_SIZE, MAP_SEED, TILE_SIZE, TILES_PER_CHUNK_SIDE } from "../config";
import { groundColorAt } from "../map/groundField";
import type { TileChunk } from "../tiles/chunk";

export const CHUNK_MESH_PREFIX = "chunk_";

/** Мировая бесшовная текстура-деталь поверхности (пиксель-арт 512×512). */
export const GROUND_DETAIL_URL = "ground-detail.png";

/** Сколько тайлов мира приходится на один повтор текстуры-детали. */
export const GROUND_DETAIL_SPAN = 32;

/** Имя меша чанка — оно же ключ в ChunkManager. */
export function chunkMeshName(row: number, col: number): string {
  return `${CHUNK_MESH_PREFIX}${row}_${col}`;
}

/**
 * Высота квадов чанка: чуть выше поверхности (y=0), чтобы не было
 * z-fighting с ground, и ниже отладочной сетки (y=0.1).
 */
const CHUNK_Y = 0.05;

/**
 * Ожидаемый объём геометрии меша чанка в байтах:
 * вершины (position 12 + normal 12 + color 16 + uv 8) + индексы (4 байта).
 * Детерминированная формула-детектор утечек: факт должен совпадать побайтово.
 */
export const CHUNK_GEOMETRY_BYTES =
  TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE * 4 * (12 + 12 + 16 + 8) +
  TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE * 6 * 4;

/**
 * Один unlit-материал на все мешы чанков: нейтральная бесшовная
 * текстура-деталь идёт в emissive (света в сцене нет), сэмплинг NEAREST —
 * чёткие пиксели, world-repeat (WRAP) — без швов на границах чанков/тайлов;
 * цвет вершин работает как tint-множитель поверх текстуры.
 * `withTexture = false` — для тестов и бенчмарка, где текстура не нужна.
 */
export function createChunkMaterial(scene: Scene, withTexture = true): StandardMaterial {
  const material = new StandardMaterial("chunkMaterial", scene);
  material.disableLighting = true;
  material.specularColor = Color3.Black();
  material.emissiveColor = Color3.Black();
  if (withTexture) {
    const texture = new Texture(GROUND_DETAIL_URL, scene, {
      noMipmap: true,
      samplingMode: Texture.NEAREST_SAMPLINGMODE,
    });
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    material.emissiveTexture = texture;
  }
  return material;
}

/**
 * Собирает меш чанка: на каждый тайл — 4 вершины и 2 треугольника.
 * Цвета вершин берутся из гладкого мирового поля (groundColorAt) в углах
 * сетки чанка: общие углы соседних тайлов совпадают по цвету, поэтому
 * градиенты тянутся через границы тайлов без видимой сетки.
 * UV — мировые координаты / GROUND_DETAIL_SPAN: одна бесшовная текстура
 * повторяется сквозь границы тайлов и чанков (без сетки и швов).
 * Чанк 100×100 = 40 000 вершин / 60 000 индексов — один draw call на чанк.
 *
 * Порядок обхода вершин воспроизводит CreateGroundVertexData,
 * поэтому лица видны при взгляде сверху.
 */
/** Подшаги сборки чанка (по половине строк), чтобы не блокировать кадр. */
function* buildChunkMeshSteps(
  chunk: TileChunk,
  row: number,
  col: number,
  scene: Scene,
  material: StandardMaterial,
): Generator<void, Mesh, void> {
  const width = chunk.width;
  const height = chunk.height;
  const tileCount = width * height;

  const positions = new Float32Array(tileCount * 4 * 3);
  const normals = new Float32Array(tileCount * 4 * 3);
  const colors = new Float32Array(tileCount * 4 * 4);
  const uvs = new Float32Array(tileCount * 4 * 2);
  const indices = new Uint32Array(tileCount * 6);

  const originX = col * CHUNK_SIZE;
  const originZ = row * CHUNK_SIZE;

  // Цвета в узлах сетки чанка (width+1 × height+1) — гладкое поле.
  const gridW = width + 1;
  const gridColors = new Float32Array(gridW * (height + 1) * 3);
  const colorSlice = Math.max(1, Math.ceil((height + 1) / 3));
  for (let start = 0; start <= height; start += colorSlice) {
    const end = Math.min(height + 1, start + colorSlice);
    for (let gz = start; gz < end; gz++) {
      for (let gx = 0; gx <= width; gx++) {
        const c = groundColorAt(
          MAP_SEED,
          originX + gx * TILE_SIZE,
          originZ + gz * TILE_SIZE,
        );
        const gi = (gz * gridW + gx) * 3;
        gridColors[gi] = c[0];
        gridColors[gi + 1] = c[1];
        gridColors[gi + 2] = c[2];
      }
    }
    yield;
  }

  let p = 0; // курсор positions (float-смещения)
  let vi = 0; // курсор индекса вершины
  let c = 0; // курсор colors (float-смещения)
  let uv = 0; // курсор uvs (float-смещения)
  let i = 0; // курсор indices

  const tileSlice = Math.max(1, Math.ceil(height / 2));
  for (let rowStart = 0; rowStart < height; rowStart += tileSlice) {
    const rowEnd = Math.min(height, rowStart + tileSlice);
    for (let tileRow = rowStart; tileRow < rowEnd; tileRow++) {
      for (let tileCol = 0; tileCol < width; tileCol++) {
        const x0 = originX + tileCol * TILE_SIZE;
        const x1 = x0 + TILE_SIZE;
        const z0 = originZ + tileRow * TILE_SIZE;
        const z1 = z0 + TILE_SIZE;
        const pb = p; // float-смещение первой вершины тайла
        const vb = vi; // индекс первой вершины тайла

        // v0 (x0,z0), v1 (x1,z0), v2 (x1,z1), v3 (x0,z1); y = CHUNK_Y
        positions[pb] = x0;
        positions[pb + 1] = CHUNK_Y;
        positions[pb + 2] = z0;
        positions[pb + 3] = x1;
        positions[pb + 4] = CHUNK_Y;
        positions[pb + 5] = z0;
        positions[pb + 6] = x1;
        positions[pb + 7] = CHUNK_Y;
        positions[pb + 8] = z1;
        positions[pb + 9] = x0;
        positions[pb + 10] = CHUNK_Y;
        positions[pb + 11] = z1;
        p += 12;

        // углы тайла в сетке цветов: v0=gx,gz; v1=gx+1,gz; v2=gx+1,gz+1; v3=gx,gz+1
        const g00 = (tileRow * gridW + tileCol) * 3;
        const g10 = g00 + 3;
        const g01 = g00 + gridW * 3;
        const g11 = g01 + 3;
        const g0 = vi * 3;
        // 4 вершины: TL/TR/BR/BL в порядке v0..v3
        for (let k = 0; k < 4; k++) {
          const gi = k === 0 ? g00 : k === 1 ? g10 : k === 2 ? g11 : g01;
          normals[g0 + k * 3 + 1] = 1;
          colors[c] = gridColors[gi];
          colors[c + 1] = gridColors[gi + 1];
          colors[c + 2] = gridColors[gi + 2];
          colors[c + 3] = 1;
          c += 4;
        }
        // v0(u0,v0) v1(u1,v0) v2(u1,v1) v3(u0,v1) — UV в мировых тайлах
        const u0 = x0 / GROUND_DETAIL_SPAN;
        const u1 = x1 / GROUND_DETAIL_SPAN;
        const v0 = z0 / GROUND_DETAIL_SPAN;
        const v1 = z1 / GROUND_DETAIL_SPAN;
        uvs[uv] = u0;
        uvs[uv + 1] = v0;
        uvs[uv + 2] = u1;
        uvs[uv + 3] = v0;
        uvs[uv + 4] = u1;
        uvs[uv + 5] = v1;
        uvs[uv + 6] = u0;
        uvs[uv + 7] = v1;
        uv += 8;
        vi += 4;

        // Winding, видимый сверху в left-handed-системе Babylon
        // (аналогично CreateGroundVertexData): [v1,v2,v3] + [v0,v1,v3]
        indices[i] = vb + 1;
        indices[i + 1] = vb + 2;
        indices[i + 2] = vb + 3;
        indices[i + 3] = vb;
        indices[i + 4] = vb + 1;
        indices[i + 5] = vb + 3;
        i += 6;
      }
    }
    yield;
  }

  const mesh = new Mesh(chunkMeshName(row, col), scene);
  const vertexData = new VertexData();
  vertexData.positions = positions;
  vertexData.normals = normals;
  vertexData.colors = colors;
  vertexData.uvs = uvs;
  vertexData.indices = indices;
  vertexData.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}

/**
 * Синхронная сборка (тесты/бенчмарк/прямые вызовы).
 */
export function buildChunkMesh(
  chunk: TileChunk,
  row: number,
  col: number,
  scene: Scene,
  material: StandardMaterial,
): Mesh {
  const it = buildChunkMeshSteps(chunk, row, col, scene, material);
  let step = it.next();
  while (!step.done) step = it.next();
  return step.value;
}

/**
 * Кооперативная сборка для рантайма: между половинами строк управление
 * отдаётся планировщику (rAF), поэтому один чанк не даёт фриз >8 мс.
 * `buildMs` — чистое время CPU-работы по слайсам, без ожидания кадров.
 */
export async function buildChunkMeshAsync(
  chunk: TileChunk,
  row: number,
  col: number,
  scene: Scene,
  material: StandardMaterial,
  schedule: () => Promise<void>,
): Promise<{ mesh: Mesh; buildMs: number }> {
  const it = buildChunkMeshSteps(chunk, row, col, scene, material);
  const t0 = performance.now();
  let step = it.next();
  let buildMs = performance.now() - t0;
  while (!step.done) {
    await schedule();
    const t = performance.now();
    step = it.next();
    buildMs += performance.now() - t;
  }
  return { mesh: step.value, buildMs };
}
