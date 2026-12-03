"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import type { CompetitorAlerts } from "@/lib/competitor-alerts";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

/** Competitors tab → what changed among rivals since the previous weekly scan. Free: uses saved scans. */
export function HeatmapCompetitorAlerts({ businessId }: { businessId: string }) {
  const [data, setData] = useState<CompetitorAlerts | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`/api/account/local/competitor-alerts?businessId=${businessId}`, { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (live) setData(d); })
      .catch((e) => live && setError(e instanceof Error ? e.message : "Competitor alerts are unavailable."));
    return () => { live = false; };
  }, [businessId]);
  if (error) return <p role="alert" className="tr-gap-note">{error}</p>;
  if (!data?.scanDate) return null;
  return <section className="tr-competitor-alerts" aria-labelledby="competitor-alerts-title">
    <header><h2 id="competitor-alerts-title"><Bell size={16} aria-hidden="true" />Competitor alerts</h2>
      <span>{data.previousDate ? `${day(data.previousDate)} → ${day(data.scanDate)} scans` : `${day(data.scanDate)} scan`}</span></header>
    {!data.previousDate ? <p className="tr-gap-note">Alerts start after next week’s scan, once there are two scans to compare.</p>
      : data.alerts.length ? <ul>{data.alerts.map((a) => <li key={`${a.kind}:${a.keyword}:${a.placeId}`} className={`is-${a.kind}`}>{a.text}</li>)}</ul>
      : <p className="tr-gap-note">No big moves by competitors since the last scan.</p>}
  </section>;
}
