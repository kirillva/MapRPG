import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { buildCatalog } from "../../characters/items";
import type { CharacterParams } from "../../characters/params";
import { createTestEngine } from "../../testUtils";
import { Character } from "./character";
import { BAR_WIDTH, HealthBarDebug } from "./healthBarDebug";

const params: CharacterParams = {
  torso: "standard",
  head: "round",
  gender: "male",
  outfit: "none",
  skin: "#e8b48c",
  hairColor: "#7a5230",
  hairStyle: "short",
  headwear: "none",
  weapon: "none",
  shield: "none",
};

const catalog = buildCatalog("");

describe("HealthBarDebug", () => {
  it("строит подложку и полосу по bandaм hp, позиция над верхом футпринта", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const full = new Character("full", 10, 10, params, catalog, "blue");
      const hurt = new Character("hurt", 20, 10, params, catalog, "blue");
      hurt.takeDamage(10); // 10/20 = 0.5 → жёлтый
      const dying = new Character("dying", 30, 10, params, catalog, "blue");
      dying.takeDamage(16); // 4/20 = 0.2 → красный
      const dead = new Character("dead", 40, 10, params, catalog, "blue");
      dead.takeDamage(20); // 0 hp → мёртвый, шкалы нет
      const bars = new HealthBarDebug(scene);
      bars.update([full, hurt, dying, dead]);

      // 3 живых персонажа: 3 квада подложки
      expect(bars.bg.getTotalVertices()).toBe(12);
      // banda: full → high, hurt → mid, dying → low
      expect(bars.fillHigh.getTotalVertices()).toBe(4);
      expect(bars.fillMid.getTotalVertices()).toBe(4);
      expect(bars.fillLow.getTotalVertices()).toBe(4);

      // подложка full: x 10.5..12.5 (по центру футпринта),
      // z 16.25..16.55 (над верхом спрайта: row + 6 + 0.25)
      const positions = bars.bg.getVerticesData("position");
      expect(positions).not.toBeNull();
      expect(positions![0]).toBe(10.5);
      expect(positions![2]).toBe(16.25);
      expect(positions![3]).toBe(12.5);
      expect(positions![8]).toBeCloseTo(16.55, 5);

      // полоса full: вся ширина (hp полон)
      const high = bars.fillHigh.getVerticesData("position");
      expect(high![3] - high![0]).toBeCloseTo(BAR_WIDTH, 5);
      // полоса dying: 20% ширины
      const low = bars.fillLow.getVerticesData("position");
      expect(low![3] - low![0]).toBeCloseTo(BAR_WIDTH * 0.2, 5);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });

  it("выключается флагом отладки", () => {
    const engine = createTestEngine();
    const scene = new Scene(engine);
    try {
      const hero = new Character("hero", 10, 10, params, catalog, "blue");
      const bars = new HealthBarDebug(scene);
      bars.update([hero]);
      expect(bars.visible).toBe(false);
      bars.setEnabled(true);
      expect(bars.bg.isVisible).toBe(true);
      bars.setEnabled(false);
      expect(bars.bg.isVisible).toBe(false);
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
});