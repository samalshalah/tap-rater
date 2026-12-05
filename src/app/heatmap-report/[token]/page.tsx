import { notFound } from "next/navigation";
import { HeatmapReport } from "@/components/heatmap-report/heatmap-report";
import { sharedHeatmapReport } from "@/lib/heatmap-report-data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Local Ranking Report", robots: { index: false, follow: false } };

/** A heat map report opened from the owner's share link. Read-only; no sign-in. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const shared = await sharedHeatmapReport((await params).token);
  if (!shared) notFound();
  return <HeatmapReport report={shared.report} />;
}
