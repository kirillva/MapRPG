import { describe, expect, it } from "vitest";
import { fmix32, valueNoise } from "./noise";

describe("noise", () => {
  it("fmix32: биекция-подобный хеш, различает входы", () => {
    expect(fmix32(1)).not.toBe(fmix32(2));
    expect(fmix32(0)).toBe(fmix32(0));
  });

  it("valueNoise детерминирован и pointwise", () => {
    expect(valueNoise(7, 1.5, 2.5)).toBe(valueNoise(7, 1.5, 2.5));
    expect(valueNoise(7, 1.5, 2.5)).not.toBe(valueNoise(8, 1.5, 2.5));
    expect(valueNoise(7, 1.5, 2.5)).not.toBe(valueNoise(7, 3.5, 2.5));
  });

  it("значения в диапазоне [0, 1]", () => {
    for (let i = 0; i < 5000; i++) {
      const v = valueNoise(42, i * 0.37, i * -0.11);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("соседние точки плавны (разность мала на малом шаге)", () => {
    // шаг 0.01 внутри решётки 1×1: значение меняется плавно
    let maxDelta = 0;
    let prev = valueNoise(3, 0, 0.5);
    for (let x = 0.01; x <= 2; x += 0.01) {
      const v = valueNoise(3, x, 0.5);
      maxDelta = Math.max(maxDelta, Math.abs(v - prev));
      prev = v;
    }
    expect(maxDelta).toBeLessThan(0.2);
  });
});