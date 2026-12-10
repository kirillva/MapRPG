/**
 * Pointwise value-noise: значение в точке (x, z) вычисляется по хешу
 * решётки вокруг точки и билинейной интерполяции со smoothstep — БЕЗ
 * зависимых от соседей чанков состояний. Поэтому генерация чанка
 * остаётся независимой: любой чанк пересобирается по координате.
 *
 * Модуль чистый: без Babylon и Node.
 */

/** Финальный перемешивающий хеш murmur3 (bijection на int32). */
export function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Решёточное значение [0, 1) по (seed, x, z). */
function hash01(seed: number, x: number, z: number): number {
  let h = seed >>> 0;
  h = fmix32(h ^ Math.imul(x, 0x27d4eb2d));
  h = fmix32(h ^ Math.imul(z, 0x165667b1));
  return h / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * Значение value-noise в (x, z): решётка 1×1 в единицах координата x/z,
 * интерполяция билинейная со smoothstep — плавные пятна без клеточности.
 */
export function valueNoise(seed: number, x: number, z: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const sx = smooth(x - x0);
  const sz = smooth(z - z0);
  const n00 = hash01(seed, x0, z0);
  const n10 = hash01(seed, x0 + 1, z0);
  const n01 = hash01(seed, x0, z0 + 1);
  const n11 = hash01(seed, x0 + 1, z0 + 1);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sz;
}