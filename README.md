# MapMove

2D-карта на Babylon.js 9: ортогональная камера сверху, мир из чанков 100×100 тайлов
(сетка 10×10, всего 1 000 000 тайлов), одновременно рендерится только окно 3×3 чанков
вокруг камеры.

## Команды

| Команда              | Что делает                                       |
| -------------------- | ------------------------------------------------ |
| `npm run dev`        | dev-сервер Vite                                  |
| `npm run generate`   | сгенерировать 100 чанков в `public/chunks/` (сид из `MAP_SEED`; можно `-- --seed=42`) |
| `npm test`           | юнит-тесты (Vitest, headless NullEngine)         |
| `npm run test:watch` | тесты в режиме наблюдения                         |
| `npm run typecheck`  | проверка типов TypeScript                         |
| `npm run build`      | typecheck + production-сборка в `dist/`          |

## Структура (по этапам разработки)

- `src/main.ts` — точка входа: движок, canvas, рендер-цикл
- `src/scene.ts` — создание сцены (тестируется через NullEngine)
- `src/config.ts` — константы мира (чанки 10×10 по 100×100 тайлов, камера, панорамирование)
- `src/camera/topDownCamera.ts` — ортографическая камера вида сверху
- `src/camera/topDownCameraControls.ts` — управление: стрелки (с инерцией) + перетаскивание мышью
- `src/world/ground.ts` — плоская поверхность (unlit-материал)
- `src/tiles/palette.ts` — палитра типов тайлов (ID → плоский цвет), без зависимостей от Babylon
- `src/tiles/chunk.ts` — формат данных чанка: парсинг/валидация JSON, сериализация, аксессоры
- `src/map/generate.ts` — seeded-генерация случайных чанков (mulberry32 + fmix32)
- `src/map/chunkCoords.ts` — координата мира → чанк сетки (с зажимом в границы)
- `src/chunks/chunkMesh.ts` — слитный меш чанка: 4 вершины на тайл, vertex colors
- `src/chunks/chunkLoader.ts` — fetch-загрузка файлов чанков из public/chunks
- `src/chunks/chunkManager.ts` — стриминг окна 3×3: загрузка/выгрузка, очередь
- `src/debug/grid.ts` — отладочная сетка: тонкие линии + границы чанков
- `src/debug/hud.ts` — DOM-оверлей: координаты, чанк, число активных чанков
- `scripts/generate-chunks.ts` — CLI: пишет 100 файлов в `public/chunks/` (`npm run generate`)