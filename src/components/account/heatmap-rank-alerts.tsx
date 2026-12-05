"use client";
import { useMemo } from "react";
import { TrendingDown } from "lucide-react";
import { buildRankAlerts } from "@/lib/heatmap-rank-alerts";
import type { HeatmapSnapshot } from "./location-heatmap-types";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

/** Heat map tab → how your own rankings moved since the previous scan. Free: uses saved scans. */
export function HeatmapRankAlerts({ data }: { data: HeatmapSnapshot }) {
  const result = useMemo(() => buildRankAlerts(data.tracks.map((t) => ({ id: t.id, keyword: t.keyword, active: t.active })), data.scans), [data]);
  if (!result.scanDate && !result.waiting) return null;
  return <section className="tr-competitor-alerts tr-rank-alerts" aria-labelledby="rank-alerts-title">
    <header><h2 id="rank-alerts-title"><TrendingDown size={16} aria-hidden="true" />Ranking alerts</h2>
      {result.scanDate && <span>{day(result.previousDate)} → {day(result.scanDate)} scans</span>}</header>
    {!result.scanDate ? <p className="tr-gap-note">Alerts start after the next scan, once there are two finished scans to compare.</p>
      : result.alerts.length ? <ul>{result.alerts.map((a) => <li key={a.trackId} className={a.kind === "top3_up" ? "is-gain" : "is-drop"}>{a.text}</li>)}</ul>
      : <p className="tr-gap-note">No big changes in your rankings since the last scan.</p>}
  </section>;
}
