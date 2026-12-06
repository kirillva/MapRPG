/**
 * Чистый парсер CSV (разделитель `;`, комментарии `#`) без зависимостей.
 * Строка → Record<колонка, значение>; ключ — колонка `id`.
 */
export type CsvRow = Record<string, string>;

export function parseCsv(text: string): Map<string, CsvRow> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
  const [header, ...rows] = lines.map((line) => line.split(";").map((cell) => cell.trim()));
  const out = new Map<string, CsvRow>();
  for (const cells of rows) {
    const row: CsvRow = {};
    header.forEach((name, i) => {
      row[name] = cells[i] ?? "";
    });
    if (row.id) out.set(row.id, row);
  }
  return out;
}
