import { NextResponse } from "next/server";
import { requireCustomerApi } from "@/lib/customer-auth";
import { googleProfileEnabled } from "@/lib/business-optimization-feature";
import { customerFeaturePreview } from "@/lib/feature-preview";
import { LiveReviewError } from "@/lib/google-business/live-review-core";
import { groupMutation, listLocationGroups, setLocationGroup } from "@/lib/location-groups";

const noStore = { "Cache-Control": "no-store" };

/** Groups are used by Google Posts, so they follow the same gate: released, or accounts with feature preview. */
async function customer() {
  const auth = await requireCustomerApi(); if (auth.response) return { response: auth.response };
  const email = auth.session.email.trim().toLowerCase();
  return { email, enabled: googleProfileEnabled || await customerFeaturePreview(email) };
}
const failure = (error: unknown) => {
  if (!(error instanceof LiveReviewError)) console.error("Location groups request failed", { name: error instanceof Error ? error.name : typeof error });
  return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : "Groups are unavailable right now. Try again shortly." }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
};

export async function GET() {
  const who = await customer(); if ("response" in who) return who.response;
  if (!who.enabled) return NextResponse.json({ available: false, groups: [] }, { headers: noStore });
  try { return NextResponse.json(await listLocationGroups(who.email), { headers: noStore }); } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  const who = await customer(); if ("response" in who) return who.response;
  if (!who.enabled) return NextResponse.json({ error: "Location groups aren't available for this account yet." }, { status: 410, headers: noStore });
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const raw = await request.text(); if (raw.length > 1000) return NextResponse.json({ error: "Request too large." }, { status: 413 });
  let data: unknown; try { data = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = groupMutation.safeParse(data); if (!parsed.success) return NextResponse.json({ error: "Check the group name." }, { status: 400 });
  try { return NextResponse.json(await setLocationGroup(who.email, parsed.data), { headers: noStore }); } catch (error) { return failure(error); }
}
