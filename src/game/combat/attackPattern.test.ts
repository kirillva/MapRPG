import { describe, expect, it } from "vitest";
import {
  attackCells,
  FACING_BY_POSE,
  rotateOffset,
  SWORD_PATTERN,
} from "./attackPattern";

describe("rotateOffset", () => {
  it("front (экранный вид, без отражения): dx+ = вправо, dy+ = вниз", () => {
    expect(rotateOffset(1, 2, FACING_BY_POSE.front)).toEqual({ x: 1, y: -2 });
  });

  it("back: 180° (dx+ = влево, dy+ = вверх экрана)", () => {
    expect(rotateOffset(1, 2, FACING_BY_POSE.back)).toEqual({ x: -1, y: 2 });
  });

  it("left: вперёд (0,1) уходит на запад (-1,0)", () => {
    expect(rotateOffset(0, 1, FACING_BY_POSE.left)).toEqual({ x: -1, y: 0 });
  });

  it("right: вперёд (0,1) уходит на восток (1,0)", () => {
    expect(rotateOffset(0, 1, FACING_BY_POSE.right)).toEqual({ x: 1, y: 0 });
  });
});

describe("attackCells", () => {
  it("меч: 12 клеток вперёд и влево по экрану (правая рука при front)", () => {
    const cells = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.front);
    expect(cells.length).toBe(12);
    // front: вперёд = row- (вниз экрана); меч в правой руке → экранно влево
    const cols = cells.map((c) => c.col);
    const rows = cells.map((c) => c.row);
    expect(Math.min(...cols)).toBe(98);
    expect(Math.max(...cols)).toBe(101);
    expect(Math.min(...rows)).toBe(97);
    expect(Math.max(...rows)).toBe(99);
  });

  it("back разворачивает паттерн на 180°", () => {
    const front = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.front);
    const back = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.back);
    expect(back.length).toBe(front.length);
    // front (98,97) ↔ back (102,103)
    expect(back.some((c) => c.col === 102 && c.row === 103)).toBe(true);
  });

  it("'@' задаёт начало координат: маска смещается вместе с точкой взгляда", () => {
    // без @ начало — центр (2,2): '1' в (2,4) → offset (0,2) → front (100,98)
    const noMarker = { size: 5, damage: 10, rows: ["00000", "00000", "00000", "00000", "00100"] };
    expect(attackCells(noMarker, 100, 100, FACING_BY_POSE.front)).toEqual([
      { col: 100, row: 98, damage: 11 }, // 10 × (1 + 1×0.1)
    ]);
    // с @ в (2,1) начало смещается: offset (0,3) → front (100,97)
    const withMarker = { size: 5, damage: 10, rows: ["00000", "00@00", "00000", "00000", "00100"] };
    expect(attackCells(withMarker, 100, 100, FACING_BY_POSE.front)).toEqual([
      { col: 100, row: 97, damage: 11 },
    ]);
  });

  it("цифра силы модулирует урон вокруг базы (×1.1..×1.9)", () => {
    const cells = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.front);
    // меч: ближние ряды (цифра 3) → 3×1.3 = 3.9; кончик (цифра 2) → 3×1.2 = 3.6;
    // front: вперёд = row- (вниз экрана), кончик дальше всего → row 97
    const near = cells.filter((c) => c.row === 98 || c.row === 99);
    const far = cells.filter((c) => c.row === 97);
    expect(near.length).toBe(8);
    expect(far.length).toBe(4);
    for (const c of near) expect(c.damage).toBeCloseTo(3.9, 5);
    for (const c of far) expect(c.damage).toBeCloseTo(3.6, 5);
  });
});
