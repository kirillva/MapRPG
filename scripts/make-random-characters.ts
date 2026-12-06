/**
 * Лист N случайных персонажей из parts-модуля — для визуальной оценки.
 * Колонка = персонаж; в ней вертикально все 4 игровых ракурса:
 * front / back / left (side) / right (зеркало side, как в игре).
 * Пишет один HTML с инлайн-SVG в public/ (dev-сервер: /character-sheet.html).
 *
 * Запуск: npx tsx scripts/make-random-characters.ts [--count=10] [--seed=42]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { mulberry32 } from "../src/map/generate";
import { characterSvg } from "../src/characters/characterSvg";
import { randomCharacterParams, type CharacterParams } from "../src/characters/params";
import { buildCatalog } from "../src/characters/items";

const CATALOG = buildCatalog(readFileSync(resolve(process.cwd(), "data", "items.csv"), "utf8"));

const args = process.argv.slice(2);
const flags = new Map<string, string>();
for (const arg of args) {
  const match = /^--([^=]+)=(.*)$/.exec(arg);
  if (match) flags.set(match[1], match[2]);
}
const count = Number(flags.get("count") ?? 10);
const seed = Number(flags.get("seed") ?? 20261205);

const rnd = mulberry32(seed);
const params: CharacterParams[] = Array.from({ length: count }, () => randomCharacterParams(rnd));

/** Ракурсы в игровом порядке; right — отдельный рендер (не CSS-зеркало). */
const VIEWS = [
  { view: "front", label: "front", cls: "" },
  { view: "back", label: "back", cls: "" },
  { view: "side", label: "left", cls: "" },
  { view: "right", label: "right", cls: "" },
] as const;

const columns = params
  .map((p, i) => {
    const views = VIEWS.map(
      ({ view, label, cls }) =>
        `<div class="view ${cls}">${characterSvg(p, view, { uid: `c${i}-${label}`, size: 176, catalog: CATALOG })}<span>${label}</span></div>`,
    ).join("");
    const caption = [
      `#${i + 1}`,
      p.torso,
      p.head,
      p.gender,
      p.outfit,
      p.hairColor ? `волосы ${p.hairStyle} ${p.hairColor}` : "без волос",
      `убор ${p.headwear}`,
      `оружие ${p.weapon}`,
      `щит ${p.shield}`,
    ].join(" · ");
    return `<figure><div class="views">${views}</div><figcaption>${caption}</figcaption></figure>`;
  })
  .join("\n");

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Случайные персонажи</title>
<style>
  body { margin: 0; background: #2a2622; color: #e8e0d0; font: 12px/1.4 monospace; }
  main { display: flex; flex-wrap: wrap; gap: 14px; padding: 20px; align-items: flex-start; }
  figure { margin: 0; background: #3a352e; border-radius: 6px; padding: 10px; }
  .views { display: flex; flex-direction: column; gap: 6px; align-items: center; }
  .view { display: flex; flex-direction: column; align-items: center; }
  .view span { color: #9a8f7a; font-size: 11px; }
  .mirror svg { transform: scaleX(-1); }
  figcaption { margin-top: 8px; max-width: 176px; text-align: center; font-size: 12px; }
</style>
</head>
<body>
<main>
${columns}
</main>
</body>
</html>
`;

mkdirSync(resolve(process.cwd(), "public"), { recursive: true });
writeFileSync(resolve(process.cwd(), "public", "character-sheet.html"), html);
console.log(`лист: public/character-sheet.html, персонажей: ${count}, сид: ${seed}`);
params.forEach((p, i) => console.log(`#${i + 1}`, JSON.stringify(p)));
