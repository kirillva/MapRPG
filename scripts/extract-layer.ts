/**
 * Извлечение слоя-детали диффом двух заправок ОДНОГО шаблона.
 *
 * Дифф считается в полном разрешении исходников (кем хранятся промежуточные
 * результаты генераций — сжатие до игрового размера делается отдельным
 * шагом nearest-даунскейла целым фактором, без промежуточной потери пикселей).
 *
 * Запуск:
 *   npx tsx scripts/extract-layer.ts <variantA.png> <variantB.png> <outPrefix.png>
 *                                    [--threshold=48] [--downscale=8] [--min-component=32]
 *
 * Пишет <outPrefix>-hi.png (слой в полном разрешении) и, если задан
 * --downscale, <outPrefix>-lo.png (тот же слой целочисленным nearest-фактором).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";

function read(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

/** Целочисленный nearest-даунскейл: 2048 → 256 и т.п. без интерполяции. */
function downscaleNearest(src: PNG, factor: number): PNG {
  const w = Math.floor(src.width / factor);
  const h = Math.floor(src.height / factor);
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((y * factor) * src.width + x * factor) * 4;
      const to = (y * w + x) * 4;
      out.data[to] = src.data[from];
      out.data[to + 1] = src.data[from + 1];
      out.data[to + 2] = src.data[from + 2];
      out.data[to + 3] = src.data[from + 3];
    }
  }
  return out;
}

function erode(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let alive = 1;
      for (let dy = -1; dy <= 1 && alive; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || !mask[ny * w + nx]) {
            alive = 0;
            break;
          }
        }
      }
      out[y * w + x] = alive;
    }
  }
  return out;
}

function dilate(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let alive = 0;
      for (let dy = -1; dy <= 1 && !alive; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[ny * w + nx]) {
            alive = 1;
            break;
          }
        }
      }
      out[y * w + x] = alive;
    }
  }
  return out;
}

function cleanComponents(mask: Uint8Array, w: number, h: number, minSize: number): Uint8Array {
  const labels = new Int32Array(mask.length).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start] !== -1) {
      continue;
    }
    const label = next++;
    let size = 0;
    stack.push(start);
    labels[start] = label;
    while (stack.length > 0) {
      const p = stack.pop()!;
      size++;
      const x = p % w;
      const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
            continue;
          }
          const q = ny * w + nx;
          if (mask[q] && labels[q] === -1) {
            labels[q] = label;
            stack.push(q);
          }
        }
      }
    }
    sizes.push(size);
  }
  const out = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) {
    out[p] = mask[p] && sizes[labels[p]] >= minSize ? 1 : 0;
  }
  return out;
}

const args = process.argv.slice(2);
const flags = new Map<string, string>();
const positional: string[] = [];
for (const arg of args) {
  const match = /^--([^=]+)=(.*)$/.exec(arg);
  if (match) {
    flags.set(match[1], match[2]);
  } else if (arg.startsWith("--")) {
    // булев флаг без значения: --chroma
    flags.set(arg.slice(2), "");
  } else {
    positional.push(arg);
  }
}
const chromaMode = flags.has("chroma");
const chromaTol = Number(flags.get("chroma-tol") ?? 140);
let variantAPath: string | undefined;
let variantBPath: string | undefined;
let outPrefixRaw: string | undefined;
if (chromaMode) {
  [variantAPath, outPrefixRaw] = positional;
} else {
  [variantAPath, variantBPath, outPrefixRaw] = positional;
}
if (!variantAPath || !outPrefixRaw || (!chromaMode && !variantBPath)) {
  console.error(
    "usage: extract-layer.ts <a.png> <b.png> <outPrefix.png> [--threshold=N] [--downscale=N] [--min-component=N]\n" +
      "       extract-layer.ts <chromaFill.png> <outPrefix.png> --chroma [--chroma-tol=N] [--min-component=N]",
  );
  process.exit(1);
}
/** «Кожа»: румяный тон лица/кистей (не linen, не волосы, не ткань, не сапоги). */
function isSkinLike(r: number, g: number, b: number): boolean {
  return r >= 190 && g >= 110 && b >= 70 && r - b >= 60 && r - g >= 40 && g >= b;
}

/** Хромакей magenta #FF00FF с допуском (AA и лёгкий шейдинг модели). */
const CHROMA = { r: 255, g: 0, b: 255 };
function isChroma(r: number, g: number, b: number, tol: number): boolean {
  return Math.hypot(r - CHROMA.r, g - CHROMA.g, b - CHROMA.b) <= tol;
}

