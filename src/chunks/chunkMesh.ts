import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { CHUNK_SIZE, TILE_SIZE, TILES_PER_CHUNK_SIDE } from "../config";
import type { TileChunk } from "../tiles/chunk";
import { TILE_TYPES } from "../tiles/palette";

export const CHUNK_MESH_PREFIX = "chunk_";

/** Имя меша чанка — оно же ключ в ChunkManager. */
export function chunkMeshName(row: number, col: number): string {
  return `${CHUNK_MESH_PREFIX}${row}_${col}`;
}

/** Цвета палитры в виде Color3, индексируются ID тайла. */
const TILE_COLORS: readonly Color3[] = TILE_TYPES.map((type) => Color3.FromHexString(type.color));

/**
 * Высота квадов чанка: чуть выше поверхности (y=0), чтобы не было
 * z-fighting с ground, и ниже отладочной сетки (y=0.1).
 */
const CHUNK_Y = 0.05;

/**
 * Ожидаемый объём геометрии меша чанка в байтах:
 * вершины (position 12 + normal 12 + color 16) + индексы (4 байта).
 * Детерминированная формула-детектор утечек: факт должен совпадать побайтово.
 */
export const CHUNK_GEOMETRY_BYTES =
  TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE * 4 * (12 + 12 + 16) +
  TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE * 6 * 4;

/**
 * Один unlit-материал на все мешы чанков: цвет тайлов несут vertex colors.
 * В шейдере (default.fragment) finalDiffuse = clamp(diffuseBase·diffuseColor +
 * emissiveColor + ambient)·baseColor, а baseColor уже умножён на vColor;
 * при emissive=белый, свете в сцене нет и diffuse-альбедо белом —
 * на выходе ровно цвет вершины.
 */
export function createChunkMaterial(scene: Scene): StandardMaterial {
  const material = new StandardMaterial("chunkMaterial", scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.White();
  material.specularColor = Color3.Black();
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
  const indices = new Uint32Array(tileCount * 6);

  const originX = col * CHUNK_SIZE;
  const originZ = row * CHUNK_SIZE;

  let p = 0; // курсор positions (float-смещения)
  let vi = 0; // курсор индекса вершины
  let c = 0; // курсор colors (float-смещения)
  let i = 0; // курсор indices

  for (let tileRow = 0; tileRow < height; tileRow++) {
    for (let tileCol = 0; tileCol < width; tileCol++) {
      const color = TILE_COLORS[chunk.tiles[tileRow * width + tileCol]];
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
        colors[c] = color.r;
        colors[c + 1] = color.g;
        colors[c + 2] = color.b;
        colors[c + 3] = 1;
        c += 4;
      }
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
  vertexData.indices = indices;
  vertexData.applyToMesh(mesh);
  mesh.material = material;
  mesh.isPickable = false;
  return mesh;
}