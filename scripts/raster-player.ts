/**
 * Растеризация SVG-персонажа в игровые спрайты public/player/.
 *
 * Ракурсы игры: front / back / left / right — все четыре берутся из SVG
 * напрямую (right — отдельный анатомический рендер, не зеркало side:
 * окклюзия оружия справа отличается). Диагонали движения мапятся на эти
 * четыре ракурса правилом «вертикаль приоритетнее» (см. poseForStep в
 * src/game/player.ts).
 *
 * Запуск: npx tsx scripts/raster-player.ts <variant> [--size=256]
 * Пример: npx tsx scripts/raster-player.ts town
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";

const args = process.argv.slice(2);
const flags = new Map<string, string>();
const positional: string[] = [];
for (const arg of args) {
  const match = /^--([^=]+)=(.*)$/.exec(arg);
  if (match) {
    flags.set(match[1], match[2]);
  } else if (arg.startsWith("--")) {
    flags.set(arg.slice(2), "");
  } else {
    positional.push(arg);
  }
}
const variant = positional[0];
if (!variant) {
  console.error("usage: raster-player.ts <variant> [--size=256]");
  process.exit(1);
}
const size = Number(flags.get("size") ?? 256);

const SRC = resolve(process.cwd(), "assets", "characters");
const OUT = resolve(process.cwd(), "public", "player");

function raster(view: "front" | "back" | "side" | "right"): PNG {
  const svg = readFileSync(resolve(SRC, `${variant}-${view}.svg`), "utf8");
  return PNG.sync.read(new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
}

const poses: Record<string, PNG> = {
  front: raster("front"),
  back: raster("back"),
  left: raster("side"),
  right: raster("right"),
};

for (const [pose, png] of Object.entries(poses)) {
  writeFileSync(resolve(OUT, `player-${pose}.png`), PNG.sync.write(png));
  console.log(`public/player/player-${pose}.png (${png.width}x${png.height})`);
}