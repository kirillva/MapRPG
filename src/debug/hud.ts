import { chunkAt } from "../map/chunkCoords";

export const HUD_ID = "hud";

export interface Hud {
  /** Обновить текст оверлея по координатам камеры и числу активных чанков. */
  update(x: number, z: number, activeChunks: number): void;
  /** Убрать оверлей из DOM. */
  dispose(): void;
}

/**
 * Отладочный оверлей в левом верхнем углу: координаты камеры, текущий чанк
 * и число активных чанков. Обычный DOM-элемент — без зависимости от Babylon GUI.
 */
export function createHud(parent: HTMLElement): Hud {
  const element = document.createElement("div");
  element.id = HUD_ID;
  parent.appendChild(element);

  return {
    update(x: number, z: number, activeChunks: number): void {
      const chunk = chunkAt(x, z);
      element.textContent =
        `x: ${x.toFixed(1)} · z: ${z.toFixed(1)} · чанк (${chunk.col}, ${chunk.row})` +
        ` · чанков: ${activeChunks}`;
    },
    dispose(): void {
      element.remove();
    },
  };
}