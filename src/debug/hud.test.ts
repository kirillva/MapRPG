import { describe, expect, it } from "vitest";
import { CHUNK_SIZE } from "../config";
import { HUD_ID, createHud } from "./hud";

describe("createHud", () => {
  it("добавляет оверлей в DOM и обновляет текст", () => {
    const hud = createHud(document.body);
    try {
      const element = document.getElementById(HUD_ID);
      expect(element).not.toBeNull();

      hud.update(500, 500, 9);
      expect(element!.textContent).toContain("x: 500.0");
      expect(element!.textContent).toContain("z: 500.0");
      expect(element!.textContent).toContain("чанк (5, 5)");
      expect(element!.textContent).toContain("чанков: 9");

      hud.update(CHUNK_SIZE - 0.1, CHUNK_SIZE, 4);
      expect(element!.textContent).toContain("чанк (0, 1)");
      expect(element!.textContent).toContain("чанков: 4");
    } finally {
      hud.dispose();
    }
  });

  it("dispose убирает оверлей из DOM", () => {
    const hud = createHud(document.body);
    expect(document.getElementById(HUD_ID)).not.toBeNull();
    hud.dispose();
    expect(document.getElementById(HUD_ID)).toBeNull();
  });
});