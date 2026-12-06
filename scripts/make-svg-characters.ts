/**
 * Генератор стандартных SVG-вариантов персонажей через послойный модуль
 * src/characters/ (characterSvg + torso/outfit/head/params).
 *
 * Пресеты = именованные наборы параметров модуля; ракурсы front/back/side.
 * SVG — единственный исходник; игровые PNG растеризует scripts/raster-player.ts.
 *
 * Запуск: npx tsx scripts/make-svg-characters.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { characterSvg } from "../src/characters/characterSvg";
import type { CharacterParams } from "../src/characters/params";
import { buildCatalog } from "../src/characters/items";

const OUT_SRC = resolve(process.cwd(), "assets", "characters");
const CATALOG = buildCatalog(readFileSync(resolve(process.cwd(), "data", "items.csv"), "utf8"));

const PRESETS: Record<string, CharacterParams> = {
  base: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "none",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    headwear: "none",
    weapon: "none",
    shield: "none",
  },
  defender: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "armor",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    headwear: "none",
    weapon: "sword",
    shield: "shield",
  },
  mage: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "robe",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    headwear: "none",
    weapon: "staff",
    shield: "none",
  },
  town: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "tunic",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    headwear: "none",
    weapon: "none",
    shield: "none",
  },
};

mkdirSync(OUT_SRC, { recursive: true });

for (const [name, params] of Object.entries(PRESETS)) {
  for (const view of ["front", "back", "side", "right"] as const) {
    writeFileSync(resolve(OUT_SRC, `${name}-${view}.svg`), characterSvg(params, view, { catalog: CATALOG }));
    console.log(`${name}-${view}.svg`);
  }
}
