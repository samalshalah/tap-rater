import { z } from "zod";
import {
  approveLiveDraft,
  cancelScheduledReply,
  flagLiveReview,
  generateLiveReply,
  listLiveWorkspaces,
  livePublishingEnabled,
  liveReviewPage,
  publishLiveReply,
  saveLiveDraft,
  suggestLiveReply
} from "@/lib/google-business/live-reviews";
import { mobileError, mobileFailure, mobileJson, readJsonBody, requireMobileCustomer, reviewsGate } from "@/lib/mobile-api";

const uuid = z.string().uuid();
const version = z.number().int().positive();

/**
 * What the app can do to a review: the reply actions a client has on the website.
 * Connection, settings and AI-knowledge actions stay on the website.
 */
const mobileReviewAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id: uuid, draft: z.string().trim().max(4000), version }).strict(),
  z.object({ action: z.literal("generate"), id: uuid, version }).strict(),
  z.object({ action: z.literal("suggest"), id: uuid }).strict(),
  z.object({ action: z.literal("approve"), id: uuid, version }).strict(),
  z.object({ action: z.literal("publish"), id: uuid, version, confirmPublicReply: z.literal(true) }).strict(),
  z.object({ action: z.literal("spam"), id: uuid, spam: z.boolean(), version }).strict(),
  z.object({ action: z.literal("cancelScheduled"), id: uuid }).strict()
]);

/** Every location's review summary, or one location's reviews with ?businessId=&offset=&view=. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const gate = await reviewsGate(auth.session.email);
  if (gate) return gate;
  const params = new URL(request.url).searchParams;
  const view = params.get("view") || "all";
  try {
    if (params.has("businessId")) {
      const page = z
        .object({ businessId: uuid, offset: z.coerce.number().int().min(0).max(100_000) })
        .safeParse({ businessId: params.get("businessId"), offset: params.get("offset") || 0 });
      if (!page.success) return mobileError("Invalid review page.", 400);
      return mobileJson(await liveReviewPage(auth.actor, page.data.businessId, page.data.offset, undefined, view));
    }
    return mobileJson({
      workspaces: await listLiveWorkspaces(auth.actor, undefined, null, view),
      publishingEnabled: livePublishingEnabled()
    });
  } catch (error) {
    return mobileFailure(error, "Google reviews are unavailable right now. Try again shortly.");
  }
}

export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const gate = await reviewsGate(auth.session.email);
  if (gate) return gate;
  const body = await readJsonBody(request, 12_000);
  if ("response" in body) return body.response;
  const parsed = mobileReviewAction.safeParse(body.value);
  if (!parsed.success) return mobileError("Check the request and try again.", 400);
  const input = parsed.data;
  const actor = auth.actor;
  try {
    switch (input.action) {
      case "save":
        return mobileJson(await saveLiveDraft(actor, input.id, input.draft, input.version));
      case "generate":
        return mobileJson(await generateLiveReply(actor, input.id, input.version));
      case "suggest":
        return mobileJson({ suggestions: await suggestLiveReply(actor, input.id) });
      case "approve":
        return mobileJson(await approveLiveDraft(actor, input.id, input.version));
      case "publish":
        return mobileJson(await publishLiveReply(actor, input.id, input.version));
      case "spam":
        return mobileJson(await flagLiveReview(actor, input.id, input.spam, input.version));
      case "cancelScheduled":
        return mobileJson(await cancelScheduledReply(actor, input.id));
    }
  } catch (error) {
    return mobileFailure(error, "Google reviews could not complete this request. Try again shortly.");
  }
}
