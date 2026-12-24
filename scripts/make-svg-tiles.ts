/**
 * Генератор SVG-тайлов поверхности земли (правило проекта: графика через SVG).
 *
 * Вариант A: тайлы — НЕЙТРАЛЬНАЯ бесшовная текстура-деталь (серый тон,
 * лёгкие штрихи-травинки). Реальный цвет (луг/земля/тропа) даёт гладкое
 * поле в chunkMesh через цвета вершин, поэтому здесь нет ни цвета, ни
 * квадратных «семей»: текстура лишь умножается на цвет.
 *
 * Тайл = viewBox 32×32, все штрихи переносятся через край (wrap), чтобы
 * соседние тайлы стыковались без шва. Ячейки 0..15 получают разные seed'ы
 * (на будущее — разные детали), сейчас рендер использует ячейку 0.
 *
 * Запуск: npx tsx scripts/make-svg-tiles.ts
 * Исходники: assets/tiles/ (SVG — единственный формат).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUT_SRC = resolve(process.cwd(), "assets", "tiles");
/** Размер отрисовки SVG в браузере (viewBox 32×32). */
const DISPLAY_SIZE = 128;
const TILE = 32;
const CELLS = 16;
/** Логический размер мировой текстуры-детали (512×512). */
const DETAIL_SIZE = 512;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDetailSvg(seed: number): string {
  const rnd = mulberry32(seed);
  const parts: string[] = [`<rect width="${TILE}" height="${TILE}" fill="#f0f0f0"/>`];

  // штрих с переносом через край тайла (бесшовность при повторе)
  const rect = (x: number, y: number, w: number, h: number, fill: string): void => {
    for (const ox of [-TILE, 0, TILE]) {
      for (const oy of [-TILE, 0, TILE]) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx + w <= 0 || nx >= TILE || ny + h <= 0 || ny >= TILE) continue;
        parts.push(`<rect x="${nx}" y="${ny}" width="${w}" height="${h}" fill="${fill}"/>`);
      }
    }
  };

  // спокойные вертикальные травинки/блики в нейтральном тоне
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rnd() * TILE);
    const y = Math.floor(rnd() * TILE);
    const h = 2 + Math.floor(rnd() * 2);
    const light = rnd() < 0.55;
    rect(x, y, 1, h, light ? "#ffffff" : "#d8d8d8");
  }
  // редкие горизонтальные крапинки
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(rnd() * TILE);
    const y = Math.floor(rnd() * TILE);
    rect(x, y, 2, 1, rnd() < 0.5 ? "#ffffff" : "#d8d8d8");
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${DISPLAY_SIZE}" height="${DISPLAY_SIZE}">
  ${parts.join("\n  ")}
