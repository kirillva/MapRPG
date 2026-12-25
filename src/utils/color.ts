/**
 * Цветовые утилиты: затемнение #RRGGBB на коэффициент f (0..1).
 * Один тон-затемнение = стилистическая тень в плоском SVG-контуре.
 */
export function darken(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Осветление #RRGGBB к белому на коэффициент f (0..1) — блики металла. */
export function lighten(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number): number => Math.min(255, Math.round(v + (255 - v) * f));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
