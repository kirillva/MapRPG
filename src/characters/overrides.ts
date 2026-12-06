/**
 * Ручные офсеты позиций оружия и кистей: ключ = вид + weapon + shield
 * (у каждого оружия свои настройки). localStorage; в Node-скриптах
 * localStorage нет — офсеты нулевые.
 */

export interface Offsets {
  dx: number;
  dy: number;
}

export interface ViewOverrides {
  weaponLeft: Offsets;
  weaponRight: Offsets;
  handLeft: Offsets;
  handRight: Offsets;
}

export type Overrides = Record<string, ViewOverrides>;

const KEY = "mapmove.charOverrides";

const zero = (): Offsets => ({ dx: 0, dy: 0 });
const emptyView = (): ViewOverrides => ({
  weaponLeft: zero(),
  weaponRight: zero(),
  handLeft: zero(),
  handRight: zero(),
});

function hasStorage(): boolean {
  return typeof localStorage !== "undefined";
}

function loadOverrides(): Overrides {
  if (!hasStorage()) return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Overrides;
  } catch {
    return {};
  }
}

/** Ключ хранилища: вид + оружие + щит (свой набор настроек на каждый элемент). */
export function overridesKey(view: string, weapon: string, shield: string): string {
  return `${view}|${weapon}|${shield}`;
}

/** Офсеты набора; пустые — если ещё не настраивались; мерж с дефолтом. */
export function viewOverrides(view: string, weapon = "none", shield = "none"): ViewOverrides {
  const stored = loadOverrides()[overridesKey(view, weapon, shield)];
  return stored ? { ...emptyView(), ...stored } : emptyView();
}

export function setViewOverrides(
  view: string,
  weapon: string,
  shield: string,
  entry: ViewOverrides,
): void {
  if (!hasStorage()) return;
  const all = loadOverrides();
  all[overridesKey(view, weapon, shield)] = entry;
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** Сброс офсетов набора. */
export function resetViewOverrides(view: string, weapon: string, shield: string): void {
  if (!hasStorage()) return;
  const all = loadOverrides();
  delete all[overridesKey(view, weapon, shield)];
  localStorage.setItem(KEY, JSON.stringify(all));
}
