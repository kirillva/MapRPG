import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { TILES_PER_CHUNK_SIDE } from "../config";
import { createTestEngine } from "../testUtils";
import type { TileChunk } from "../tiles/chunk";
import { TILESET_VARIANTS, tileVariantAt, tilesetCell, tilesetCellRect } from "../tiles/tileset";
import { buildChunkMesh, chunkMeshName, createChunkMaterial } from "./chunkMesh";

function chunkWith(fill: (tileRow: number, tileCol: number) => number): TileChunk {
  const tiles = new Uint8Array(TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE);
  for (let row = 0; row < TILES_PER_CHUNK_SIDE; row++) {
    for (let col = 0; col < TILES_PER_CHUNK_SIDE; col++) {
      tiles[row * TILES_PER_CHUNK_SIDE + col] = fill(row, col);
    }
  }
  return { width: TILES_PER_CHUNK_SIDE, height: TILES_PER_CHUNK_SIDE, tiles };
}

describe("chunkMeshName", () => {
  it("формирует имя чанка", () => {
    expect(chunkMeshName(0, 0)).toBe("chunk_0_0");
    expect(chunkMeshName(4, 8)).toBe("chunk_4_8");
  });
});

describe("createChunkMaterial", () => {
  it("unlit: emissive чёрный (текстура идёт в emissiveTexture), specular чёрный", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const material = createChunkMaterial(scene, false);
    try {
      expect(material.disableLighting).toBe(true);
      expect(material.emissiveColor).toEqual(Color3.Black());
      expect(material.specularColor).toEqual(Color3.Black());
      expect(material.emissiveTexture).toBeNull();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("с текстурой вешает emissiveTexture с NEAREST-сэмплингом", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const material = createChunkMaterial(scene);
    try {
      expect(material.emissiveTexture).not.toBeNull();
      expect(material.emissiveTexture!.samplingMode).toBe(Texture.NEAREST_SAMPLINGMODE);
      expect(material.emissiveTexture!.noMipmap).toBe(true);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});

describe("buildChunkMesh", () => {
  function withMesh(
    chunk: TileChunk,
    row: number,
    col: number,
    run: (mesh: ReturnType<typeof buildChunkMesh>) => void,
  ): void {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const material = createChunkMaterial(scene, false);
    const mesh = buildChunkMesh(chunk, row, col, scene, material);
    try {
      run(mesh);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  }

  it("даёт 4 вершины и 2 треугольника на тайл", () => {
    withMesh(chunkWith(() => 0), 1, 2, (mesh) => {
      expect(mesh.name).toBe("chunk_1_2");
      expect(mesh.getTotalVertices()).toBe(4 * TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE);
      expect(mesh.getTotalIndices()).toBe(6 * TILES_PER_CHUNK_SIDE * TILES_PER_CHUNK_SIDE);
      expect(mesh.isPickable).toBe(false);
    });
  });

  it("размещает чанк в мировых координатах и краит вершины tint-джиттером", () => {
    // чанк (1, 2): X ∈ [200, 300], Z ∈ [100, 200]
    withMesh(chunkWith(() => 2), 1, 2, (mesh) => {
      const positions = mesh.getVerticesData("position");
      expect(positions).not.toBeNull();
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < positions!.length; i += 3) {
        minX = Math.min(minX, positions![i]);
        maxX = Math.max(maxX, positions![i]);
        minZ = Math.min(minZ, positions![i + 2]);
        maxZ = Math.max(maxZ, positions![i + 2]);
      }
      expect(minX).toBe(200);
      expect(maxX).toBe(300);
      expect(minZ).toBe(100);
      expect(maxZ).toBe(200);

      const colors = mesh.getVerticesData("color");
      expect(colors).not.toBeNull();
      for (let v = 0; v < colors!.length / 4; v++) {
        expect(colors![v * 4]).toBeGreaterThanOrEqual(0.88 - 1e-6);
        expect(colors![v * 4]).toBeLessThanOrEqual(1);
        expect(colors![v * 4 + 3]).toBe(1);
      }
    });
  });

  it("красит тайлы tint-джиттером и соблюдает winding", () => {
    withMesh(chunkWith((tileRow, tileCol) => (tileRow + tileCol) % 2), 0, 0, (mesh) => {
      const colors = mesh.getVerticesData("color")!;

      // все 4 вершины тайла (0,0) — один tint в диапазоне [0.88, 1.0]
      // (r вершин 0, 1, 2 — смещения 0, 4, 8; alpha вершины 0 — смещение 3)
      expect(colors[0]).toBeCloseTo(colors[4]);
      expect(colors[0]).toBeCloseTo(colors[8]);
      expect(colors[0]).toBeGreaterThanOrEqual(0.88 - 1e-6);
      expect(colors[0]).toBeLessThanOrEqual(1);
      expect(colors[3]).toBe(1);
      // соседний тайл получает другой tint
      expect(colors[16]).not.toBe(colors[0]);
      expect(colors[16]).toBeGreaterThanOrEqual(0.88 - 1e-6);

      // первый тайл: [v1,v2,v3] + [v0,v1,v3] — как у CreateGround (left-handed)
      const indices = mesh.getIndices();
      expect(indices).not.toBeNull();
      expect(Array.from(indices!.slice(0, 6))).toEqual([1, 2, 3, 0, 1, 3]);
      // второй тайл ссылается на СВОИ вершины 4..7, а не на первые
      expect(Array.from(indices!.slice(6, 12))).toEqual([5, 6, 7, 4, 5, 7]);

      // нормали направлены вверх
      const normals = mesh.getVerticesData("normal")!;
      for (let v = 0; v < normals.length / 3; v++) {
        expect(normals[v * 3]).toBe(0);
        expect(normals[v * 3 + 1]).toBe(1);
        expect(normals[v * 3 + 2]).toBe(0);
      }
    });
  });

  it("даёт тайлам UV ячейки атласа с вариантом по хешу координат", () => {
    const expected = (typeId: number): number[] => {
      const rect = tilesetCellRect(tilesetCell(typeId, tileVariantAt(0, 0)));
      return [rect.u0, rect.v0, rect.u1, rect.v0, rect.u1, rect.v1, rect.u0, rect.v1];
    };

    // все тайлы — grass (тип 0)
    withMesh(chunkWith(() => 0), 0, 0, (mesh) => {
      const uvs = mesh.getVerticesData("uv")!;
      expect(uvs.length).toBe(mesh.getTotalVertices() * 2);
      // v0(u0,v0) v1(u1,v0) v2(u1,v1) v3(u0,v1)
      expect(Array.from(uvs.slice(0, 8))).toEqual(expected(0));
    });

    // все тайлы — rock (тип 4)
    withMesh(chunkWith(() => 4), 0, 0, (mesh) => {
      const uvs = mesh.getVerticesData("uv")!;
      expect(Array.from(uvs.slice(0, 8))).toEqual(expected(4));
    });

    // варианты детерминированы и лежат в диапазоне
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const variant = tileVariantAt(row, col);
        expect(variant).toBeGreaterThanOrEqual(0);
        expect(variant).toBeLessThan(TILESET_VARIANTS);
        expect(tileVariantAt(row, col)).toBe(variant);
      }
    }
  });
});