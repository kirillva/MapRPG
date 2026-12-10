import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_SIZE, TILE_SIZE, TILES_PER_CHUNK_SIDE } from "../config";
import type { TileChunk } from "../tiles/chunk";
import { TILESET_URL, tilesetCell, tilesetCellRect } from "../tiles/tileset";

export const CHUNK_MESH_PREFIX = "chunk_";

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
 * Детерминированный per-tile tint: множитель цвета вершин в [0.96, 1.0].
 * Лёгкий разброс поверх текстур; структуру ландшафта дают поля value-noise
 * (семьи оттенков), поэтому tint держим почти незаметным.
 */
function tileTint(tileRow: number, tileCol: number): { r: number; g: number; b: number } {
  let h = (Math.imul(tileRow + 1, 73856093) ^ Math.imul(tileCol + 1, 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2545f491) >>> 0;
  h = (Math.imul(h ^ (h >>> 13), 0x32654961) ^ 0x9e3779b9) >>> 0;
  const span = 0.04;
  return {
    r: 1 - span + ((h & 0x3ff) / 0x3ff) * span,
    g: 1 - span + (((h >>> 10) & 0x3ff) / 0x3ff) * span,
    b: 1 - span + (((h >>> 20) & 0x3ff) / 0x3ff) * span,
  };
}

/**
 * Один unlit-материал на все мешы чанков: текстура тайлсета идёт в emissive
 * (света в сцене нет), сэмплинг NEAREST — чёткие пиксели; цвет вершин
 * работает как tint-множитель поверх текстуры.
 * `withTexture = false` — для тестов и бенчмарка, где текстура не нужна.
 */
export function createChunkMaterial(scene: Scene, withTexture = true): StandardMaterial {
  const material = new StandardMaterial("chunkMaterial", scene);
  material.disableLighting = true;
  material.specularColor = Color3.Black();
  material.emissiveColor = Color3.Black();
  if (withTexture) {
    const texture = new Texture(TILESET_URL, scene, {
      noMipmap: true,
      samplingMode: Texture.NEAREST_SAMPLINGMODE,
    });
    material.emissiveTexture = texture;
  }
  return material;
}

/**
 * Собирает меш чанка: на каждый тайл — 4 вершины и 2 треугольника,
 * цвет вершин из палитры. Чанк 100×100 = 40 000 вершин / 60 000 индексов —
 * один draw call на чанк.
 *
 * Порядок обхода вершин воспроизводит CreateGroundVertexData,
 * поэтому лица видны при взгляде сверху.
 */
export function buildChunkMesh(
  chunk: TileChunk,
  row: number,
  col: number,
  scene: Scene,
  material: StandardMaterial,
): Mesh {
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

  let p = 0; // курсор positions (float-смещения)
  let vi = 0; // курсор индекса вершины
  let c = 0; // курсор colors (float-смещения)
  let uv = 0; // курсор uvs (float-смещения)
  let i = 0; // курсор indices

  for (let tileRow = 0; tileRow < height; tileRow++) {
    for (let tileCol = 0; tileCol < width; tileCol++) {
      const typeId = chunk.tiles[tileRow * width + tileCol];
      const tint = tileTint(tileRow, tileCol);
      const rect = tilesetCellRect(tilesetCell(typeId));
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

      for (let k = 0; k < 4; k++) {
        normals[(vi + k) * 3 + 1] = 1;
        colors[c] = tint.r;
        colors[c + 1] = tint.g;
        colors[c + 2] = tint.b;
        colors[c + 3] = 1;
        c += 4;
      }
      // v0(u0,v0) v1(u1,v0) v2(u1,v1) v3(u0,v1)
      uvs[uv] = rect.u0;
      uvs[uv + 1] = rect.v0;
      uvs[uv + 2] = rect.u1;
      uvs[uv + 3] = rect.v0;
      uvs[uv + 4] = rect.u1;
      uvs[uv + 5] = rect.v1;
      uvs[uv + 6] = rect.u0;
      uvs[uv + 7] = rect.v1;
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