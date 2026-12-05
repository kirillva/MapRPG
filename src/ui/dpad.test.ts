import { describe, expect, it } from "vitest";
import { DPAD_ID, createDirectionPad, type Direction } from "./dpad";

function setup() {
  const changes: Array<ReadonlySet<Direction>> = [];
  let followClicks = 0;
  const pad = createDirectionPad(document.body, {
    onDirectionsChange: (dirs) => changes.push(dirs),
    onToggleFollow: () => followClicks++,
  });
  return { pad, changes, followClicks: () => followClicks };
}

function pointer(type: string, target: EventTarget): void {
  target.dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true }));
}

describe("createDirectionPad", () => {
  it("строит 8 кнопок направлений и кнопку камеры", () => {
    const { pad } = setup();
    try {
      const root = document.getElementById(DPAD_ID);
      expect(root).not.toBeNull();
      const dirs = root!.querySelectorAll<HTMLButtonElement>(".dpad-dir");
      expect(dirs.length).toBe(8);
      const follow = root!.querySelectorAll<HTMLButtonElement>(".dpad-follow");
      expect(follow.length).toBe(1);
      expect(follow[0].classList.contains("active")).toBe(false);
    } finally {
      pad.dispose();
    }
  });

  it("направление активно пока кнопка нажата", () => {
    const { pad, changes } = setup();
    try {
      const up = document.querySelector<HTMLButtonElement>('[data-direction="up"]')!;
      pointer("pointerdown", up);
      expect(changes.at(-1)).toEqual(new Set<Direction>(["up"]));

      pointer("pointerup", up);
      expect(changes.at(-1)).toEqual(new Set<Direction>());

      // повторное нажатие снова даёт направление
      pointer("pointerdown", up);
      expect(changes.at(-1)).toEqual(new Set<Direction>(["up"]));
    } finally {
      pad.dispose();
    }
  });

  it("несколько зажатых кнопок дают набор направлений", () => {
    const { pad, changes } = setup();
    try {
      const up = document.querySelector<HTMLButtonElement>('[data-direction="up"]')!;
      const right = document.querySelector<HTMLButtonElement>('[data-direction="right"]')!;
      pointer("pointerdown", up);
      pointer("pointerdown", right);
      expect(changes.at(-1)).toEqual(new Set<Direction>(["up", "right"]));

      pointer("pointerup", up);
      expect(changes.at(-1)).toEqual(new Set<Direction>(["right"]));
    } finally {
      pad.dispose();
    }
  });

  it("клик по кнопке камеры вызывает onToggleFollow", () => {
    const { pad, followClicks } = setup();
    try {
      const follow = document.querySelector<HTMLButtonElement>(".dpad-follow")!;
      follow.click();
      follow.click();
      expect(followClicks()).toBe(2);
    } finally {
      pad.dispose();
    }
  });

  it("setFollowActive отмечает кнопку", () => {
    const { pad } = setup();
    try {
      const follow = document.querySelector<HTMLButtonElement>(".dpad-follow")!;
      pad.setFollowActive(true);
      expect(follow.classList.contains("active")).toBe(true);
      pad.setFollowActive(false);
      expect(follow.classList.contains("active")).toBe(false);
    } finally {
      pad.dispose();
    }
  });

  it("dispose убирает d-pad из DOM", () => {
    const { pad } = setup();
    pad.dispose();
    expect(document.getElementById(DPAD_ID)).toBeNull();
  });
});