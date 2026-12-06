/**
 * Слой тела: торс + голова + кисти.
 *
 * Голова строится как лицо (кожа + черты) — одинаково для лысых и с волосами;
 * причёска накладывается поверх. Кисти — с окантовкой, есть всегда.
 */
import { OUTLINE, type CharacterParams } from "./params";
import type { BodyMetrics } from "./metrics";

function faceParts(gender: CharacterParams["gender"]): string {
  const browW = gender === "male" ? 2 : 1.2;
  const lashes =
    gender === "female"
      ? `<path d="M 26.8 16.6 l -1.5 -1 M 37.2 16.6 l 1.5 -1" stroke="${OUTLINE}" stroke-width="1"/>`
      : "";
  return [
    `<path d="M 26.5 15.5 h 4 M 33.5 15.5 h 4" stroke="${OUTLINE}" stroke-width="${browW}"/>`,
    `<circle cx="28.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    `<circle cx="35.5" cy="18" r="1.3" fill="${OUTLINE}"/>`,
    lashes,
    `<path d="M 30 21.5 h 4" stroke="${OUTLINE}" stroke-width="1.5"/>`,
  ].join("\n  ");
}

/** Профиль (лицом влево): минимализм — один едва заметный глаз и бровь-намёк. */
function sideFaceParts(gender: CharacterParams["gender"]): string {
  const browW = gender === "male" ? 2 : 1.2;
  return [
    `<path d="M 23 15.5 h 3" stroke="${OUTLINE}" stroke-width="${browW}"/>`,
    `<circle cx="24.5" cy="18" r="1.2" fill="${OUTLINE}"/>`,
  ].join("\n  ");
}

/** Слой торса (залп задаёт caller через fill). */
export function torsoLayer(fill: string, m: BodyMetrics): string {
  return `<path d="${m.torso.outline}" fill="${fill}" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>`;
}

/** Кисти: кружки с окантовкой по якорям. */
export function handsLayer(p: CharacterParams, m: BodyMetrics): string {
  return m.torso.hands
    .map(
      (pt) =>
        `<circle cx="${pt.x}" cy="${pt.y}" r="${m.torso.handRadius}" fill="${p.skin}" stroke="${OUTLINE}" stroke-width="1.5"/>`,
    )
    .join("\n  ");
}

/** Слой головы целиком (форма × пол × причёска × вид). */
export function headLayer(p: CharacterParams, m: BodyMetrics, uid: string): string {
  const hair = p.hairColor;
  const style = p.hairStyle;
  const h = m.head;
  const parts: string[] = [];

  const lock = (x: number, height: number): string =>
    `<rect x="${x}" y="${h.foreheadY}" width="4" height="${height}" rx="2" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`;
  const bun = (cx: number): string =>
    `<circle cx="${cx}" cy="${h.cy - h.ry - 2}" r="3.5" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`;

  parts.push(h.contour(p.skin));
  if (m.view === "front") parts.push(faceParts(p.gender));
  else if (m.view === "side") parts.push(sideFaceParts(p.gender));

  if (!hair) return parts.join("\n  ");

  if (m.view === "back") {
    // затылок целиком волосы
    parts.push(h.contour(hair));
    if (style === "long") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 2}" width="20" height="8" rx="4" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`);
    } else if (style === "bob") {
      parts.push(`<rect x="${h.cx - 10}" y="${h.cy + h.ry - 4}" width="20" height="6" rx="3" fill="${hair}" stroke="${OUTLINE}" stroke-width="2"/>`);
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
