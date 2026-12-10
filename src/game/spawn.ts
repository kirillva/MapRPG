/**
 * Размещение персонажей СНАРУЖИ: ядро сцены не спавнит никого само.
 * `CharacterPlacer` — граница «метода размещения»: сейчас детерминированный
 * решётчатый спавнер; позже брейном-спавнер подменяется без правок сцены.
 */
import { mulberry32 } from "../map/generate";
import { randomCharacterParams, type CharacterParams } from "../characters/params";
import type { CatalogEntry } from "../characters/items";
import { Character } from "./character/character";
import type { FactionId } from "./factions";

export interface SpawnSpec {
  seed: number;
  count: number;
  /** Доля «red» в смеси сторон (остальное — «green»). */
  redRatio: number;
  /** Центр решётки размещения (клетка ГГ). */
  origin: { col: number; row: number };
  /** Размер решётки (нечётный) и шаг между клетками. */
  grid: number;
  step: number;
  /** Клетка, исключаемая из размещения (клетка ГГ). */
  exclude?: { col: number; row: number };
}

/** Результат размещения: персонаж + параметры, с которыми он создан. */
export interface Spawned {
  character: Character;
  params: CharacterParams;
}

/** Детерминированный спавн: один spec → те же позиции и стороны. */
export function spawnAgents(
  spec: SpawnSpec,
  catalog: Map<string, CatalogEntry>,
): Spawned[] {
  const spots: { col: number; row: number }[] = [];
  const mid = (spec.grid - 1) / 2;
  for (let gy = 0; gy < spec.grid && spots.length < spec.count; gy++) {
    for (let gx = 0; gx < spec.grid && spots.length < spec.count; gx++) {
      const col = spec.origin.col + (gx - mid) * spec.step;
      const row = spec.origin.row + (gy - mid) * spec.step;
      if (spec.exclude && col === spec.exclude.col && row === spec.exclude.row) continue;
      spots.push({ col, row });
    }
  }
  const factionRnd = mulberry32(spec.seed + 777);
  const out: Spawned[] = [];
  for (let i = 0; i < spots.length; i++) {
    const params = randomCharacterParams(mulberry32(spec.seed + 5000 + i));
    const faction: FactionId = factionRnd() < spec.redRatio ? "red" : "green";
    const { col, row } = spots[i];
    out.push({
      character: new Character(`ai${i}`, col, row, params, catalog, faction),
      params,
    });
  }
  return out;
}

/** Граница «метода размещения»: мир/сцена получают ростер снаружи. */
export interface CharacterPlacer {
  place(): Spawned[];
}

export const spawnPlacer = (
  spec: SpawnSpec,
  catalog: Map<string, CatalogEntry>,
): CharacterPlacer => ({
  place: () => spawnAgents(spec, catalog),
});