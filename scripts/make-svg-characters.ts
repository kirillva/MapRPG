/**
 * Генератор SVG-торсов персонажей (векторный подход вместо моделировки).
 *
 * estilo референса: плоские формы + чёрный контур, рубленые детали.
 * Вариант = параметры (цвет торса, украшение, пояс); вид = front/back/side.
 * SVG — единственный исходник; игровые PNG растеризует scripts/raster-player.ts.
 *
 * Запуск: npx tsx scripts/make-svg-characters.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT_SRC = resolve(process.cwd(), "assets", "characters");
/** Размер отрисовки SVG в браузере (viewBox 64×64). */
const DISPLAY_SIZE = 128;

const OUTLINE = "#1a1a1a";
const SKIN = "#e8b48c";
const HAIR = "#7a5230";
const STEEL = "#9aa0a6";
const INDIGO = "#4a5a8c";
const INDIGO_LIGHT = "#7c8cc0";
const OLIVE = "#8a9a5a";
const BELT = "#6a4a2a";

interface Decoration {
  /** SVG-фрагмент поверх торса (вид спереди/сзади). */
  svg: string;
  /** SVG-фрагмент для вида сбоку; если нет — украшение на боку пропускается. */
  sideSvg?: string;
}

interface Variant {
  name: string;
  torso: string;
  decorations: Decoration[];
}

const TORSO_PATH =
  "M 21 27 C 21 22 26 20 32 20 C 38 20 43 22 43 27 " +
  "C 45 32 46 38 46 44 C 46 52 40 57 32 57 C 24 57 18 52 18 44 " +
  "C 18 38 19 32 21 27 Z";

/** Узкий торс в профиль (для вида сбоку). */
const TORSO_PATH_SIDE =
  "M 25 27 C 25 22 28 20 32 20 C 36 20 39 22 39 27 " +
  "C 41 32 42 38 42 44 C 42 52 37 57 32 57 C 27 57 23 52 23 44 " +
  "C 23 38 24 32 25 27 Z";

const BELT_SVG = `<rect x="19" y="44" width="26" height="5" fill="${BELT}" stroke="${OUTLINE}" stroke-width="2"/>`;
const BELT_SIDE_SVG = `<rect x="24" y="44" width="17" height="5" fill="${BELT}" stroke="${OUTLINE}" stroke-width="2"/>`;

const VARIANTS: Variant[] = [
  { name: "base", torso: SKIN, decorations: [] },
  {
    name: "defender",
    torso: STEEL,
    decorations: [
      // наплечники
      {
        svg: `<circle cx="21" cy="27" r="5" fill="${STEEL}" stroke="${OUTLINE}" stroke-width="2"/>`,
        sideSvg: `<circle cx="27" cy="27" r="5" fill="${STEEL}" stroke="${OUTLINE}" stroke-width="2"/>`,
      },
      {
        svg: `<circle cx="43" cy="27" r="5" fill="${STEEL}" stroke="${OUTLINE}" stroke-width="2"/>`,
      },
      { svg: BELT_SVG, sideSvg: BELT_SIDE_SVG },
    ],
  },
  {
    name: "mage",
    torso: INDIGO,
    decorations: [
      // V-образный воротник мантии
      {
        svg: `<path d="M 25 21 L 32 29 L 39 21" fill="none" stroke="${INDIGO_LIGHT}" stroke-width="3"/>`,
        sideSvg: `<path d="M 27 21 L 32 28 L 36 22" fill="none" stroke="${INDIGO_LIGHT}" stroke-width="3"/>`,
      },
      { svg: BELT_SVG, sideSvg: BELT_SIDE_SVG },
    ],
  },
  { name: "town", torso: OLIVE, decorations: [{ svg: BELT_SVG, sideSvg: BELT_SIDE_SVG }] },
];

function faceSvg(): string {
  return [
    // лицо поверх низа волосыного круга
    `<rect x="25" y="13" width="14" height="10" rx="5" fill="${SKIN}"/>`,
    // брови
    `<path d="M 27 15.2 h 4 M 33 15.2 h 4" stroke="${OUTLINE}" stroke-width="1.5"/>`,
    // глаза
    `<circle cx="29" cy="17.6" r="1.2" fill="${OUTLINE}"/>`,
    `<circle cx="35" cy="17.6" r="1.2" fill="${OUTLINE}"/>`,
    // рот
    `<path d="M 30 21 h 4" stroke="${OUTLINE}" stroke-width="1.5"/>`,
  ].join("\n  ");
}

/** Голова в профиль (лицом влево): волосыной круг + профиль лица слева. */
function sideFaceSvg(): string {
  return [
    `<rect x="22" y="13" width="9" height="10" rx="4" fill="${SKIN}"/>`,
    `<path d="M 24 15.2 h 4" stroke="${OUTLINE}" stroke-width="1.5"/>`,
    `<circle cx="26" cy="17.6" r="1.2" fill="${OUTLINE}"/>`,
    `<path d="M 23 21 h 3" stroke="${OUTLINE}" stroke-width="1.5"/>`,
  ].join("\n  ");
}

function buildSvg(variant: Variant, view: "front" | "back" | "side"): string {
  const decorations = variant.decorations
    .map((d) => (view === "side" ? d.sideSvg : d.svg))
    .filter((svg): svg is string => Boolean(svg))
    .map((svg) => `  ${svg}`)
    .join("\n  ");

  const hairCircle = `<circle cx="32" cy="16" r="10" fill="${HAIR}" stroke="${OUTLINE}" stroke-width="3"/>`;
  const head =
    view === "front"
      ? [hairCircle, faceSvg()].join("\n  ")
      : view === "side"
        ? [hairCircle, sideFaceSvg()].join("\n  ")
        : hairCircle;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${DISPLAY_SIZE}" height="${DISPLAY_SIZE}">
  <path d="${view === "side" ? TORSO_PATH_SIDE : TORSO_PATH}" fill="${variant.torso}" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
  ${decorations}
  ${head}
</svg>
`;
}

mkdirSync(OUT_SRC, { recursive: true });

for (const variant of VARIANTS) {
  for (const view of ["front", "back", "side"] as const) {
    const svg = buildSvg(variant, view);
    writeFileSync(resolve(OUT_SRC, `${variant.name}-${view}.svg`), svg);
    console.log(`${variant.name}-${view}.svg`);
  }
}