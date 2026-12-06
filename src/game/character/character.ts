/**
 * Базовый класс персонажа — общая логика для ГГ и ИИ: позиция, шаг,
 * поза, статы, повреждения. Отличие ГГ/ИИ только в контроллере (brain).
 */
import { Player, poseForStep, type PlayerPose } from "../player";
import type { CatalogEntry } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import { applyDamage, applyHeal, computeStats, type CharacterStats } from "./stats";

/** Состояние анимации персонажа: логика ставит, рендер/будущие кадры читают. */
export type AnimState = "idle" | "walk" | "attack";

/** Фракция персонажа: игрок или ИИ (для распознавания свой-чужой). */
export type Faction = "player" | "ai";

export class Character extends Player {
  readonly id: string;
  params: CharacterParams;
  stats: CharacterStats;
  pose: PlayerPose = "front";
  alive = true;
  anim: AnimState = "idle";
  faction: Faction;

  constructor(
    id: string,
    col: number,
    row: number,
    params: CharacterParams,
    catalog: Map<string, CatalogEntry>,
    faction: Faction = "ai",
  ) {
    super(col, row);
    this.id = id;
    this.params = params;
    this.stats = computeStats(params, catalog);
    this.faction = faction;
  }

  /** Шаг с зажимом в мир; поза — из направления шага. */
  override step(dcol: number, drow: number): boolean {
    if (!this.alive) return false;
    const moved = super.step(dcol, drow);
    if (moved && (dcol !== 0 || drow !== 0)) this.pose = poseForStep(dcol, drow);
    return moved;
  }

  takeDamage(amount: number): void {
    this.alive = applyDamage(this.stats, amount);
  }

  heal(amount: number): void {
    applyHeal(this.stats, amount);
  }
}
