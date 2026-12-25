/**
 * Загрузка манифеста общего атласа частей в браузере (один раз).
 */
import { CHAR_ATLAS_MANIFEST_URL, type AtlasManifest } from "./atlasTypes";

let cached: Promise<AtlasManifest> | null = null;

export function loadCharacterAtlasManifest(): Promise<AtlasManifest> {
  if (!cached) {
    cached = (async () => {
      const res = await fetch(`/${CHAR_ATLAS_MANIFEST_URL}`);
      if (!res.ok) {
        throw new Error(
          `Не удалось загрузить ${CHAR_ATLAS_MANIFEST_URL} (${res.status}). Запусти: npm run build-character-atlas`,
        );
      }
      const manifest = (await res.json()) as AtlasManifest;
      if (!manifest || typeof manifest !== "object" || !manifest.cells) {
        throw new Error("Некорректный манифест атласа персонажей");
      }
      return manifest;
    })();
  }
  return cached;
}
