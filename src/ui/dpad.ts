/**
 * Экранный d-pad: 8 направлений в левом нижнем углу + кнопка режима
 * следования камеры в центре сетки 3×3.
 *
 * Управление через pointer events (мышь и тач): направление активно,
 * пока палец/кнопка мыши нажаты на кнопку.
 */

export type Direction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right";

/** Раскладка сетки 3×3: null — ячейка с кнопкой режима камеры. */
const LAYOUT: ReadonlyArray<ReadonlyArray<Direction | null>> = [
  ["up-left", "up", "up-right"],
  ["left", null, "right"],
  ["down-left", "down", "down-right"],
];

const LABELS: Readonly<Record<Direction, string>> = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  "up-left": "↖",
  "up-right": "↗",
  "down-left": "↙",
  "down-right": "↘",
};

export interface DirectionPadOptions {
  /** Вызывается при любом изменении набора активных направлений. */
  onDirectionsChange: (dirs: ReadonlySet<Direction>) => void;
  /** Клик по кнопке режима следования камеры. */
  onToggleFollow: () => void;
}

export interface DirectionPad {
  /** Отметить визуальное состояние кнопки follow. */
  setFollowActive: (active: boolean) => void;
  dispose: () => void;
}

export const DPAD_ID = "dpad";

export function createDirectionPad(parent: HTMLElement, options: DirectionPadOptions): DirectionPad {
  const root = document.createElement("div");
  root.id = DPAD_ID;

  const active = new Set<Direction>();
  const followButtons: HTMLButtonElement[] = [];

  const notify = (): void => {
    options.onDirectionsChange(new Set(active));
  };

  for (const row of LAYOUT) {
    for (const dir of row) {
      if (dir === null) {
        const followButton = document.createElement("button");
        followButton.type = "button";
        followButton.className = "dpad-follow";
        followButton.title = "Режим следования камеры";
        followButton.textContent = "камера";
        followButton.addEventListener("click", options.onToggleFollow);
        followButtons.push(followButton);
        root.appendChild(followButton);
        continue;
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = "dpad-dir";
      button.dataset.direction = dir;
      button.textContent = LABELS[dir];
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        active.add(dir);
        notify();
      });
      const release = (): void => {
        if (active.delete(dir)) {
          notify();
        }
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      root.appendChild(button);
    }
  }

  parent.appendChild(root);

  return {
    setFollowActive: (followActive: boolean): void => {
      for (const button of followButtons) {
        button.classList.toggle("active", followActive);
      }
    },
    dispose: (): void => {
      root.remove();
    },
  };
}