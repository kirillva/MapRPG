import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Scene } from "@babylonjs/core/scene";
import { GROUND_COLOR, WORLD_SIZE } from "../config";

export const GROUND_NAME = "ground";

/**
 * Плоская поверхность: один квад WORLD_SIZE×WORLD_SIZE, отцентрованный по миру
 * (занимает X ∈ [0, WORLD_SIZE], Z ∈ [0, WORLD_SIZE] при Y = 0).
 * Рендерится плоским цветом без освещения: emissive-материал, светов в сцене нет.
 */
export function createGround(scene: Scene): Mesh {
  const ground = MeshBuilder.CreateGround(
    GROUND_NAME,
    { width: WORLD_SIZE, height: WORLD_SIZE, subdivisions: 1 },
    scene,
  );
  ground.position.set(WORLD_SIZE / 2, 0, WORLD_SIZE / 2);
  ground.isPickable = false;

  const material = new StandardMaterial("groundMaterial", scene);
  material.emissiveColor = Color3.FromHexString(GROUND_COLOR);
  material.disableLighting = true;
  material.specularColor = Color3.Black();
  ground.material = material;

  return ground;
}