import "./heatmap-report.css";
import type { HeatmapReport as Report, ReportKeyword } from "@/lib/heatmap-report";
import { percent, type KeywordStats } from "@/lib/heatmap-rank-alerts";
import { ReportMap } from "./report-map";
import { ReportToolbar } from "./report-toolbar";

const date = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }) : "";
};
const spacing = (km: number) => `${km} km (${(km * 0.621371).toFixed(km < 1 ? 2 : 1)} mi)`;
const average = (stats: KeywordStats) => (stats.average === null ? "—" : stats.average.toFixed(1));

/** "was 40%" under a number, only when there is an earlier scan to compare with. */
function Was({ value }: { value?: string }) {
  return value === undefined ? null : <small>was {value}</small>;
}

function Metrics({ k }: { k: ReportKeyword }) {
  const p = k.previous;
  const rows: [string, string, string | undefined][] = [
    ["Avg. rank", average(k.stats), p ? average(p) : undefined],
    ["Top 3", percent(k.stats.top3), p ? percent(p.top3) : undefined],
    ["Ranks 4–10", percent(k.stats.top10), p ? percent(p.top10) : undefined],
    ["Ranks 11–20", percent(k.stats.top20), p ? percent(p.top20) : undefined],
    ["Not found", percent(k.stats.notFound), p ? percent(p.notFound) : undefined],
  ];
  return <div className="hr-metrics">{rows.map(([name, value, was]) => <div key={name}><span>{name}</span><strong>{value}</strong><Was value={was} /></div>)}</div>;
}

function Keyword({ k, business }: { k: ReportKeyword; business: string }) {
  return <section className="hr-card hr-keyword" aria-labelledby={`kw-${k.trackId}`}>
    <header>
      <h2 id={`kw-${k.trackId}`}>“{k.keyword}”</h2>
      <span>{k.settings.size} × {k.settings.size} grid · {spacing(k.settings.spacingKm)} apart · scanned {date(k.scanDate)}{k.previousDate ? ` · compared with ${date(k.previousDate)}` : ""}</span>
    </header>
    <Metrics k={k} />
    <div className="hr-keyword-body">
      <ReportMap keyword={k} />
      <div className="hr-rivals">
        <h3>Who ranks around you</h3>
        <table>
          <thead><tr><th scope="col">Business</th><th scope="col">Avg. rank</th><th scope="col">Top 3</th></tr></thead>
          <tbody>
            <tr className="is-you"><td>{business}<span className="hr-you">You</span></td><td>{average(k.stats)}</td><td>{percent(k.stats.top3)}</td></tr>
            {k.rivals.map((r) => <tr key={r.placeId}>
              <td>{r.title}{r.rating !== null && <small>{r.rating.toFixed(1)} ★{r.reviews !== null ? ` · ${r.reviews.toLocaleString("en-US")} reviews` : ""}</small>}</td>
              <td>{r.average.toFixed(1)}</td><td>{percent(r.top3)}</td>
            </tr>)}
          </tbody>
        </table>
        {!k.rivals.length && <p className="hr-note">No competitor names were saved with this scan.</p>}
      </div>
    </div>
  </section>;
}

/** The heat map report: summary, alerts, then one page per keyword. Used by the owner page and share links. */
export function HeatmapReport({ report, shareUrl, expiresAt }: { report: Report; shareUrl?: string; expiresAt?: number }) {
  const latest = report.keywords.map((k) => k.scanDate).sort().reverse()[0] ?? null;
  const rank = report.rankAlerts, rivals = report.competitorAlerts;
  return <div className="hr-page">
    <ReportToolbar shareUrl={shareUrl} expiresAt={expiresAt} />
    <header className="hr-head">
      <p>Local ranking report</p>
      <h1>{report.business}</h1>
      <span>{report.keywords.length === 1 ? "1 keyword" : `${report.keywords.length} keywords`}{latest ? ` · latest scan ${date(latest)}` : ""}</span>
    </header>

    {!report.keywords.length ? <section className="hr-card"><p className="hr-note">No finished scans yet. The report fills in after the first scan.</p></section> : <>
      <section className="hr-card" aria-labelledby="hr-summary">
        <header><h2 id="hr-summary">Summary</h2><span>Share of the map where you rank in each band</span></header>
        <table className="hr-summary">
          <thead><tr><th scope="col">Keyword</th><th scope="col">Avg. rank</th><th scope="col">Top 3</th><th scope="col">Ranks 4–10</th><th scope="col">Not found</th></tr></thead>
          <tbody>{report.keywords.map((k) => <tr key={k.trackId}>
            <td>{k.keyword}</td>
            <td>{average(k.stats)}<Was value={k.previous ? average(k.previous) : undefined} /></td>
            <td>{percent(k.stats.top3)}<Was value={k.previous ? percent(k.previous.top3) : undefined} /></td>
            <td>{percent(k.stats.top10)}<Was value={k.previous ? percent(k.previous.top10) : undefined} /></td>
            <td>{percent(k.stats.notFound)}<Was value={k.previous ? percent(k.previous.notFound) : undefined} /></td>
          </tr>)}</tbody>
        </table>
      </section>

      <section className="hr-card hr-alerts" aria-labelledby="hr-rank-alerts">
        <header><h2 id="hr-rank-alerts">Ranking alerts</h2>{rank.scanDate && <span>{date(rank.previousDate)} → {date(rank.scanDate)}</span>}</header>
        {!rank.scanDate ? <p className="hr-note">Alerts start once there are two finished scans to compare.</p>
          : rank.alerts.length ? <ul>{rank.alerts.map((a) => <li key={a.trackId} className={a.kind === "top3_up" ? "is-gain" : "is-drop"}>{a.text}</li>)}</ul>
          : <p className="hr-note">No big changes in your rankings since the last scan.</p>}
      </section>

      {rivals?.previousDate && <section className="hr-card hr-alerts" aria-labelledby="hr-competitor-alerts">
        <header><h2 id="hr-competitor-alerts">Competitor alerts</h2><span>{date(rivals.previousDate)} → {date(rivals.scanDate)}</span></header>
        {rivals.alerts.length ? <ul>{rivals.alerts.map((a) => <li key={`${a.kind}:${a.keyword}:${a.placeId}`} className={a.kind === "overtook" || a.kind === "rating" ? "is-drop" : "is-watch"}>{a.text}</li>)}</ul>
          : <p className="hr-note">No big moves by competitors since the last scan.</p>}
      </section>}

      {report.keywords.map((k) => <Keyword key={k.trackId} k={k} business={report.business} />)}
    </>}
    <footer className="hr-foot">Each point is a Google Maps search for the keyword from that spot. Ads are not counted. Average rank uses the points where the business was found. Prepared with Tap Rater.</footer>
  </div>;
}
