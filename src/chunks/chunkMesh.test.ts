import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { TILES_PER_CHUNK_SIDE } from "../config";
import { createTestEngine } from "../testUtils";
import type { TileChunk } from "../tiles/chunk";
import {
  GROUND_DETAIL_SPAN,
  buildChunkMesh,
  chunkMeshName,
  createChunkMaterial,
} from "./chunkMesh";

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

  it("с текстурой вешает emissiveTexture: NEAREST, без mipmap, world-repeat", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const material = createChunkMaterial(scene);
    try {
      expect(material.emissiveTexture).not.toBeNull();
      const texture = material.emissiveTexture!;
      expect(texture.samplingMode).toBe(Texture.NEAREST_SAMPLINGMODE);
      expect(texture.noMipmap).toBe(true);
      expect(texture.wrapU).toBe(Texture.WRAP_ADDRESSMODE);
      expect(texture.wrapV).toBe(Texture.WRAP_ADDRESSMODE);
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

  it("размещает чанк в мировых координатах и красит вершины цветом поля", () => {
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
        for (let k = 0; k < 3; k++) {
          expect(colors![v * 4 + k]).toBeGreaterThanOrEqual(0);
          expect(colors![v * 4 + k]).toBeLessThanOrEqual(1);
        }
        expect(colors![v * 4 + 3]).toBe(1);
      }
    });
  });

  it("гладкое поле: общие углы соседних тайлов одного цвета, winding соблюдён", () => {
    withMesh(chunkWith((tileRow, tileCol) => (tileRow + tileCol) % 2), 0, 0, (mesh) => {
      const colors = mesh.getVerticesData("color")!;

      // тайл 0 и тайл 1 справа делят ребро x=1: v1 тайла 0 = v0 тайла 1
      const tile0v1 = 1 * 4;
      const tile1v0 = 4 * 4;
      for (let k = 0; k < 3; k++) {
        expect(colors[tile0v1 + k]).toBe(colors[tile1v0 + k]);
      }
      // v2 тайла 0 (x1,z1) = v3 тайла 1 (x0,z1)
      const tile0v2 = 2 * 4;
      const tile1v3 = 7 * 4;
      for (let k = 0; k < 3; k++) {
        expect(colors[tile0v2 + k]).toBe(colors[tile1v3 + k]);
      }
      // цвет в углах тайла разный (поле, а не плоский tint на тайл)
      expect(colors[0]).not.toBe(colors[2 * 4]);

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

  it("даёт UV мировой текстуры-детали (повтор каждые GROUND_DETAIL_SPAN тайлов)", () => {
    const s = GROUND_DETAIL_SPAN;
    const expected = (x0: number, z0: number, x1: number, z1: number): number[] => [
      x0 / s,
      z0 / s,
      x1 / s,
      z0 / s,
      x1 / s,
      z1 / s,
      x0 / s,
      z1 / s,
    ];

    withMesh(chunkWith(() => 0), 0, 0, (mesh) => {
      const uvs = mesh.getVerticesData("uv")!;
      expect(uvs.length).toBe(mesh.getTotalVertices() * 2);
      expect(Array.from(uvs.slice(0, 8))).toEqual(expected(0, 0, 1, 1));
      // следующий тайл продолжает мировую UV, а не начинает ячейку заново
      expect(Array.from(uvs.slice(8, 16))).toEqual(expected(1, 0, 2, 1));
    });

    // тип тайла (земля/тропа) не меняет UV — цвет даёт поле вершин
    withMesh(chunkWith(() => 15), 0, 0, (mesh) => {
      const uvs = mesh.getVerticesData("uv")!;
      expect(Array.from(uvs.slice(0, 8))).toEqual(expected(0, 0, 1, 1));
    });

    // чанк в мировых координатах: UV продолжают смещение чанка
    withMesh(chunkWith(() => 0), 1, 2, (mesh) => {
      const uvs = mesh.getVerticesData("uv")!;
      expect(Array.from(uvs.slice(0, 8))).toEqual(expected(200, 100, 201, 101));
    });
  });
});