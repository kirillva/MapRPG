/**
 * Реестр предметов: константы id и экземпляры-классы по kind + склейка с
 * CSV-характеристиками и цветами. Новый элемент = класс в этом каталоге +
 * регистрация здесь + строка в data/items.csv (правило AGENTS.md).
 * Апгрейд существующего элемента — наследование класса (extends).
 */
import type { HeadwearItem, ItemKind, ItemPalette, ItemStats, OutfitItem, ShieldItem, WeaponItem } from "./types";
import type { ItemBase } from "./base";
import { parseCsv, type CsvRow } from "../../utils/csv";
import { Armor } from "./armor";
import { Robe } from "./robe";
import { Tunic } from "./tunic";
import { Chainmail } from "./chainmail";
import { NoneItem } from "./none";
import { Hood } from "./hood";
import { Hat } from "./hat";
import { Helm } from "./helm";
import { Shield } from "./shield";
import { Sword } from "./sword";
import { Bow } from "./bow";
import { Staff } from "./staff";
import { Spear } from "./spear";
import { Axe } from "./axe";

/** Константы id по kind. */
export const OUTFIT_IDS = { NONE: "none", ARMOR: "armor", ROBE: "robe", TUNIC: "tunic", CHAINMAIL: "chainmail" } as const;
export const HEADWEAR_IDS = { NONE: "none", HOOD: "hood", HAT: "hat", HELM: "helm" } as const;
export const WEAPON_IDS = {
  NONE: "none",
  SWORD: "sword",
  BOW: "bow",
  STAFF: "staff",
  SPEAR: "spear",
  AXE: "axe",
} as const;
export const SHIELD_IDS = { NONE: "none", SHIELD: "shield" } as const;

/** Зарегистрированные элементы (экземпляры базового класса). */
export const VISUALS: {
  outfit: Record<OutfitItem, ItemBase>;
  headwear: Record<HeadwearItem, ItemBase>;
  weapon: Record<WeaponItem, ItemBase>;
  shield: Record<ShieldItem, ItemBase>;
} = {
  outfit: {
    none: new NoneItem(),
    armor: new Armor(),
    robe: new Robe(),
    tunic: new Tunic(),
    chainmail: new Chainmail(),
  },
  headwear: { none: new NoneItem(), hood: new Hood(), hat: new Hat(), helm: new Helm() },
  weapon: {
    none: new NoneItem(),
    sword: new Sword(),
    bow: new Bow(),
    staff: new Staff(),
    spear: new Spear(),
    axe: new Axe(),
  },
  shield: { none: new NoneItem(), shield: new Shield() },
};

export function defaultStats(): ItemStats {
  return { armor: 0, weight: 0, price: 0 };
}

function statsOf(row: CsvRow | undefined): ItemStats {
  if (!row) return defaultStats();
  return {
    armor: Number(row.armor) || 0,
    weight: Number(row.weight) || 0,
    price: Number(row.price) || 0,
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

function paletteOf(fallback: ItemPalette, row: CsvRow | undefined): ItemPalette {
  if (!row) return fallback;
  const pick = (value: string | undefined, base: string): string =>
    value && HEX.test(value) ? value : base;
  return {
    primary: pick(row.primary, fallback.primary),
    secondary: pick(row.secondary, fallback.secondary),
    accent: pick(row.accent, fallback.accent),
  };
}

export interface CatalogEntry {
  id: string;
  kind: ItemKind;
  stats: ItemStats;
  /** Палитра: дефолт класса, переопределённый колонками CSV. */
  colors: ItemPalette;
}

/** Каталог = визуал (реестр) + характеристики и цвета (CSV) по id. */
export function buildCatalog(csv: string): Map<string, CatalogEntry> {
  const rows = parseCsv(csv);
  const known = new Set<string>([
    ...Object.keys(VISUALS.outfit),
    ...Object.keys(VISUALS.headwear),
    ...Object.keys(VISUALS.weapon),
    ...Object.keys(VISUALS.shield),
  ]);
  for (const id of rows.keys()) {
    if (!known.has(id)) throw new Error(`items.csv: неизвестный элемент "${id}"`);
  }
  const out = new Map<string, CatalogEntry>();
  for (const kind of ["outfit", "headwear", "weapon", "shield"] as const) {
    for (const id of Object.keys(VISUALS[kind])) {
      const visual = (VISUALS[kind] as Record<string, ItemBase>)[id];
      out.set(id, {
        id,
        kind,
        stats: statsOf(rows.get(id)),
        colors: paletteOf(visual.colors, rows.get(id)),
      });
    }
  }
  return out;
}
