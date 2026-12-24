import { describe, expect, it } from "vitest";
import { characterHandPositions } from "./characterSvg";
import { buildCatalog, VISUALS } from "./items";
import { bodyMetrics } from "./metrics";
import type { CharacterParams } from "./params";
import type { ViewOverrides } from "./overrides";

const catalog = buildCatalog("");

const baseParams: CharacterParams = {
  torso: "standard",
  head: "round",
  gender: "male",
  outfit: "tunic",
  skin: "#e8b48c",
  hairColor: "#7a5230",
  hairStyle: "short",
  headwear: "none",
  weapon: "sword",
  shield: "none",
};

const NO_OVERRIDES: ViewOverrides = {
  weaponLeft: { dx: 0, dy: 0 },
  weaponRight: { dx: 0, dy: 0 },
  handLeft: { dx: 0, dy: 0 },
  handRight: { dx: 0, dy: 0 },
};

describe("хваты предметов (руки следуют за предметом)", () => {
  it("меч задаёт хват правой руки на рукояти", () => {
    const p = { ...baseParams, weapon: "sword" as const };
    const m = bodyMetrics(p, "front");
    const hands = characterHandPositions(p, "front", catalog, NO_OVERRIDES);
    expect(hands.handRight.x).toBeCloseTo(m.torso.handRight.x);
    expect(hands.handRight.y).toBeCloseTo(m.torso.handRight.y - 1);
    // левая рука без щита остаётся на дефолтном якоре
    expect(hands.handLeft.x).toBeCloseTo(m.torso.handLeft.x);
    expect(hands.handLeft.y).toBeCloseTo(m.torso.handLeft.y);
  });

  it("офсет оружия двигает кисть вместе с оружием, офсет кисти — относительно", () => {
    const p = { ...baseParams, weapon: "sword" as const };
    const m = bodyMetrics(p, "front");
    const ov: ViewOverrides = {
      ...NO_OVERRIDES,
      weaponRight: { dx: 4, dy: -2 },
      handRight: { dx: 1, dy: 1 },
    };
    const hands = characterHandPositions(p, "front", catalog, ov);
    expect(hands.handRight.x).toBeCloseTo(m.torso.handRight.x + 5);
    expect(hands.handRight.y).toBeCloseTo(m.torso.handRight.y - 1 - 1);
    expect(hands.handLeft.x).toBeCloseTo(m.torso.handLeft.x);
  });

  it("right-вид — зеркало side, и офсет оружия двигает кисть в ту же сторону", () => {
    const p = { ...baseParams, weapon: "sword" as const };
    const side = characterHandPositions(p, "side", catalog, NO_OVERRIDES);
    const right = characterHandPositions(p, "right", catalog, NO_OVERRIDES);
    expect(right.handRight.x).toBeCloseTo(64 - side.handRight.x);
    expect(right.handRight.y).toBeCloseTo(side.handRight.y);

    const ov: ViewOverrides = { ...NO_OVERRIDES, weaponRight: { dx: 3, dy: 2 } };
    const rightMoved = characterHandPositions(p, "right", catalog, ov);
    expect(rightMoved.handRight.x).toBeCloseTo(64 - side.handRight.x + 3);
    expect(rightMoved.handRight.y).toBeCloseTo(side.handRight.y + 2);
  });

  it("двуручный посох ставит обе кисти на ось древка", () => {
    const p = { ...baseParams, weapon: "staff" as const, shield: "none" as const };
    const m = bodyMetrics(p, "front");
    const hands = characterHandPositions(p, "front", catalog, NO_OVERRIDES);
    // вторая кисть ушла с дефолтного якоря на древко (заметно левее)
    expect(Math.abs(hands.handLeft.x - m.torso.handLeft.x)).toBeGreaterThan(10);
    // кисти на разных высотах оси
    expect(hands.handRight.y - hands.handLeft.y).toBeCloseTo(9);
    expect(hands.handRight.x).not.toBeCloseTo(hands.handLeft.x, 5);
  });

  it("щит занимает левую кисть и перекрывает второй хват посоха", () => {
    const staffOnly = { ...baseParams, weapon: "staff" as const, shield: "none" as const };
    const staffAndShield = { ...staffOnly, shield: "shield" as const };
    const m = bodyMetrics(staffAndShield, "front");
    const without = characterHandPositions(staffOnly, "front", catalog, NO_OVERRIDES);
    const withShield = characterHandPositions(staffAndShield, "front", catalog, NO_OVERRIDES);
    expect(withShield.handLeft.x).toBeCloseTo(m.torso.handLeft.x);
    expect(withShield.handLeft.y).toBeCloseTo(m.torso.handLeft.y);
    expect(withShield.handLeft.x).not.toBeCloseTo(without.handLeft.x, 1);
    // правая рука по-прежнему на посохе
    expect(withShield.handRight.y).toBeCloseTo(without.handRight.y);
  });

  it("предметы без оружия/щита отдают кисти телу (дефолтные якоря)", () => {
    const p = { ...baseParams, weapon: "none" as const, shield: "none" as const };
    const m = bodyMetrics(p, "front");
    const hands = characterHandPositions(p, "front", catalog, NO_OVERRIDES);
    expect(hands.handLeft.x).toBeCloseTo(m.torso.handLeft.x);
    expect(hands.handRight.y).toBeCloseTo(m.torso.handRight.y);
  });

  it("слои оружия несут grips в координатах SVG", () => {
    const p = { ...baseParams, weapon: "sword" as const };
    const m = bodyMetrics(p, "front");
    const layers = VISUALS.weapon.sword.renderFront(p, m, "t", catalog.get("sword")!.colors);
    expect(layers[0].grips?.handRight).toEqual({
      x: m.torso.handRight.x,
      y: m.torso.handRight.y - 1,
    });
  });
});
