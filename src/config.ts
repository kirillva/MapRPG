/**
 * Глобальные константы проекта.
 *
 * Система координат мира:
 * - X ∈ [0, WORLD_SIZE], Z ∈ [0, WORLD_SIZE], поверхность на Y = 0;
 * - чанк (col, row) занимает X ∈ [col·CHUNK_SIZE, (col+1)·CHUNK_SIZE],
 *   Z ∈ [row·CHUNK_SIZE, (row+1)·CHUNK_SIZE];
 * - 1 тайл = TILE_SIZE единиц мира.
 */

/** Количество чанков по X. */
export const CHUNK_COLUMNS = 10;

/** Количество чанков по Z. */
export const CHUNK_ROWS = 10;

/** Тайлов на сторону чанка. */
export const TILES_PER_CHUNK_SIDE = 100;

/** Размер тайла в единицах мира. */
export const TILE_SIZE = 1;

/** Чанк в единицах мира. */
export const CHUNK_SIZE = TILES_PER_CHUNK_SIDE * TILE_SIZE;

/** Мир в единицах мира. */
export const WORLD_SIZE = CHUNK_COLUMNS * CHUNK_SIZE;

/** Высота камеры над поверхностью. */
export const CAMERA_HEIGHT = 100;

/** Общий видимый размер мира по вертикали экрана (зум). */
export const VIEW_HEIGHT = 24;

/** Скорость панорамирования стрелками, единиц мира в секунду. */
export const PAN_SPEED = 80;

/** Сглаживание скорости панорамирования (1/сек): больше — отзывчивее. */
export const PAN_RESPONSE = 8;

/** Скорость плавного следования камеры за персонажем (1/сек). */
export const CAMERA_FOLLOW_RESPONSE = 5;

/** Цвет поверхности (unlit, плоский). */
export const GROUND_COLOR = "#232d23";

/** Сид генератора карт по умолчанию (npm run generate [-- --seed=N]). */
export const MAP_SEED = 20261205;