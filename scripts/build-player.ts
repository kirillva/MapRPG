/**
 * Нарезка спрайтов персонажа из листа 2×2 (assets/player/sheet.png)
 * на четыре спрайта 128×128: front, back, left, right (одна поза на направление).
 *
 * Каждая четверть листа (512×512) обрезается по альфа-плюсу контента и
 * масштабируется nearest-neighbor с сохранением пропорций, центрируется в 128×128.
 *
 * Запуск: npm run build-player
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";

const POSE_SIZE = 128;
const ALPHA_THRESHOLD = 8;
const PADDING = 2;

const SHEET_PATH = resolve(process.cwd(), "assets", "player", "sheet.png");
const OUT_DIR = resolve(process.cwd(), "public", "player");

/** Порядок четвертей листа: front, back, left, right. */
const CELLS: ReadonlyArray<{ col: number; row: number; name: string }> = [
  { col: 0, row: 0, name: "player-front" },
  { col: 1, row: 0, name: "player-back" },
  { col: 0, row: 1, name: "player-left" },
  { col: 1, row: 1, name: "player-right" },
];

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function alphaBounds(png: PNG, offsetX: number, offsetY: number, size: number): Rect | null {
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = ((y + offsetY) * png.width + x + offsetX) * 4;
      if (png.data[i + 3] > ALPHA_THRESHOLD) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < 0) {
    return null;
  }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Ближайший сосед: сохраняем «рубленые» пиксели пиксель-арта. */
function resizeNearest(src: PNG, rect: Rect, outW: number, outH: number): Uint8Array {
  const out = new Uint8Array(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const sx = rect.x + Math.floor((x * rect.w) / outW);
      const sy = rect.y + Math.floor((y * rect.h) / outH);
      const from = (sy * src.width + sx) * 4;
      const to = (y * outW + x) * 4;
      out[to] = src.data[from];
      out[to + 1] = src.data[from + 1];
      out[to + 2] = src.data[from + 2];
      out[to + 3] = src.data[from + 3];
    }
  }
  return out;
}

mkdirSync(OUT_DIR, { recursive: true });

const sheet = PNG.sync.read(readFileSync(SHEET_PATH));
const quadrant = Math.floor(sheet.width / 2);
if (sheet.height !== sheet.width) {
  throw new Error(`Лист должен быть квадратным: ${sheet.width}×${sheet.height}`);
}

for (const cell of CELLS) {
  const offsetX = cell.col * quadrant;
  const offsetY = cell.row * quadrant;
  const bounds = alphaBounds(sheet, offsetX, offsetY, quadrant);
  if (!bounds) {
    throw new Error(`Ячейка ${cell.name}: четверть пустая`);
  }
  const padded: Rect = {
    x: offsetX + Math.max(0, bounds.x - PADDING),
    y: offsetY + Math.max(0, bounds.y - PADDING),
    w: Math.min(quadrant, bounds.w + PADDING * 2),
    h: Math.min(quadrant, bounds.h + PADDING * 2),
  };

  const scale = POSE_SIZE / Math.max(padded.w, padded.h);
  const outW = Math.max(1, Math.round(padded.w * scale));
  const outH = Math.max(1, Math.round(padded.h * scale));
  const sprite = resizeNearest(sheet, padded, outW, outH);

  const canvas = new PNG({ width: POSE_SIZE, height: POSE_SIZE });
  canvas.data.fill(0);
  const left = Math.floor((POSE_SIZE - outW) / 2);
  const top = Math.floor((POSE_SIZE - outH) / 2);
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const from = (y * outW + x) * 4;
      const to = ((y + top) * POSE_SIZE + x + left) * 4;
      canvas.data[to] = sprite[from];
      canvas.data[to + 1] = sprite[from + 1];
      canvas.data[to + 2] = sprite[from + 2];
      canvas.data[to + 3] = sprite[from + 3];
    }
  }

  writeFileSync(resolve(OUT_DIR, `${cell.name}.png`), PNG.sync.write(canvas));
  console.log(`${cell.name}: контент ${bounds.w}×${bounds.h} → ${outW}×${outH} в ${POSE_SIZE}×${POSE_SIZE}`);
}