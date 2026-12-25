import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCatalog } from "./items";
import { characterHandPositions } from "./characterSvg";
import {
  computeCharacterPose,
  resolveCharacterSprite,
  transformLayerPoint,
  type ResolvedSprite,
} from "./characterSprite";
import type { AtlasManifest } from "./atlasTypes";
import type { CharacterParams, View } from "./params";
import type { ViewOverrides } from "./overrides";

const catalog = buildCatalog(readFileSync(resolve(process.cwd(), "data", "items.csv"), "utf8"));
const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), "public", "character-atlas.json"), "utf8"),
) as AtlasManifest;

const ZERO: ViewOverrides = {
  weaponLeft: { dx: 0, dy: 0 },
  weaponRight: { dx: 0, dy: 0 },
  handLeft: { dx: 0, dy: 0 },
  handRight: { dx: 0, dy: 0 },
};

const BASE: CharacterParams = {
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

const VIEWS: readonly View[] = ["front", "back", "side", "right"];

function handCenter(sprite: ResolvedSprite, part: "handLeft" | "handRight"): { x: number; y: number } {
  const layer = sprite.layers.find((l) => l.part === part);
  if (!layer) throw new Error(`нет слоя ${part}`);
  const anchor = layer.cell.anchor ?? { x: 0, y: 0 };
  return { x: anchor.x + layer.dx, y: anchor.y + layer.dy };
}

describe("resolveCharacterSprite (атлас частей)", () => {
  it("собирает базовые слои персонажа из атласа", () => {
    const sprite = resolveCharacterSprite(BASE, "front", ZERO, manifest, catalog);
    const parts = sprite.layers.map((l) => l.part);
    expect(parts).toContain("base");
    expect(parts).toContain("torso");
    expect(parts).toContain("outfit");
    expect(parts).toContain("headBase");
    expect(parts).toContain("hair");
    expect(parts).toContain("handLeft");
    expect(parts).toContain("handRight");
    expect(parts).toContain("weaponRight");
    expect(parts).toContain("weaponLeft");
    for (const layer of sprite.layers) {
      expect(layer.cell.w).toBeGreaterThan(0);
      expect(layer.cell.h).toBeGreaterThan(0);
    }
  });

  it("покрывает все элементы каталога во всех видах (ячейки есть в манифесте)", () => {
    const combos = [
      { outfit: "none", headwear: "hood", weapon: "staff", shield: "none" },
      { outfit: "armor", headwear: "helm", weapon: "axe", shield: "shield" },
      { outfit: "robe", headwear: "hat", weapon: "spear", shield: "none" },
      { outfit: "tunic", headwear: "none", weapon: "bow", shield: "shield" },
      { outfit: "chainmail", headwear: "hood", weapon: "none", shield: "none" },
    ] as const;
    for (const combo of combos) {
      for (const view of VIEWS) {
        for (const torso of ["broad", "standard", "narrow"] as const) {
          for (const head of ["round", "oval", "square"] as const) {
            const p: CharacterParams = { ...BASE, ...combo, torso, head };
            const sprite = resolveCharacterSprite(p, view, ZERO, manifest, catalog);
            const parts = new Set(sprite.layers.map((l) => l.part));
            expect(parts.has("base")).toBe(true);
            expect(parts.has("torso")).toBe(true);
            expect(parts.has("headBase")).toBe(true);
            expect(parts.has("handLeft")).toBe(true);
            expect(parts.has("handRight")).toBe(true);
            if (combo.outfit !== "none") expect(parts.has("outfit")).toBe(true);
            if (combo.weapon !== "none") expect(parts.has("weaponRight")).toBe(true);
            if (combo.shield !== "none") expect(parts.has("weaponLeft")).toBe(true);
          }
        }
      }
    }
  });

  it("кисти из атласа совпадают с хватами SVG-системы (включая зеркало right)", () => {
    const weapons = ["sword", "bow", "staff", "spear", "axe", "none"] as const;
    const shields = ["none", "shield"] as const;
    for (const view of VIEWS) {
      for (const weapon of weapons) {
        for (const shield of shields) {
          const p: CharacterParams = { ...BASE, weapon, shield };
          const oldHands = characterHandPositions(p, view, catalog, ZERO);
          const sprite = resolveCharacterSprite(p, view, ZERO, manifest, catalog);
          expect(handCenter(sprite, "handLeft").x).toBeCloseTo(oldHands.handLeft.x, 2);
          expect(handCenter(sprite, "handLeft").y).toBeCloseTo(oldHands.handLeft.y, 2);
          expect(handCenter(sprite, "handRight").x).toBeCloseTo(oldHands.handRight.x, 2);
          expect(handCenter(sprite, "handRight").y).toBeCloseTo(oldHands.handRight.y, 2);
        }
      }
    }
  });

  it("смена экипировки меняет ячейку одежды/оружия без пересборки атласа", () => {
    const tunic = resolveCharacterSprite(
      { ...BASE, outfit: "tunic" },
      "front",
      ZERO,
      manifest,
      catalog,
    );
    const armor = resolveCharacterSprite(
      { ...BASE, outfit: "armor" },
      "front",
      ZERO,
      manifest,
      catalog,
    );
    const tunicCell = tunic.layers.find((l) => l.part === "outfit")!.cell;
    const armorCell = armor.layers.find((l) => l.part === "outfit")!.cell;
    expect(tunicCell).not.toBe(armorCell);

    const sword = resolveCharacterSprite({ ...BASE, weapon: "sword" }, "front", ZERO, manifest, catalog);
    const staff = resolveCharacterSprite({ ...BASE, weapon: "staff" }, "front", ZERO, manifest, catalog);
    expect(sword.layers.find((l) => l.part === "weaponRight")!.cell).not.toBe(
      staff.layers.find((l) => l.part === "weaponRight")!.cell,
    );
  });

  it("двуручный посох сажает обе кисти на одну руку-кость, щит перекрывает левый хват", () => {
    const staff = resolveCharacterSprite(
      { ...BASE, weapon: "staff", shield: "none" },
      "front",
      ZERO,
      manifest,
      catalog,
    );
    const bR = staff.layers.find((l) => l.part === "handRight")!.bone;
    const bL = staff.layers.find((l) => l.part === "handLeft")!.bone;
    expect(bL).toBe(bR);
    expect(bR).not.toBe("head");

    const withShield = resolveCharacterSprite(
      { ...BASE, weapon: "staff", shield: "shield" },
      "front",
      ZERO,
      manifest,
      catalog,
    );
    expect(withShield.layers.find((l) => l.part === "handLeft")!.bone).not.toBe(
      withShield.layers.find((l) => l.part === "weaponRight")!.bone,
    );
  });
});

describe("idle/rig анимация", () => {
  it("idle двигает голову и руки, основание остаётся статичным", () => {
    const p: CharacterParams = { ...BASE, weapon: "sword", shield: "shield" };
    const sprite = resolveCharacterSprite(p, "front", ZERO, manifest, catalog);
    const a = computeCharacterPose(sprite.rig, 0, 0.4, false);
    const b = computeCharacterPose(sprite.rig, 0.8, 0.4, false);
    expect(a.head.angle).not.toBeCloseTo(b.head.angle, 4);
    expect(a.armL.angle).not.toBeCloseTo(b.armL.angle, 4);
    expect(a.armR.angle).not.toBeCloseTo(b.armR.angle, 4);

    // статичная кость не меняет точку
    const pt = transformLayerPoint(10, 20, "static", a);
    expect(pt).toEqual({ x: 10, y: 20 });
    // голова вращается вокруг своего пивота
    const hp = transformLayerPoint(sprite.rig.head.x, sprite.rig.head.y, "head", a);
    expect(hp.x).toBeCloseTo(sprite.rig.head.x + a.head.tx, 5);
    expect(hp.y).toBeCloseTo(sprite.rig.head.y + a.head.ty, 5);
  });

  it("ходьба даёт другой мах рук, чем idle", () => {
    const rig = { head: { x: 32, y: 22 }, armL: { x: 20, y: 29 }, armR: { x: 44, y: 29 } };
    const idle = computeCharacterPose(rig, 1.2, 0.3, false);
    const walk = computeCharacterPose(rig, 1.2, 0.3, true);
    expect(idle.armL.angle).not.toBeCloseTo(walk.armL.angle, 3);
    expect(Math.abs(walk.armL.angle)).toBeGreaterThan(Math.abs(idle.armL.angle));
  });
});
