/**
 * Слой торса: форма-вариант (broad/standard/narrow) × вид.
 * Силуэт — трапеция со скруглениями; полуширины [плечо, макс.] на форму.
 */
import type { TorsoShape, View } from "./params";

export const CX = 32;

const FRONT_HALVES: Record<TorsoShape, readonly [number, number]> = {
  broad: [13, 15],
  standard: [11, 14],
  narrow: [9, 12],
};
const SIDE_HALVES: Record<TorsoShape, readonly [number, number]> = {
  broad: [9, 12],
  standard: [7, 10],
  narrow: [6, 8],
};

/** Полуширины торса [плечо, макс.] для формы и вида. */
export function torsoHalves(shape: TorsoShape, view: View): readonly [number, number] {
  return view === "side" ? SIDE_HALVES[shape] : FRONT_HALVES[shape];
}

/** Силуэт торса (путь SVG); вид side уже. */
export function torsoPath(shape: TorsoShape, view: View): string {
  const [hs, hm] = torsoHalves(shape, view);
  const bc = Math.round(hs * 0.7);
  const L = (n: number) => CX - n;
  const R = (n: number) => CX + n;
  return (
    `M ${L(hs)} 27 C ${L(hs)} 22 ${L(hs - 5)} 20 ${CX} 20 ` +
    `C ${R(hs - 5)} 20 ${R(hs)} 22 ${R(hs)} 27 ` +
    `C ${R(hm - 1)} 32 ${R(hm)} 38 ${R(hm)} 44 ` +
    `C ${R(hm)} 52 ${R(bc)} 57 ${CX} 57 ` +
    `C ${L(bc)} 57 ${L(hm)} 52 ${L(hm)} 44 ` +
    `C ${L(hm)} 38 ${L(hm - 1)} 32 ${L(hs)} 27 Z`
  );
}
