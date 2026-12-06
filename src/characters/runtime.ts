/**
 * Рантайм-мост браузера: сохранённые настройки персонажа (редактор) +
 * SVG-текстуры поз для игры. Параметры персонажа и офсеты живут в
 * localStorage; каталог предметов подгружается из data/items.csv.
 */
import { characterSvg } from "./characterSvg";
import { buildCatalog, type CatalogEntry } from "./items";
import { viewOverrides, type ViewOverrides } from "./overrides";
import type { CharacterParams, View } from "./params";

const PARAMS_KEY = "mapmove.charParams";

/** Дефолт — town-пресет (игровой персонаж по умолчанию). */
const DEFAULT_PARAMS: CharacterParams = {
  torso: "standard",
  head: "round",
  gender: "male",
  outfit: "tunic",
  skin: "#e8b48c",
  hairColor: "#7a5230",
  hairStyle: "short",
  headwear: "none",
  weapon: "sword",
  shield: "shield",
};

export function loadParams(): CharacterParams {
  if (typeof localStorage === "undefined") return DEFAULT_PARAMS;
  try {
    const stored = JSON.parse(localStorage.getItem(PARAMS_KEY) ?? "null") as CharacterParams | null;
    return stored ? { ...DEFAULT_PARAMS, ...stored } : DEFAULT_PARAMS;
  } catch {
    return DEFAULT_PARAMS;
  }
}

export function saveParams(params: CharacterParams): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(PARAMS_KEY, JSON.stringify(params));
}

let catalog: Map<string, CatalogEntry> = buildCatalog("");

/** Подгрузка каталога (цвета/stats из CSV) до первого рендера персонажа. */
export async function initCharacterRuntime(): Promise<void> {
  try {
    const response = await fetch("/data/items.csv");
    catalog = buildCatalog(await response.text());
  } catch {
    // дефолтные палитры — рабочий fallback
  }
  if (typeof document !== "undefined") {
    try {
      await warmPoseCache();
    } catch {
      // fallback — svg data URL из playerPoseUrl
    }
  }
}

/** Игровая поза → вид персонажа. */
const POSE_VIEW: Record<"front" | "back" | "left" | "right", View> = {
  front: "front",
  back: "back",
  left: "side",
  right: "right",
};

/** SVG → data URL для Image (encodeURIComponent не экранирует "#"). */
function svgUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg).replace(/#/g, "%23")}`;
}

/** Растеризация SVG в PNG data URL через canvas: Babylon надёжно
 *  грузит именно PNG, SVG-data-url в Texture может не появиться. */
function rasterize(svg: string, size: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("canvas 2d unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, size, size);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("svg image failed"));
    img.src = svgUrl(svg);
  });
}

export function currentCatalog(): Map<string, CatalogEntry> {
  return catalog;
}

type Pose = "front" | "back" | "left" | "right";

function overridesFor(params: CharacterParams, view: View): ViewOverrides {
  return viewOverrides(view, params.weapon, params.shield);
}

function cacheKey(pose: Pose, params: CharacterParams, overrides: ViewOverrides): string {
  return `${pose}|${JSON.stringify(params)}|${JSON.stringify(overrides)}`;
}

/** Кеш поз → PNG data URL (по набору параметров + офсетам). */
const rasterCache = new Map<string, string>();

/** PNG data URL позы (асинхронная растеризация SVG через canvas). */
export async function poseDataUrl(
  pose: Pose,
  params: CharacterParams,
  overrides: ViewOverrides,
): Promise<string> {
  const key = cacheKey(pose, params, overrides);
  const hit = rasterCache.get(key);
  if (hit) return hit;
  const svg = characterSvg(params, POSE_VIEW[pose], { size: 256, catalog, overrides });
  const url = await rasterize(svg, 256);
  rasterCache.set(key, url);
  return url;
}

/** Синхронно: только если поза уже растеризована (иначе null). */
export function poseDataUrlSync(
  pose: Pose,
  params: CharacterParams,
  overrides: ViewOverrides,
): string | null {
  return rasterCache.get(cacheKey(pose, params, overrides)) ?? null;
}

/** SVG-текстура позы сохранённого персонажа (ГГ): кеш → fallback svg-url. */
export function playerPoseUrl(pose: Pose): string {
  const params = loadParams();
  const view = POSE_VIEW[pose];
  const cached = poseDataUrlSync(pose, params, overridesFor(params, view));
  if (cached) return cached;
  return svgUrl(
    characterSvg(params, view, { size: 256, catalog, overrides: overridesFor(params, view) }),
  );
}

/** Прогрев кеша поз ГГ (после загрузки каталога). */
async function warmPoseCache(): Promise<void> {
  const poses: Pose[] = ["front", "back", "left", "right"];
  const params = loadParams();
  await Promise.all(
    poses.map(async (pose) => {
      await poseDataUrl(pose, params, overridesFor(params, POSE_VIEW[pose]));
    }),
  );
}