</svg>
`;
}

/**
 * Бесшовная нейтральная текстура-деталь 512×512 (пиксель-арт, мировой повтор
 * каждые 32 тайла): неоднородные кластеры травы, редкие камешки, светлые
 * «цветки»-пиксели и спокойные проплешины — рисунок не выглядит одинаковым.
 * Умножается на цвет поля вершин.
 */
function buildDetailTextureSvg(seed: number): string {
  const rnd = mulberry32(seed);
  // Пиксели копим путями по цветам — SVG компактный даже на 512×512.
  const paths = new Map<string, string[]>();
  const px = (x: number, y: number, w: number, h: number, fill: string): void => {
    let list = paths.get(fill);
    if (!list) {
      list = [];
      paths.set(fill, list);
    }
    for (const ox of [-DETAIL_SIZE, 0, DETAIL_SIZE]) {
      for (const oy of [-DETAIL_SIZE, 0, DETAIL_SIZE]) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx + w <= 0 || nx >= DETAIL_SIZE || ny + h <= 0 || ny >= DETAIL_SIZE) continue;
        list.push(`M${nx} ${ny}h${w}v${h}h${-w}z`);
      }
    }
  };

  // Плотность кластеров по крупной сетке: где-то травы гуще, где-то пусто.
  const CELL = 16;
  const CELLS = DETAIL_SIZE / CELL;
  const density: number[] = Array.from({ length: CELLS * CELLS }, () => rnd());
  const densityAt = (x: number, y: number): number =>
    density[Math.floor(y / CELL) * CELLS + Math.floor(x / CELL)];

  const dark = "#c4c4c4";
  const darker = "#aeaeae";
  const mid = "#d4d4d4";
  const light = "#ffffff";
  const pickDark = (): string => (rnd() < 0.25 ? darker : rnd() < 0.65 ? dark : mid);

  // Нейтральная «зернистость» земли без вертикальных травинок: пятнышки,
  // крапинки, камешки. На траве читается как мох/кластеры, на дороге —
  // как земля/гравий, поэтому трава на коричневой дороге не «растёт».
  const mottledPatch = (x: number, y: number): void => {
    // неровное пятнышко 2–3×2 пикселя в 2–3 тона
    const w = 2 + Math.floor(rnd() * 2);
    const h = 1 + Math.floor(rnd() * 2);
    px(x, y + 1, w, h, pickDark());
    if (rnd() < 0.7) px(x + Math.floor(rnd() * w), y, 1, 1, rnd() < 0.35 ? light : mid);
    if (rnd() < 0.45) px(x + 1, y + h, 1, 1, "#dcdcdc");
  };

  // камешек: тёмное тело + светлый блик
  const pebble = (x: number, y: number): void => {
    const w = rnd() < 0.4 ? 3 : 2;
    px(x, y + 1, w, 2, "#9f9f9f");
    px(x + 1, y, w - 1, 1, "#bdbdbd");
    px(x, y + 1, 1, 1, "#d6d6d6");
  };

  // короткая горизонтальная/диагональная крупинка (не травинка вверх)
  const grain = (x: number, y: number): void => {
    px(x, y, 2, 1, pickDark());
    if (rnd() < 0.4) px(x + 1, y + 1, 1, 1, rnd() < 0.5 ? darker : light);
  };

  // приёмка по плотности: в «пустых» зонах детали почти не появляются
  const scatter = (count: number, place: (x: number, y: number) => void): void => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 20) {
      guard++;
      const x = Math.floor(rnd() * DETAIL_SIZE);
      const y = Math.floor(rnd() * DETAIL_SIZE);
      if (rnd() > 0.12 + densityAt(x, y) * 0.88) continue;
      place(x, y);
      placed++;
    }
  };

  scatter(2300, mottledPatch);
  scatter(2400, grain);
  // крапинки/точки: светлые и тёмные
  scatter(2100, (x, y) => {
    px(x, y, rnd() < 0.2 ? 2 : 1, 1, rnd() < 0.45 ? light : rnd() < 0.6 ? darker : mid);
    if (rnd() < 0.18) px(x, y + 1, 1, 1, rnd() < 0.5 ? light : dark);
  });
  scatter(180, pebble);

  const pathElements = [...paths.entries()].map(
    ([fill, segments]) => `<path fill="${fill}" d="${segments.join("")}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DETAIL_SIZE} ${DETAIL_SIZE}" width="${DETAIL_SIZE}" height="${DETAIL_SIZE}" shape-rendering="crispEdges">
  <rect width="${DETAIL_SIZE}" height="${DETAIL_SIZE}" fill="#e6e6e6"/>
  ${pathElements.join("\n  ")}
</svg>
`;
}

mkdirSync(OUT_SRC, { recursive: true });

for (let cell = 0; cell < CELLS; cell++) {
  const svg = buildDetailSvg(400 + cell * 17);
  writeFileSync(resolve(OUT_SRC, `ground-${cell}.svg`), svg);
  console.log(`ground-${cell}.svg (нейтральная текстура-деталь 32px)`);
}
writeFileSync(resolve(OUT_SRC, "ground-detail.svg"), buildDetailTextureSvg(777));
console.log("ground-detail.svg (бесшовная мировая текстура-деталь 512px)");
