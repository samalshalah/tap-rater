import { z } from "zod";
import { optimizationPausedMessage } from "@/lib/business-optimization-feature";
import { listPosts, mutatePost, postMutation } from "@/lib/google-business/profile-posts";
import { mobileError, mobileFailure, mobileJson, postsAvailable, readJsonBody, requireMobileCustomer, reviewsGate } from "@/lib/mobile-api";

/** Posts need the Reviews package and the Google posts release (or feature preview), as on the website. */
async function gate(email: string) {
  const reviews = await reviewsGate(email);
  if (reviews) return reviews;
  if (!(await postsAvailable(email))) return mobileError(optimizationPausedMessage, 410, "OPTIMIZATION_PAUSED");
  return null;
}

/** One location's posts: AI drafts waiting first, then scheduled and posted ones. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const blocked = await gate(auth.session.email);
  if (blocked) return blocked;
  const businessId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("businessId"));
  if (!businessId.success) return mobileError("Choose a location.", 400);
  try {
    return mobileJson(await listPosts(auth.actor, businessId.data));
  } catch (error) {
    return mobileFailure(error, "Google posts are unavailable right now. Try again shortly.");
  }
}

/** Approve, skip, edit, delete or write a post: the same actions and checks as the website's Posts pane. */
export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const blocked = await gate(auth.session.email);
  if (blocked) return blocked;
  const body = await readJsonBody(request, 20_000);
  if ("response" in body) return body.response;
  const parsed = postMutation.safeParse(body.value);
  if (!parsed.success) return mobileError("Check the post and try again.", 400);
  try {
    return mobileJson(await mutatePost(auth.actor, parsed.data));
  } catch (error) {
    return mobileFailure(error, "The post could not be saved. Try again shortly.");
  }
}
