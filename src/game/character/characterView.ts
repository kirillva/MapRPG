/**
 * Отображение персонажа: меш + текстуры поз (рантайм-SVG → PNG data URL)
 * + твин позиции. Логика персонажа (Character) не знает про меш.
 */
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createPlayerMesh, stepMeshPosition, type PlayerPose } from "../player";
import { poseDataUrl, poseDataUrlSync } from "../../characters/runtime";
import { viewOverrides } from "../../characters/overrides";
import type { Character } from "./character";

/** поза → вид персонажа (для офсетов) */
const POSE_VIEW: Record<PlayerPose, "front" | "back" | "side" | "right"> = {
  front: "front",
  back: "back",
  left: "side",
  right: "right",
};

export class CharacterView {
  readonly mesh: Mesh;
  private cache = new Map<PlayerPose, Texture>();
  private disposed = false;
  private pose: PlayerPose | null = null;

  constructor(scene: Scene, character: Character, name: string) {
    this.mesh = createPlayerMesh(scene, name);
    // старт ровно в логической клетке: без движения из (0,0) на первом кадре
    this.mesh.position.x = character.col;
    this.mesh.position.z = character.row;
    this.syncPose(character);
  }

  /** Твин позиции + поза + видимость (смерть). */
  sync(character: Character, dtSeconds: number): void {
    stepMeshPosition(this.mesh, character.col, character.row, dtSeconds);
    this.mesh.isVisible = character.alive;
    this.syncPose(character);
  }

  private syncPose(character: Character): void {
    if (this.pose === character.pose) return;
    this.pose = character.pose;
    const pose = character.pose;
    const overrides = viewOverrides(
      POSE_VIEW[pose],
      character.params.weapon,
      character.params.shield,
    );
    const ready = poseDataUrlSync(pose, character.params, overrides);
    if (ready) {
      this.setTexture(pose, ready);
      return;
    }
    poseDataUrl(pose, character.params, overrides)
      .then((url) => {
        if (!this.disposed && this.pose === pose) this.setTexture(pose, url);
      })
      .catch(() => {
        // поза останется без текстуры на этом кадре
      });
  }

  private setTexture(pose: PlayerPose, url: string): void {
    let texture = this.cache.get(pose);
    if (!texture) {
      texture = new Texture(url, this.mesh.getScene(), {
        noMipmap: true,
        samplingMode: Texture.NEAREST_SAMPLINGMODE,
      });
      texture.hasAlpha = true;
      this.cache.set(pose, texture);
    }
    (this.mesh.material as StandardMaterial).diffuseTexture = texture;
  }

  /** Спрятать меш (смерть персонажа). */
  hide(): void {
    this.mesh.isVisible = false;
  }

  dispose(): void {
    this.disposed = true;
    this.mesh.dispose();
  }
}
