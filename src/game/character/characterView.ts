/**
 * Персонаж на карте без собственного меша/материала/текстуры: только
 * визуальная позиция (твин), вид/поза и кэш слоёв из общего атласа частей.
 * Отрисовкой всех персонажей занимается CharacterBatch (один батч-меш).
 */
import { PLAYER_MOVE_SPEED, type PlayerPose } from "../player";
import { viewOverrides } from "../../characters/overrides";
import type { CatalogEntry } from "../../characters/items";
import type { AtlasManifest } from "../../characters/atlasTypes";
import {
  resolveCharacterSprite,
  type ResolvedSprite,
} from "../../characters/characterSprite";
import type { CharacterParams, View } from "../../characters/params";
import type { Character } from "./character";

const POSE_VIEW: Record<PlayerPose, View> = {
  front: "front",
  back: "back",
  left: "side",
  right: "right",
};

/** Детерминированная фаза анимации из имени (чтобы персонажи дышали вразнобой). */
function phaseOf(name: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h / 4294967296) * Math.PI * 2;
}

export class CharacterView {
  /** Визуальная позиция левого-верхнего угла футпринта (твин, не сетка). */
  x: number;
  z: number;
  pose: PlayerPose;
  visible = true;
  /** Движется ли спрайт сейчас (для idle/walk анимации). */
  moving = false;
  readonly phase: number;

  private readonly character: Character;
  private hidden = false;
  private cachedPose: PlayerPose | null = null;
  private cachedParams: CharacterParams | null = null;
  private cachedSprite: ResolvedSprite | null = null;

  constructor(character: Character, name: string) {
    this.character = character;
    this.x = character.col;
    this.z = character.row;
    this.pose = character.pose;
    this.phase = phaseOf(name);
  }

  get position(): { x: number; z: number } {
    return { x: this.x, z: this.z };
  }

  /** Твин позиции + поза + видимость (смерть). Возвращает, сдвинулся ли спрайт. */
  sync(character: Character, dtSeconds: number): boolean {
    const maxStep = PLAYER_MOVE_SPEED * dtSeconds;
    const dx = character.col - this.x;
    const dz = character.row - this.z;
    const dist = Math.max(Math.abs(dx), Math.abs(dz));
    const prevX = this.x;
    const prevZ = this.z;
    if (dist <= maxStep) {
      this.x = character.col;
      this.z = character.row;
    } else if (dist > 0 && maxStep > 0) {
      const k = maxStep / dist;
      this.x += dx * k;
      this.z += dz * k;
    }
    this.moving = Math.max(Math.abs(character.col - this.x), Math.abs(character.row - this.z)) > 0.002;
    this.pose = character.pose;
    this.visible = character.alive && !this.hidden;
    return this.x !== prevX || this.z !== prevZ;
  }

  /** Слои атласа для текущих параметров/вида (кэш по параметрам + позе). */
  getSprite(manifest: AtlasManifest, catalog: Map<string, CatalogEntry>): ResolvedSprite {
    const p = this.character.params;
    const c = this.cachedParams;
    if (
      !this.cachedSprite ||
      !c ||
      this.cachedPose !== this.pose ||
      c.torso !== p.torso ||
      c.head !== p.head ||
      c.gender !== p.gender ||
      c.outfit !== p.outfit ||
      c.skin !== p.skin ||
      c.hairColor !== p.hairColor ||
      c.hairStyle !== p.hairStyle ||
      c.headwear !== p.headwear ||
      c.weapon !== p.weapon ||
      c.shield !== p.shield
    ) {
      const view = POSE_VIEW[this.pose];
      const overrides = viewOverrides(view, p.weapon, p.shield);
      this.cachedSprite = resolveCharacterSprite(p, view, overrides, manifest, catalog);
      this.cachedPose = this.pose;
      this.cachedParams = { ...p };
    }
    return this.cachedSprite;
  }

  invalidateSprite(): void {
    this.cachedPose = null;
    this.cachedParams = null;
    this.cachedSprite = null;
  }

  /** Спрятать навсегда (смерть персонажа). */
  hide(): void {
    this.hidden = true;
    this.visible = false;
  }

  dispose(): void {
    this.hidden = true;
    this.visible = false;
    this.invalidateSprite();
  }
}
