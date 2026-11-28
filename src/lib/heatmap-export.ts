import type { GridPoint } from "./heatmap-data";

type Measurement = { state: string; rank: number | null } | undefined;

const cell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** One row per grid point for the selected keyword and scan, ready for Excel or Google Sheets. */
export function heatmapCsv(input: { business: string; keyword: string; scanDate: string; size: number; points: GridPoint[]; measurement: (index: number) => Measurement }) {
  const header = ["Business", "Keyword", "Scan date", "Point", "Row", "Column", "Latitude", "Longitude", "Rank", "Result"];
  const rows = input.points.map((point) => {
    const m = input.measurement(point.index);
    const result = !m || m.state !== "complete" ? "Not scanned" : m.rank === null ? "Not found" : m.rank <= 3 ? "Top 3" : m.rank <= 10 ? "Ranks 4-10" : "Ranks 11-20";
    return [input.business, input.keyword, input.scanDate, point.index + 1, point.row + 1, point.column + 1, point.latitude.toFixed(6), point.longitude.toFixed(6), m?.state === "complete" && m.rank !== null ? m.rank : "", result];
  });
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function heatmapCsvFilename(business: string, keyword: string, scanDate: string) {
  const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "scan";
  return `heat-map-${slug(business)}-${slug(keyword)}-${slug(scanDate)}.csv`;
}
