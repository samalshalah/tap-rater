import { describe, expect, it } from "vitest";
import { buildGrid, GRID_SIZES, GRID_SPACINGS_KM, gridSettingsSchema, HEATMAP_KEYWORD_LIMIT } from "@/lib/heatmap-data";
import { readFileSync } from "node:fs";
import { heatmapCsv, heatmapCsvFilename } from "@/lib/heatmap-export";
import { detectLocalIssues } from "@/lib/local-issue-rules";

describe("Heat Map grid and keyword limits", () => {
  it("supports Semrush-style grids up to 15 x 15 and spacing up to 5 km", () => {
    expect(GRID_SIZES).toEqual([3, 5, 7, 9, 11, 13, 15]);
    expect(GRID_SPACINGS_KM).toEqual([0.25, 0.5, 1, 2, 3, 5]);
    const grid = buildGrid(38.9, -77.2, 15, 5);
    expect(grid).toHaveLength(225);
    expect(grid.at(-1)!.index).toBe(224);
    expect(gridSettingsSchema.safeParse({ keyword: "dentist near me", size: 15, spacingKm: 5, language: "en" }).success).toBe(true);
    expect(gridSettingsSchema.safeParse({ keyword: "dentist near me", size: 17, spacingKm: 5, language: "en" }).success).toBe(false);
    expect(() => buildGrid(38.9, -77.2, 17, 1)).toThrow();
  });

  it("allows 5 keywords per location in code (the database keeps room for 10)", () => {
    expect(HEATMAP_KEYWORD_LIMIT).toBe(5);
    const migration = readFileSync("supabase/2026-11-28-heatmap-larger-grids.sql", "utf8");
    expect(migration).toContain("point_index <= 224");
    expect(migration).toContain("cost_microusd <= 135000");
    expect(migration).toContain("NEW.slot>10");
    expect(readFileSync("src/lib/heatmap-management.ts", "utf8")).toContain("generate_series(1,${HEATMAP_KEYWORD_LIMIT}::int)");
  });

  it("exports one CSV row per point with plain-language results", () => {
    const points = buildGrid(38.9, -77.2, 3, 1);
    const ranks: Record<number, number | null> = { 0: 1, 1: 7, 2: 15, 3: null };
    const csv = heatmapCsv({ business: 'Bingo Tires, Inc', keyword: 'tire shop', scanDate: 'Nov 28, 2026', size: 3, points, measurement: (i) => i in ranks ? { state: 'complete', rank: ranks[i] } : undefined });
    const lines = csv.trim().split(String.fromCharCode(13, 10));
    expect(lines).toHaveLength(10);
    expect(lines[0]).toBe('Business,Keyword,Scan date,Point,Row,Column,Latitude,Longitude,Rank,Result');
    expect(lines[1]).toContain('"Bingo Tires, Inc",tire shop,"Nov 28, 2026",1,1,1');
    expect(lines[1].endsWith(',1,Top 3')).toBe(true);
    expect(lines[2].endsWith(',7,Ranks 4-10')).toBe(true);
    expect(lines[4].endsWith(',,Not found')).toBe(true);
    expect(lines[5].endsWith(',,Not scanned')).toBe(true);
    expect(heatmapCsvFilename('Bingo Tires & Auto', 'tire shop', 'Nov 28, 2026')).toBe('heat-map-bingo-tires-auto-tire-shop-nov-28-2026.csv');
  });

  it("raises an in-app alert when rankings drop between scans", () => {
    const track = { id: 't1', active: true, keyword: 'dentist', size: 3, spacingKm: 1, language: 'en' } as const;
    const settings = { keyword: 'dentist', size: 3, spacingKm: 1, language: 'en' } as const;
    const scan = (created_at: string, rank: number) => ({ methodology: 'maps-v2', created_at, tracks: [{ id: 't1', settings }], points: Array.from({ length: 9 }, () => ({ trackId: 't1', state: 'complete', rank })) });
    const profile = { observed: { description: 'x', phone: '1', website: 'w', hours: 'h', categories: 'c', specialHours: '2099-01-01' }, draft: null, synced_at: '2026-11-28' };
    const drop = detectLocalIssues(profile, [track], [scan('2026-11-28', 5), scan('2026-11-21', 2)]);
    expect(drop.find((f) => f.code === 'rank-drop:t1')).toMatchObject({ kind: 'heatmap', aiEligible: false, title: 'Rankings dropped for “dentist”' });
    const steady = detectLocalIssues(profile, [track], [scan('2026-11-28', 2), scan('2026-11-21', 2)]);
    expect(steady.some((f) => f.code === 'rank-drop:t1')).toBe(false);
  });
});
