/**
 * Поле поверхности земли (вариант A): непрерывные мировые поля для
 * цвета и семантических типов (трава/земля/тропа).
 *
 * Важно: вычисляется в МИРОВЫХ координатах (в тайлах), поэтому одинаковая
 * точка на границе соседних чанков/тайлов получает один и тот же цвет —
 * швов и «клеточности» нет. Модуль чистый: без Babylon и Node.
 */
import { valueNoise } from "./noise";

export type GroundKind = "grass" | "dirt" | "path";

export type Rgb = readonly [number, number, number];

/** Масштабы полей (в тайлах). */
const TONE_SCALE = 34; // крупные оттенки луга
const MICRO_SCALE = 12; // мелкая вариация тона
const DRY_SCALE = 40; // сухие/оливковые пятна
const DIRT_SCALE = 20; // земляные пятна
const PATH_SCALE = 44; // тропа
const WARP_SCALE = 46; // домен-варп: органические границы пятен
const WARP_AMOUNT = 11;

/** Порог семантической земли (доля площади как в прежнем генераторе). */
const DIRT_KIND_THRESHOLD = 0.78;
/** Узкий мягкий край земли для цвета: чёткая, но не ступенчатая граница. */
const DIRT_EDGE_IN = 0.755;
const DIRT_EDGE_OUT = 0.795;

/**
 * Полуширина ленты тропы (семантика) и зона мягкого края (цвет).
 * Дорога ориентировочно ~6 тайлов в толщину (два персонажа 3×3 могут
 * разминуться), но ширина плавает по ситуации — может быть и больше.
 */
const PATH_KIND_BAND = 0.064;
const PATH_EDGE_INNER = 0.061;
const PATH_EDGE_OUTER = 0.068;

/** Приглушённая природная палитра (ближе к 002.png). */
function hex(color: string): Rgb {
  const n = parseInt(color.slice(1), 16);
  return [((n >> 16) & 0xff) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255];
}

const GRASS_DARK = hex("#4b6b35");
const GRASS_BASE = hex("#5b7f3f");
const GRASS_LIGHT = hex("#6f944d");
const GRASS_DRY = hex("#7f8a4d");
const DIRT_DARK = hex("#6d5a3c");
const DIRT_LIGHT = hex("#897350");
const PATH_DARK = hex("#8a7350");
const PATH_LIGHT = hex("#a99169");

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const scaleRgb = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** Плавный порог 0..1: 0 левее e0, 1 правее e1. */
function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** Смещение точки домен-варпом (общее для земли и тропы). */
function warped(seed: number, x: number, z: number): readonly [number, number] {
  const ox = (valueNoise(seed + 101, x / WARP_SCALE, z / WARP_SCALE) - 0.5) * 2 * WARP_AMOUNT;
  const oz = (valueNoise(seed + 103, x / WARP_SCALE, z / WARP_SCALE) - 0.5) * 2 * WARP_AMOUNT;
  return [x + ox, z + oz];
}

/** Значение поля земли в [0,1] (выше порога — земля). */
function dirtField(seed: number, x: number, z: number): number {
  const [wx, wz] = warped(seed, x, z);
  return valueNoise(seed + 51, wx / DIRT_SCALE, wz / DIRT_SCALE);
}

/** Полуширина ленты тропы: |noise - 0.5| (меньше — ближе к оси тропы). */
function pathBand(seed: number, x: number, z: number): number {
  const [wx, wz] = warped(seed, x, z);
  return Math.abs(valueNoise(seed + 37, wx / PATH_SCALE, wz / PATH_SCALE) - 0.5);
}

/** Семантический тип поверхности в точке (для ID тайлов/проходимости). */
export function groundKindAt(seed: number, x: number, z: number): GroundKind {
  if (pathBand(seed, x, z) < PATH_KIND_BAND) return "path";
  if (dirtField(seed, x, z) > DIRT_KIND_THRESHOLD) return "dirt";
  return "grass";
}

/** Цвет травы: мягкие крупные оттенки + мелкая вариация + редкие сухие пятна. */
function grassColor(seed: number, x: number, z: number): Rgb {
  const tone = valueNoise(seed + 11, x / TONE_SCALE, z / TONE_SCALE);
  const micro = valueNoise(seed + 23, x / MICRO_SCALE, z / MICRO_SCALE);
  const t = clamp01((tone - 0.18) / 0.64);
  const base = t < 0.5 ? mix(GRASS_DARK, GRASS_BASE, t * 2) : mix(GRASS_BASE, GRASS_LIGHT, (t - 0.5) * 2);
  const shaded = scaleRgb(base, 0.95 + micro * 0.1);
  // сухие/оливковые пятна с более чёткой границей (без размытых облаков)
  const dry = smoothstep(0.66, 0.74, valueNoise(seed + 71, x / DRY_SCALE, z / DRY_SCALE)) * 0.45;
  return mix(shaded, GRASS_DRY, dry);
}

/** Цвет земли с мелкой неоднородностью. */
function dirtColor(seed: number, x: number, z: number): Rgb {
  const m = valueNoise(seed + 67, x / 9, z / 9);
  return mix(DIRT_DARK, DIRT_LIGHT, m);
}

/** Цвет тропы с лёгкой неоднородностью. */
function pathColor(seed: number, x: number, z: number): Rgb {
  const m = valueNoise(seed + 83, x / 8, z / 8);
  return mix(PATH_DARK, PATH_LIGHT, m);
}

/**
 * Гладкий цвет поверхности в мировых координатах (0..1 на канал):
 * трава → земля → тропа с мягкими переходами без границ тайлов.
 */
export function groundColorAt(seed: number, x: number, z: number): Rgb {
  let color = grassColor(seed, x, z);
  const dirt = smoothstep(DIRT_EDGE_IN, DIRT_EDGE_OUT, dirtField(seed, x, z));
  if (dirt > 0) color = mix(color, dirtColor(seed, x, z), dirt);
  const band = pathBand(seed, x, z);
  const path = 1 - smoothstep(PATH_EDGE_INNER, PATH_EDGE_OUTER, band);
  if (path > 0) color = mix(color, pathColor(seed, x, z), path);
  return color;
}
