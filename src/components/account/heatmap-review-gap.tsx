"use client";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import type { ReviewGap } from "@/lib/review-gap";

const n = (value: number | null | undefined) => (value == null ? "—" : value.toLocaleString());
const perWeek = (value: number | null) => (value == null ? "—" : `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}/wk`);

/** One- or two-sentence takeaways for the review gap. */
export function reviewGapHeadlines(gap: ReviewGap) {
  const { you, rivals, ratingGoal } = gap;
  if (!you || !rivals.length) return [];
  const lines: string[] = [];
  const ahead = rivals.filter((r) => (r.gap ?? 0) > 0).sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0));
  lines.push(ahead.length
    ? `${ahead[0].title} has ${n(ahead[0].gap)} more Google reviews than you${ahead.length > 1 ? `, and ${ahead.length - 1} more of your top rivals also have more` : ""}.`
    : `You have more Google reviews than all ${rivals.length} businesses that compete with you most in the heat map.`);
  const higher = rivals.filter((r) => r.rating != null && you.rating != null && r.rating > you.rating);
  if (ratingGoal && ratingGoal.fiveStars > 0) lines.push(`${higher.length ? `${higher.length} of them ${higher.length === 1 ? "is" : "are"} rated higher than your ${you.rating}★. ` : ""}About ${ratingGoal.fiveStars} more 5-star reviews would lift you to ${ratingGoal.target}★.`);
  const fastest = rivals.filter((r) => r.perWeek != null).sort((a, b) => (b.perWeek ?? 0) - (a.perWeek ?? 0))[0];
  if (you.perWeek != null && fastest) lines.push(fastest.perWeek! > you.perWeek ? `${fastest.title} is getting reviews faster than you (${perWeek(fastest.perWeek)} vs ${perWeek(you.perWeek)}).` : `You're getting reviews faster than every top rival (${perWeek(you.perWeek)}).`);
  return lines;
}

/** Competitors tab → review gap against the businesses that outrank this location. Free: uses saved scans. */
export function HeatmapReviewGap({ businessId }: { businessId: string }) {
  const [gap, setGap] = useState<ReviewGap | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`/api/account/local/review-gap?businessId=${businessId}`, { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (live) setGap(d); })
      .catch((e) => live && setError(e instanceof Error ? e.message : "Review gap is unavailable."));
    return () => { live = false; };
  }, [businessId]);
  if (error) return <p role="alert" className="tr-gap-note">{error}</p>;
  if (!gap || !gap.rivals.length) return null;
  const lines = reviewGapHeadlines(gap), hasPace = [gap.you, ...gap.rivals].some((b) => b?.perWeek != null);
  const rows = gap.you ? [{ ...gap.you, gap: null as number | null, you: true }, ...gap.rivals.map((r) => ({ ...r, you: false }))] : gap.rivals.map((r) => ({ ...r, you: false }));
  return <section className="tr-review-gap" aria-labelledby="review-gap-title">
    <header><h2 id="review-gap-title"><Star size={16} aria-hidden="true" />Review gap</h2><span>Your top {gap.rivals.length} rivals in the heat map · all keywords{gap.scanDate ? ` · ${new Date(gap.scanDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })} scan` : ""}</span></header>
    {lines.length > 0 && <ul className="tr-gap-lines">{lines.map((line) => <li key={line}>{line}</li>)}</ul>}
    <div className="tr-client-table-wrap overflow-x-auto"><table className="tr-workspace-table tr-client-table w-full text-left text-sm">
      <thead><tr><th>Business</th><th>Rating</th><th>Reviews</th><th>New reviews</th><th>Reviews vs you</th><th>Visibility</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.placeId} className={r.you ? "tr-comparison-own" : ""}>
        <td><strong>{r.title}</strong>{r.you && <span className="tr-card-status ml-2">You</span>}</td>
        <td>{r.rating == null ? "—" : `${r.rating}★`}</td>
        <td>{n(r.reviews)}</td>
        <td>{perWeek(r.perWeek)}</td>
        <td>{r.you ? "—" : r.gap == null ? "—" : r.gap > 0 ? <span className="tr-gap-pill is-behind">+{n(r.gap)} ahead of you</span> : <span className="tr-gap-pill is-ahead">{n(-r.gap)} fewer</span>}</td>
        <td>{r.visibility == null ? "—" : `${r.visibility}%`}</td>
      </tr>)}</tbody>
    </table></div>
    <p className="tr-gap-note">{hasPace ? "New reviews per week compare this scan with an earlier one." : "New reviews per week appear after next week's scan."} Ratings and review counts are what Google showed during the scan. Visibility is the share of heat map results across all your keywords.</p>
  </section>;
}
