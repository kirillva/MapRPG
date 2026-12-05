import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { TILES_PER_CHUNK_SIDE } from "../config";
import { createTestEngine } from "../testUtils";
import type { TileChunk } from "../tiles/chunk";
import { TILE_TYPES } from "../tiles/palette";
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
  it("unlit: белый emissive, чёрный specular", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    const material = createChunkMaterial(scene);
    try {
      expect(material.disableLighting).toBe(true);
      expect(material.emissiveColor).toEqual(Color3.White());
      expect(material.specularColor).toEqual(Color3.Black());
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
    const material = createChunkMaterial(scene);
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

  it("размещает чанк в мировых координатах и краит вершины палитрой", () => {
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

      const water = Color3.FromHexString(TILE_TYPES[2].color);
      const colors = mesh.getVerticesData("color");
      expect(colors).not.toBeNull();
      for (let v = 0; v < colors!.length / 4; v++) {
        expect(colors![v * 4]).toBeCloseTo(water.r);
        expect(colors![v * 4 + 1]).toBeCloseTo(water.g);
        expect(colors![v * 4 + 2]).toBeCloseTo(water.b);
        expect(colors![v * 4 + 3]).toBe(1);
      }
    });
  });

  it("красит каждый тайл своим цветом и соблюдает winding", () => {
    withMesh(chunkWith((tileRow, tileCol) => (tileRow + tileCol) % 2), 0, 0, (mesh) => {
      const grass = Color3.FromHexString(TILE_TYPES[0].color);
      const forest = Color3.FromHexString(TILE_TYPES[1].color);
      const colors = mesh.getVerticesData("color")!;

      // тайл (0,0) → id 0 (трава), тайл (1,0) → id 1 (лес): вершины 0..3 и 4..7
      expect(colors[0]).toBeCloseTo(grass.r);
      expect(colors[16]).toBeCloseTo(forest.r);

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
});