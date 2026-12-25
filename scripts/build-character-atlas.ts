/**
 * Сборка общего атласа частей персонажа: SVG-слои → PNG-ячейки + манифест.
 *
 * В атлас попадают переиспользуемые части (не персонажи): одежда/уборы/
 * оружие/щит по видам, торс, голова/волосы, кисть, основание. Игра собирает
 * персонажа из ячеек атласа одним материалом и батчем квадов; смена
 * экипировки не требует растеризации.
 *
 * Запуск: npm run build-character-atlas
 * Выход: public/character-atlas.png + public/character-atlas.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";
import { characterLayers } from "../src/characters/characterSvg";
import { bodyMetrics } from "../src/characters/metrics";
import { pedestalLayer, headBaseLayer, hairLayer } from "../src/characters/body";
import { buildCatalog, VISUALS } from "../src/characters/items";
import {
  HAIR_STYLES,
  HAIR_TONES,
  HEAD_SHAPES,
  LINE,
  OUTLINE,
  SKIN_TONES,
  TORSO_SHAPES,
  type CharacterParams,
  type HairStyle,
  type View,
} from "../src/characters/params";
import type { ItemGrips, WeaponItem, ShieldItem, HeadwearItem } from "../src/characters/items/types";
import {
  ATLAS_HEADWEAR,
  ATLAS_OUTFITS,
  ATLAS_PX_PER_UNIT,
  ATLAS_SHIELDS,
  ATLAS_VIEWS,
  ATLAS_WEAPONS,
  CHAR_ATLAS_MANIFEST_URL,
  CHAR_ATLAS_URL,
  spriteKey,
  type AtlasCell,
  type AtlasManifest,
} from "../src/characters/atlasTypes";
import { itemAnchor } from "../src/characters/characterSprite";

const CELL_PX = 64 * ATLAS_PX_PER_UNIT;
const PAD = 4;
/** Прозрачный бортик вокруг кропа ячейки (против билинейного вытекания краёв). */
const CROP_PAD = 1;
const ATLAS_WIDTH = 4096;
/** Минимальный размер текстуры-атласа: подбираем ближайшую степень двойки. */
const NO_OVERRIDES = {
  weaponLeft: { dx: 0, dy: 0 },
  weaponRight: { dx: 0, dy: 0 },
  handLeft: { dx: 0, dy: 0 },
  handRight: { dx: 0, dy: 0 },
};

const csv = readFileSync(resolve(process.cwd(), "data", "items.csv"), "utf8");
const catalog = buildCatalog(csv);

const BASE_PARAMS: CharacterParams = {
  torso: "standard",
  head: "round",
  gender: "male",
  outfit: "none",
  skin: SKIN_TONES[0],
  hairColor: null,
  hairStyle: "short",
  headwear: "none",
  weapon: "none",
  shield: "none",
};

const p = (patch: Partial<CharacterParams>): CharacterParams => ({ ...BASE_PARAMS, ...patch });

const WEAPON_METHOD: Record<View, "renderFront" | "renderBack" | "renderLeft" | "renderRight"> = {
  front: "renderFront",
  back: "renderBack",
  side: "renderLeft",
  right: "renderRight",
};

interface CellMeta {
  anchor?: { x: number; y: number };
  grips?: ItemGrips;
}

interface PendingCell {
  key: string;
  w: number;
  h: number;
  pixels: Uint8Array;
  meta: { vx: number; vy: number; anchor?: { x: number; y: number }; grips?: ItemGrips };
}

const pending = new Map<string, PendingCell>();
const failures: string[] = [];