const threshold = Number(flags.get("threshold") ?? 48);
const downscale = Number(flags.get("downscale") ?? 0);
const minComponent = Number(flags.get("min-component") ?? 32);
const grow = Number(flags.get("grow") ?? 0);

const a = read(variantAPath);
const b = variantBPath ? read(variantBPath) : a;
if (!chromaMode && (a.width !== b.width || a.height !== b.height)) {
  console.error(`размеры версий различаются: ${a.width}×${a.height} vs ${b.width}×${b.height}`);
  process.exit(1);
}

const w = a.width;
const h = a.height;
const mask = new Uint8Array(w * h);
let raw = 0;
for (let p = 0; p < mask.length; p++) {
  const i = p * 4;
  // chroma-режим: слой = непрозрачные пиксели НЕ хромакей magenta
  // (дырки = тело под одеждой; прозрачный фон вне маски)
  const inLayer = chromaMode
    ? a.data[i + 3] > 0 && !isChroma(a.data[i], a.data[i + 1], a.data[i + 2], chromaTol)
    : Math.abs(a.data[i + 3] - b.data[i + 3]) > threshold ||
      Math.abs(a.data[i] - b.data[i]) > threshold ||
      Math.abs(a.data[i + 1] - b.data[i + 1]) > threshold ||
      Math.abs(a.data[i + 2] - b.data[i + 2]) > threshold;
  mask[p] = inLayer ? 1 : 0;
  if (inLayer) {
    raw++;
  }
}

const cleaned = cleanComponents(dilate(erode(mask, w, h), w, h), w, h, minComponent);

// skin-clip: кожа есть и в базе, и в заправке — это тело, а не одежда:
// убираем из слоя куски лица/кистей, перерисованные с другим шейдингом
const skinClip = flags.get("skin-clip") !== "0";
for (let p = 0; p < cleaned.length; p++) {
  if (!cleaned[p]) {
    continue;
  }
  const i = p * 4;
  if (
    skinClip &&
    isSkinLike(a.data[i], a.data[i + 1], a.data[i + 2]) &&
    isSkinLike(b.data[i], b.data[i + 1], b.data[i + 2])
  ) {
    cleaned[p] = 0;
  }
}

// рост маски на N пикселей: съедаёт AA-каймы границ диффа («стругу» базы)
let grown = cleaned;
for (let i = 0; i < grow; i++) {
  grown = dilate(grown, w, h);
}

const hi = new PNG({ width: w, height: h });
hi.data.fill(0);
let kept = 0;
const binarize = flags.get("binarize") !== "0";
for (let p = 0; p < grown.length; p++) {
  if (grown[p]) {
    const i = p * 4;
    const srcA = a.data[i + 3];
    if (srcA === 0) {
      continue;
    }
    // полупрозрачный почти-чёрный пиксель = деcontaminated-кайма сервера → в прозрачность;
    // остальные альфы snapping в 255 (пиксель-арт без полупрозрачных кайм)
    const maxc = Math.max(a.data[i], a.data[i + 1], a.data[i + 2]);
    if (binarize && srcA < 255 && maxc <= 24) {
      continue;
    }
    kept++;
    hi.data[i] = a.data[i];
    hi.data[i + 1] = a.data[i + 1];
    hi.data[i + 2] = a.data[i + 2];
    hi.data[i + 3] = binarize ? 255 : srcA;
  }
}

const outPrefix = resolve(process.cwd(), outPrefixRaw);
if (downscale > 1) {
  writeFileSync(`${outPrefix}-hi.png`, PNG.sync.write(hi));
  const lo = downscaleNearest(hi, downscale);
  writeFileSync(`${outPrefix}-lo.png`, PNG.sync.write(lo));
  console.log(`дифф ${raw} px → слой ${kept} px (${w}×${h})`);
  console.log(`игровой размер: ${lo.width}×${lo.height} (фактор ${downscale}) → ${outPrefix}-lo.png`);
} else {
  // режим отладки: только оригинал разрешения, без сжатий
  writeFileSync(`${outPrefix}.png`, PNG.sync.write(hi));
  console.log(`дифф ${raw} px → слой ${kept} px (${w}×${h}, без сжатия) → ${outPrefix}.png`);
}