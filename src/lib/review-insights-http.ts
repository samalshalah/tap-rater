import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCustomerApi } from "./customer-auth";
import { customerFeaturePreview } from "./feature-preview";
import { LiveReviewError } from "./google-business/live-review-core";
import { reviewGrowth } from "./review-growth";
import { competitorRatings } from "./competitor-ratings";

/** Review growth + nearby competitor ratings. Preview accounts only until released to every customer. */
export const reviewInsightsEnabled: boolean = false;
const noStore = { "Cache-Control": "private, no-store" };

export async function handleReviewInsights(request: Request) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const actor = { kind: "customer" as const, email: auth.session.email };
  if (!reviewInsightsEnabled && !await customerFeaturePreview(actor.email)) return NextResponse.json({ error: "Not available yet." }, { status: 404, headers: noStore });
  const params = new URL(request.url).searchParams, id = z.string().uuid().safeParse(params.get("businessId"));
  if (!id.success) return NextResponse.json({ error: "Choose a location." }, { status: 400, headers: noStore });
  try {
    const growth = await reviewGrowth(actor, id.data);
    let competitors = null, competitorsError: string | null = null;
    try { competitors = await competitorRatings(actor, id.data, params.get("refresh") === "1"); }
    catch (error) { competitorsError = error instanceof LiveReviewError ? error.message : "Nearby competitors are unavailable right now."; }
    return NextResponse.json({ growth, competitors, competitorsError }, { headers: noStore });
  } catch (error) {
    return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : "Review insights are unavailable. Please try again." }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
  }
}
