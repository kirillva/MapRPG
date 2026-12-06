/**
 * Слой тела: торс + голова + кисти.
 *
 * Голова строится как лицо (кожа + черты) — одинаково для лысых и с волосами;
 * причёска накладывается поверх. Кисти — с окантовкой, есть всегда.
 */
import { LINE, OUTLINE, type CharacterParams } from "./params";
import type { BodyMetrics, Point } from "./metrics";
import { darken } from "../utils/color";

/** Лицо: точки-глаза + бровь/рот одной толщиной LINE (упрощённые черты). */
function faceParts(): string {
  return [
    `<path d="M 26.5 15.5 h 4 M 33.5 15.5 h 4" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    `<circle cx="28.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<circle cx="35.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<path d="M 30 21.5 h 4" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
  ].join("\n  ");
}

/** Профиль (лицом влево): минимализм — один глаз и бровь-намёк. */
function sideFaceParts(): string {
  return [
    `<path d="M 23 15.5 h 3" stroke="${OUTLINE}" stroke-width="${LINE}"/>`,
    `<circle cx="24.5" cy="18" r="1.2" fill="${OUTLINE}"/>`,
  ].join("\n  ");
}

/** Слой торса (залп задаёт caller через fill): силуэт + плоская тень снизу. */
export function torsoLayer(fill: string, m: BodyMetrics, uid = "sh"): string {
  const shade = darken(fill, 0.72);
  return [
    `<path d="${m.torso.outline}" fill="${fill}" stroke="${OUTLINE}" stroke-width="${LINE}" stroke-linejoin="round"/>`,
    `<clipPath id="${uid}-tshade"><path d="${m.torso.outline}"/></clipPath>`,
    `<g clip-path="url(#${uid}-tshade)"><rect x="14" y="${m.torso.hipY + 3}" width="36" height="12" fill="${shade}"/></g>`,
  ].join("\n  ");
}

/**
 * Кисть — кружок с окантовкой. Позиции дают оружию (свои hand-части);
 * композиция рисует дефолтные кисти там, где оружие не зафиксировало руку.
 */
export function handCircle(pt: Point, p: CharacterParams, r = 2.5): string {
  return `<circle cx="${pt.x}" cy="${pt.y}" r="${r}" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
}

/** Слой головы целиком (форма × пол × причёска × вид). */
export function headLayer(p: CharacterParams, m: BodyMetrics, uid: string): string {
  const hair = p.hairColor;
  const style = p.hairStyle;
  const h = m.head;
  const parts: string[] = [];

  const lock = (x: number, height: number): string =>
    `<rect x="${x}" y="${h.foreheadY}" width="4" height="${height}" rx="2" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;
  const bun = (cx: number): string =>
    `<circle cx="${cx}" cy="${h.cy - h.ry - 2}" r="3.5" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`;

  parts.push(h.contour(p.skin));
  if (m.view === "front") parts.push(faceParts());
  else if (m.view === "side") parts.push(sideFaceParts());

  if (!hair) return parts.join("\n  ");

  if (m.view === "back") {
    // затылок целиком волосы
    parts.push(h.contour(hair));
    if (style === "long") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 2}" width="20" height="8" rx="4" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`);
    } else if (style === "bob") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 4}" width="20" height="6" rx="3" fill="${hair}" stroke="${OUTLINE}" stroke-width="${LINE}"/>`);
    } else if (style === "bun") {
      parts.push(bun(h.cx));
    }
    return parts.join("\n  ");
  }

  // причёска поверх лица: кепка по клипу силуэта, линия лба = foreheadY
  parts.push(`<clipPath id="${uid}-head">${h.contour("#000000")}</clipPath>`);
  const cap = `<rect x="${h.cx - 14}" y="${h.foreheadY - 10}" width="28" height="10" fill="${hair}"/>`;

  if (m.view === "front") {
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}</g>`);
    if (style === "long") {
      parts.push(lock(h.cx - h.rx - 2.5, 17));
      parts.push(lock(h.cx + h.rx - 1.5, 17));
    } else if (style === "bob") {
      parts.push(lock(h.cx - h.rx - 2.5, 11));
      parts.push(lock(h.cx + h.rx - 1.5, 11));
    } else if (style === "bun") {
      parts.push(bun(h.cx));
    }
  } else {
    // профиль: кепка + задник волос за ухом
    const back = `<rect x="${h.cx + 1}" y="${h.cy - h.ry - 1}" width="${h.rx}" height="${2 * h.ry + 2}" fill="${hair}"/>`;
    parts.push(`<g clip-path="url(#${uid}-head)">${cap}${back}</g>`);
    if (style === "long") parts.push(lock(h.cx + h.rx - 5.5, 16));
    else if (style === "bob") parts.push(lock(h.cx + h.rx - 5.5, 10));
    else if (style === "bun") parts.push(bun(h.cx + 7));
  }
  return parts.join("\n  ");
}
