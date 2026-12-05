import { mapLayout } from "@/lib/heatmap-data";
import type { ReportKeyword } from "@/lib/heatmap-report";

const WIDTH = 640, HEIGHT = 440;
const legend = [["1–3", "#047857"], ["4–10", "#ca8a04"], ["11–20", "#ea580c"], ["Not found", "#dc2626"], ["Not scanned", "#e2e8f0"]] as const;

export function rankColor(point: { state: string; rank: number | null }) {
  if (point.state !== "complete") return "#e2e8f0";
  if (point.rank === null) return "#dc2626";
  return point.rank <= 3 ? "#047857" : point.rank <= 10 ? "#ca8a04" : "#ea580c";
}

/** The keyword's grid on a street map, the same colors as the heat map page. Static, so it prints. */
export function ReportMap({ keyword }: { keyword: ReportKeyword }) {
  const map = mapLayout(keyword.points, keyword.center.latitude, keyword.center.longitude, WIDTH, HEIGHT);
  const gap = map.points.length > 1 ? Math.hypot(map.points[1].x - map.points[0].x, map.points[1].y - map.points[0].y) : 48;
  const dot = Math.max(6, Math.min(14, gap * 0.42)), text = Math.max(7, Math.min(12, dot * 0.86));
  return <figure className="hr-map">
    <div className="hr-map-frame">
      <div aria-hidden="true" className="hr-map-tiles">{map.tiles.map((t) => <img key={`${t.zoom}-${t.x}-${t.y}`} alt="" referrerPolicy="origin" draggable={false} src={`https://tile.openstreetmap.org/${t.zoom}/${t.x}/${t.y}.png`} style={{ left: `${t.left / WIDTH * 100}%`, top: `${t.top / HEIGHT * 100}%`, width: `${t.size / WIDTH * 100}%`, height: `${t.size / HEIGHT * 100}%` }} />)}</div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Map grid of ${keyword.points.length} points for “${keyword.keyword}”`}>
        {map.points.map((p) => { const point = keyword.points[p.index]; return <g key={p.index}>
          <circle cx={p.x} cy={p.y} r={dot} fill={rankColor(point)} stroke="white" strokeWidth={dot < 10 ? 2 : 3} />
          {point.state === "complete" && <text x={p.x} y={p.y + text / 2.6} textAnchor="middle" fontSize={text} fontWeight="600" fill="white">{point.rank ?? "×"}</text>}
        </g>; })}
        <path d={`M${WIDTH / 2} ${HEIGHT / 2 - 18}l-6-9h12z`} fill="#d97706" stroke="white" strokeWidth="1" />
      </svg>
      <span className="hr-map-credit">© OpenStreetMap contributors</span>
    </div>
    <figcaption className="hr-legend">{legend.map(([label, color]) => <span key={label}><i style={{ background: color }} />{label}</span>)}</figcaption>
  </figure>;
}
