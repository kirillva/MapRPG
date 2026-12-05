/**
 * Шаблон персонажа из сгенерированной базовой фигуры: контур по силуэту.
 *
 * Вход — PNG с фигурой на прозрачном фоне; выход — контурная обводка силуэта
 * (шаблон для edit_image «fill strictly inside the outline»). Геометрию даёт
 * модель, фиксацию — код: все заправки шаблона совпадают по силуэту побайтово.
 *
 * Запуск: npx tsx scripts/make-template-from-figure.ts <figure.png> <out.png>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const ALPHA_THRESHOLD = 8;
const MIN_COMPONENT = 64;

function read(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

function silhouetteMask(src: PNG): Uint8Array {
  const mask = new Uint8Array(src.width * src.height);
  for (let p = 0; p < mask.length; p++) {
    mask[p] = src.data[p * 4 + 3] > ALPHA_THRESHOLD ? 1 : 0;
  }
  return mask;
}

/** Связные компоненты маски; возвращаем метки и размеры. */
function components(mask: Uint8Array, w: number, h: number): { labels: Int32Array; sizes: number[] } {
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
  return { labels, sizes };
}

/** Контур: пиксели маски, у которых есть сосед 4-связи вне маски. */
function contourMask(src: PNG): Uint8Array {
  const { width: w, height: h } = src;
  const mask = silhouetteMask(src);

  // убираем мелкий мусор (шум альфы), оставляем основную фигуру
  const { labels, sizes } = components(mask, w, h);
  let largest = 0;
  for (let i = 1; i < sizes.length; i++) {
    if (sizes[i] > sizes[largest]) {
      largest = i;
    }
  }
  const clean = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) {
    clean[p] = mask[p] && sizes[labels[p]] >= MIN_COMPONENT && labels[p] === largest ? 1 : 0;
  }

  const contour = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!clean[p]) {
        continue;
      }
      const outside =
        x === 0 ||
        y === 0 ||
        x === w - 1 ||
        y === h - 1 ||
        !clean[p - 1] ||
        !clean[p + 1] ||
        !clean[p - w] ||
        !clean[p + w];
      if (outside) {
        contour[p] = 1;
      }
    }
  }
  return contour;
}

const [figurePath, outPath] = process.argv.slice(2);
if (!figurePath || !outPath) {
  console.error("usage: tsx make-template-from-figure.ts <figure.png> <out.png>");
  process.exit(1);
}

const src = read(figurePath);
const contour = contourMask(src);

const out = new PNG({ width: src.width, height: src.height });
out.data.fill(0);
let pixels = 0;
for (let p = 0; p < contour.length; p++) {
  if (contour[p]) {
    pixels++;
    const i = p * 4;
    out.data[i] = 0x2a;
    out.data[i + 1] = 0x2a;
    out.data[i + 2] = 0x2a;
    out.data[i + 3] = 255;
  }
}
writeFileSync(outPath, PNG.sync.write(out));
console.log(`шаблон из фигуры: ${outPath}, контурных пикселей: ${pixels}`);