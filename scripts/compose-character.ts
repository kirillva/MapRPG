/**
 * Композит персонажа из базовой фигуры и слоёв-деталей (порядок слоёв =
 * порядок наложения, снизу вверх). Проверка конвейера «сборка из слоёв»
 * и заготовка продакшен-сборки спрайтов.
 *
 * Запуск:
 *   npx tsx scripts/compose-character.ts --base=<png> --layers=<png,png,...> --out=<png>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";

function read(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

const args = process.argv.slice(2);
const flags = new Map<string, string>();
for (const arg of args) {
  const match = /^--([^=]+)=(.*)$/.exec(arg);
  if (match) {
    flags.set(match[1], match[2]);
  }
}
const basePath = flags.get("base");
const layersArg = flags.get("layers");
const outPath = flags.get("out");
if (!basePath || !outPath) {
  console.error("usage: compose-character.ts --base=<png> --layers=<png,...> --out=<png>");
  process.exit(1);
}

const out = read(basePath);
const layers = (layersArg ?? "").split(",").filter(Boolean).map((p) => read(resolve(process.cwd(), p)));
const clip = !flags.has("no-clip");

for (const layer of layers) {
  if (layer.width !== out.width || layer.height !== out.height) {
    console.error(`размер слоя не совпадает с базой`);
    process.exit(1);
  }
  for (let p = 0; p < layer.data.length / 4; p++) {
    if (layer.data[p * 4 + 3] > 0) {
      const i = p * 4;
      out.data[i] = layer.data[i];
      out.data[i + 1] = layer.data[i + 1];
      out.data[i + 2] = layer.data[i + 2];
      out.data[i + 3] = layer.data[i + 3];
    }
  }
}

/**
 * Внутренность силуэта слоёв: непрозрачные пиксели + дырки внутри них (лицо,
 * просветы). Заливка снаружи через прозрачные пиксели; всё недостижимое = interior.
 */
function interiorMask(layers: PNG[]): Uint8Array {
  const w = layers[0].width;
  const h = layers[0].height;
  const opaque = new Uint8Array(w * h);
  for (const layer of layers) {
    for (let p = 0; p < opaque.length; p++) {
      if (layer.data[p * 4 + 3] > 0) {
        opaque[p] = 1;
      }
    }
  }
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) {
      return;
    }
    const p = y * w + x;
    if (!opaque[p] && !outside[p]) {
      outside[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length > 0) {
    const p = stack.pop()!;
    const x = p % w;
    const y = (p - x) / w;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }
  const interior = new Uint8Array(w * h);
  for (let p = 0; p < interior.length; p++) {
    interior[p] = outside[p] ? 0 : 1;
  }
  return interior;
}

if (clip && layers.length > 0) {
  const fillPath = flags.get("fill");
  if (fillPath) {
    // правильный clip: база видна везде, где у заправки есть контент (одежда
    // или magenta-тело под ней) и скрыта там, где заправка пуста (фон).
    // Дырки, касающиеся края силуэта (голова, кисти), остаются видимыми.
    const fill = read(resolve(process.cwd(), fillPath));
    for (let p = 0; p < fill.data.length / 4; p++) {
      if (fill.data[p * 4 + 3] === 0 && out.data[p * 4 + 3] > 0) {
        out.data[p * 4 + 3] = 0;
      }
    }
  } else {
    // база видна только внутри силуэта одежды: снаружи (вылезшая рука и т.п.) — прячем
    const interior = interiorMask(layers);
    for (let p = 0; p < interior.length; p++) {
      if (!interior[p] && out.data[p * 4 + 3] > 0) {
        out.data[p * 4 + 3] = 0;
      }
    }
  }
}

writeFileSync(resolve(process.cwd(), outPath), PNG.sync.write(out));
console.log(`композит записан: ${outPath} (база + ${layers.length} слоя)`);