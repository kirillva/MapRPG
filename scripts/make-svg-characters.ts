/**
 * Генератор стандартных SVG-вариантов персонажей через послойный модуль
 * src/characters/ (characterSvg + torso/outfit/head/params).
 *
 * Пресеты = именованные наборы параметров модуля; ракурсы front/back/side.
 * SVG — единственный исходник; игровые PNG растеризует scripts/raster-player.ts.
 *
 * Запуск: npx tsx scripts/make-svg-characters.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { characterSvg } from "../src/characters/characterSvg";
import type { CharacterParams } from "../src/characters/params";

const OUT_SRC = resolve(process.cwd(), "assets", "characters");

const PRESETS: Record<string, CharacterParams> = {
  base: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "none",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    outfitColor: "#e8b48c",
    accentColor: "#6a4a2a",
  },
  defender: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "armor",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    outfitColor: "#9aa0a6",
    accentColor: "#6a4a2a",
  },
  mage: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "robe",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    outfitColor: "#4a5a8c",
    accentColor: "#7c8cc0",
  },
  town: {
    torso: "standard",
    head: "round",
    gender: "male",
    outfit: "tunic",
    skin: "#e8b48c",
    hairColor: "#7a5230",
    hairStyle: "short",
    outfitColor: "#8a9a5a",
    accentColor: "#6a4a2a",
  },
};

mkdirSync(OUT_SRC, { recursive: true });

for (const [name, params] of Object.entries(PRESETS)) {
  for (const view of ["front", "back", "side"] as const) {
    writeFileSync(resolve(OUT_SRC, `${name}-${view}.svg`), characterSvg(params, view));
    console.log(`${name}-${view}.svg`);
  }
}
