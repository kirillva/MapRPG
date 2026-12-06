import { describe, expect, it } from "vitest";
import {
  attackCells,
  FACING_BY_POSE,
  rotateOffset,
  SWORD_PATTERN,
} from "./attackPattern";

describe("rotateOffset", () => {
  it("front: mask dy+ (вперёд) уходит в row- (вниз экрана)", () => {
    expect(rotateOffset(1, 2, FACING_BY_POSE.front)).toEqual({ x: -1, y: -2 });
  });

  it("back: mask без изменения (вперёд = row+)", () => {
    expect(rotateOffset(1, 2, FACING_BY_POSE.back)).toEqual({ x: 1, y: 2 });
  });

  it("left: вперёд (0,1) уходит на запад (-1,0)", () => {
    expect(rotateOffset(0, 1, FACING_BY_POSE.left)).toEqual({ x: -1, y: 0 });
  });

  it("right: вперёд (0,1) уходит на восток (1,0)", () => {
    expect(rotateOffset(0, 1, FACING_BY_POSE.right)).toEqual({ x: 1, y: 0 });
  });
});

describe("attackCells", () => {
  it("меч: 12 клеток вперёд-вправо (экранно влево при front)", () => {
    const cells = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.front);
    expect(cells.length).toBe(12);
    // front: вперёд = row- (вниз экрана), вправо персонажа = col- экрана
    const cols = cells.map((c) => c.col);
    const rows = cells.map((c) => c.row);
    expect(Math.min(...cols)).toBe(98);
    expect(Math.max(...cols)).toBe(101);
    expect(Math.min(...rows)).toBe(96);
    expect(Math.max(...rows)).toBe(98);
  });

  it("back разворачивает паттерн на 180°", () => {
    const front = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.front);
    const back = attackCells(SWORD_PATTERN, 100, 100, FACING_BY_POSE.back);
    expect(back.length).toBe(front.length);
    // front (98,96) ↔ back (102,104)
    expect(back.some((c) => c.col === 102 && c.row === 104)).toBe(true);
  });

  it("'@' задаёт начало координат: маска смещается вместе с точкой взгляда", () => {
    // без @ начало — центр (2,2): '#' в (2,4) → offset (0,2) → front (100,98)
    const noMarker = { size: 5, damage: 1, rows: ["....", "....", "....", "....", "..#.."] };
    expect(attackCells(noMarker, 100, 100, FACING_BY_POSE.front)).toEqual([
      { col: 100, row: 98 },
    ]);
    // с @ в (2,1) начало смещается: offset (0,3) → front (100,97)
    const withMarker = { size: 5, damage: 1, rows: ["....", "..@..", "....", "....", "..#.."] };
    expect(attackCells(withMarker, 100, 100, FACING_BY_POSE.front)).toEqual([
      { col: 100, row: 97 },
    ]);
  });
});
