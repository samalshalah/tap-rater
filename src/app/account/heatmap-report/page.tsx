import { redirect } from "next/navigation";
import { z } from "zod";
import { HeatmapReport } from "@/components/heatmap-report/heatmap-report";
import { requireCustomer } from "@/lib/customer-auth";
import { hasCustomerMarketingAccess } from "@/lib/customer-marketing-access";
import { customerFeaturePreview } from "@/lib/feature-preview";
import { heatmapFeatureEnabled } from "@/lib/heatmap-feature";
import { ownerHeatmapReport } from "@/lib/heatmap-report-data";
import { LiveReviewError } from "@/lib/google-business/live-reviews";
import { getPublicSiteUrl } from "@/lib/public-site-url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Heat Map Report", robots: { index: false, follow: false } };

/** The owner's heat map report for one location, with Save as PDF and a share link. */
export default async function Page({ searchParams }: { searchParams: Promise<{ businessId?: string }> }) {
  const session = await requireCustomer();
  // Same access as the heat map page: paused for customers, visible to preview accounts.
  if (!heatmapFeatureEnabled && !await customerFeaturePreview(session.email)) redirect("/account/reviews");
  if (!await hasCustomerMarketingAccess(session.email)) redirect("/account/reviews");
  const id = z.string().uuid().safeParse((await searchParams).businessId);
  if (!id.success) redirect("/account/heatmap");
  let result: Awaited<ReturnType<typeof ownerHeatmapReport>>;
  try {
    result = await ownerHeatmapReport(session.email, id.data);
  } catch (e) {
    const message = e instanceof LiveReviewError ? e.message : "The report is unavailable right now. Please try again.";
    return <div className="hr-page"><p role="alert">{message}</p></div>;
  }
  const shareUrl = result.share ? `${getPublicSiteUrl().replace(/\/$/, "")}/heatmap-report/${result.share.token}` : undefined;
  return <HeatmapReport report={result.report} shareUrl={shareUrl} expiresAt={result.share?.expiresAt} />;
}