function bake(key: string, content: string, meta: CellMeta = {}): void {
  if (!content.trim()) return;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${CELL_PX}" height="${CELL_PX}">${content}</svg>`;
  let png: PNG;
  try {
    const rendered = new Resvg(svg, { fitTo: { mode: "width", value: CELL_PX } }).render();
    png = PNG.sync.read(rendered.asPng());
  } catch (error) {
    failures.push(`${key}: ${String(error)}`);
    return;
  }
  const W = png.width;
  const H = png.height;
  let minX = W;
  let minY = H;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (png.data[(y * W + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return;
  const x0 = Math.max(0, minX - CROP_PAD);
  const y0 = Math.max(0, minY - CROP_PAD);
  const x1 = Math.min(W - 1, maxX + CROP_PAD);
  const y1 = Math.min(H - 1, maxY + CROP_PAD);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((y0 + y) * W + x0) * 4;
    pixels.set(png.data.subarray(from, from + w * 4), y * w * 4);
  }
  pending.set(key, {
    key,
    w,
    h,
    pixels,
    meta: {
      vx: x0 / ATLAS_PX_PER_UNIT,
      vy: y0 / ATLAS_PX_PER_UNIT,
      ...(meta.anchor ? { anchor: meta.anchor } : {}),
      ...(meta.grips ? { grips: meta.grips } : {}),
    },
  });
}

/** Слои одной сборки персонажа, разложенные по именам частей. */
function layersOf(params: CharacterParams, view: View): { defs: string; byPart: Map<string, string[]> } {
  const layers = characterLayers(params, view, "a", catalog, NO_OVERRIDES);
  let defs = "";
  const byPart = new Map<string, string[]>();
  for (const layer of layers) {
    if (layer.name === "bodyClip") {
      defs += layer.svg;
      continue;
    }
    const list = byPart.get(layer.name);
    if (list) list.push(layer.svg);
    else byPart.set(layer.name, [layer.svg]);
  }
  return { defs, byPart };
}

function mergeGrips(layers: readonly { grips?: ItemGrips }[]): ItemGrips | undefined {
  const out: ItemGrips = {};
  let any = false;
  for (const layer of layers) {
    if (!layer.grips) continue;
    for (const slot of ["handLeft", "handRight"] as const) {
      const g = layer.grips[slot];
      if (g) {
        out[slot] = g;
        any = true;
      }
    }
  }
  return any ? out : undefined;
}

function mirrorSvg(svg: string): string {
  return `<g transform="translate(64 0) scale(-1 1)">${svg}</g>`;
}

// ---- основание ----
for (const torso of TORSO_SHAPES) {
  const m = bodyMetrics(p({ torso }), "front");
  bake(spriteKey.base(torso), pedestalLayer(m));
}

// ---- торс (заливка: кожа для none или primary одежды) ----
const outfitPrimary: string[] = [];
for (const id of ATLAS_OUTFITS) {
  const c = catalog.get(id)?.colors.primary;
  if (c) outfitPrimary.push(c);
}
const torsoFills = [...new Set([...SKIN_TONES, ...outfitPrimary])];
for (const torso of TORSO_SHAPES) {
  for (const viewClass of ["front", "side"] as const) {
    const view: View = viewClass === "front" ? "front" : "side";
    for (const fill of torsoFills) {
      const params = p({ torso, skin: fill, outfit: "none" });
      const { defs, byPart } = layersOf(params, view);
      const content = byPart.get("torso")?.join("\n") ?? "";
      bake(spriteKey.torso(torso, viewClass, fill), content ? `${defs}${content}` : "");
    }
  }
}

// ---- одежда ----
for (const id of ATLAS_OUTFITS) {
  for (const torso of TORSO_SHAPES) {
    for (const view of ATLAS_VIEWS) {
      const params = p({ outfit: id, torso });
      const { defs, byPart } = layersOf(params, view);
      const content = byPart.get("outfit")?.join("\n") ?? "";
      bake(spriteKey.outfit(id, torso, view), content ? `${defs}${content}` : "");
    }
  }
}

// ---- головной убор (два z-слоя: за головой и поверх) ----
for (const id of ATLAS_HEADWEAR) {
  for (const head of HEAD_SHAPES) {
    for (const view of ATLAS_VIEWS) {
      const params = p({ headwear: id as HeadwearItem, head });
      const { byPart } = layersOf(params, view);
      for (const part of ["headwearBack", "headwear"] as const) {
        const content = byPart.get(part)?.join("\n") ?? "";
        bake(spriteKey.headwear(part, id, head, view), content);
      }
    }
  }
}

// ---- база головы ----
for (const head of HEAD_SHAPES) {
  for (const view of ATLAS_VIEWS) {
    for (const skin of SKIN_TONES) {
      for (const covered of [false, true]) {
        const params = p({ head, skin, headwear: covered ? "helm" : "none" });
        const m = bodyMetrics(params, view);
        let content = headBaseLayer(params, m);
        if (view === "right") content = mirrorSvg(content);
        bake(spriteKey.headBase(head, view, skin, covered), content);
      }
    }
  }
}

// ---- волосы (hiddenBun-вариант только для шиньона) ----
for (const style of HAIR_STYLES) {
  for (const color of HAIR_TONES) {
    for (const head of HEAD_SHAPES) {
      for (const view of ATLAS_VIEWS) {
        const flags = style === "bun" ? [false, true] : [false];
        for (const hiddenBun of flags) {
          const params = p({
            head,
            hairColor: color,
            hairStyle: style as HairStyle,
            headwear: hiddenBun ? "helm" : "none",
          });
          const m = bodyMetrics(params, view);
          let content = hairLayer(params, m, "a");
          if (view === "right") content = mirrorSvg(content);
          bake(spriteKey.hair(style, color, head, view, hiddenBun), content);
        }
      }
    }
  }
}

// ---- оружие (канонический якорь + хваты) ----
for (const id of ATLAS_WEAPONS) {
  for (const view of ATLAS_VIEWS) {
    const params = p({ weapon: id as WeaponItem });
    const m = bodyMetrics(params, view);
    const item = VISUALS.weapon[id as WeaponItem];
    const layers = item[WEAPON_METHOD[view]](
      params,
      m,
      "a",
      catalog.get(id)?.colors ?? item.colors,
    );
    const content = layers
      .filter((l) => l.part === "weaponRight")
      .map((l) => l.svg)
      .join("\n");
    if (!content.trim()) continue;
    bake(spriteKey.weapon("weaponRight", id, view), content, {
      anchor: itemAnchor(view, m, "weaponRight"),
      grips: mergeGrips(layers),
    });
  }
}

// ---- щит (слот левой руки) ----
for (const id of ATLAS_SHIELDS) {
  for (const view of ATLAS_VIEWS) {
    const params = p({ shield: id as ShieldItem });
    const m = bodyMetrics(params, view);
    const item = VISUALS.shield[id as ShieldItem];
    const layers = item[WEAPON_METHOD[view]](
      params,
      m,
      "a",
      catalog.get(id)?.colors ?? item.colors,
    );
    const content = layers
      .filter((l) => l.part === "weaponLeft")
      .map((l) => l.svg)
      .join("\n");
    if (!content.trim()) continue;
    bake(spriteKey.weapon("weaponLeft", id, view), content, {
      anchor: itemAnchor(view, m, "weaponLeft"),
      grips: mergeGrips(layers),
    });
  }
}

// ---- кисть ----
for (const skin of SKIN_TONES) {
  const content = `<circle cx="8" cy="8" r="2.5" fill="${skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
  bake(spriteKey.hand(skin), content, { anchor: { x: 8, y: 8 } });
}

// ---- упаковка в PNG + манифест ----
const sorted = [...pending.values()].sort((a, b) => b.h - a.h || b.w - a.w);
let cursorX = PAD;
let cursorY = PAD;
let rowH = 0;
const placed: { cell: PendingCell; x: number; y: number }[] = [];
for (const cell of sorted) {
  if (cell.w + PAD * 2 > ATLAS_WIDTH) {
    throw new Error(`Ячейка ${cell.key} шире атласа: ${cell.w}px`);
  }
  if (cursorX + cell.w + PAD > ATLAS_WIDTH) {
    cursorX = PAD;
    cursorY += rowH + PAD;
    rowH = 0;
  }
  placed.push({ cell, x: cursorX, y: cursorY });
  cursorX += cell.w + PAD;
  rowH = Math.max(rowH, cell.h);
}
const usedHeight = cursorY + rowH + PAD;
let atlasHeight = 1;
while (atlasHeight < usedHeight) atlasHeight *= 2;
if (atlasHeight > 4096) {
  throw new Error(`Атлас не влез: ${ATLAS_WIDTH}×${atlasHeight} (нужно ${usedHeight}px)`);
}

const atlas = new PNG({ width: ATLAS_WIDTH, height: atlasHeight });
atlas.data.fill(0);
const cells: Record<string, AtlasCell> = {};
for (const { cell, x, y } of placed) {
  for (let row = 0; row < cell.h; row++) {
    const from = row * cell.w * 4;
    const to = ((y + row) * ATLAS_WIDTH + x) * 4;
    atlas.data.set(cell.pixels.subarray(from, from + cell.w * 4), to);
  }
  const out: AtlasCell = {
    x,
    y,
    w: cell.w,
    h: cell.h,
    vx: cell.meta.vx,
    vy: cell.meta.vy,
  };
  if (cell.meta.anchor) out.anchor = cell.meta.anchor;
  if (cell.meta.grips) out.grips = cell.meta.grips;
  cells[cell.key] = out;
}

const manifest: AtlasManifest = {
  width: ATLAS_WIDTH,
  height: atlasHeight,
  pxPerUnit: ATLAS_PX_PER_UNIT,
  cells,
};

const outDir = resolve(process.cwd(), "public");
writeFileSync(resolve(outDir, CHAR_ATLAS_URL), PNG.sync.write(atlas));
writeFileSync(resolve(outDir, CHAR_ATLAS_MANIFEST_URL), JSON.stringify(manifest));
const bytes = PNG.sync.write(atlas).length;
console.log(
  `атлас частей: ${ATLAS_WIDTH}×${atlasHeight} (${(bytes / 1024).toFixed(0)} КБ), ячеек: ${placed.length}, ${ATLAS_PX_PER_UNIT} px/ед. viewBox`,
);
if (failures.length) {
  console.error(`ошибок растеризации: ${failures.length}`);
  for (const f of failures.slice(0, 10)) console.error(" ", f);
  process.exitCode = 1;
}
