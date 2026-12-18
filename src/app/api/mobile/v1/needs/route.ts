import { z } from "zod";
import { mobileError, mobileFailure, mobileJson, postsAvailable, requireMobileCustomer } from "@/lib/mobile-api";
import { needsYou, needsYouAll } from "@/lib/needs-you";

/** "Needs you": every location's waiting items, or one location's with ?businessId=. Same data as the dashboard. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  if (!(await postsAvailable(auth.session.email))) return mobileJson({ available: false });
  const businessId = new URL(request.url).searchParams.get("businessId");
  if (businessId !== null && !z.string().uuid().safeParse(businessId).success) return mobileError("Choose a location.", 400);
  try {
    return mobileJson(businessId ? await needsYou(auth.actor, businessId) : await needsYouAll(auth.actor));
  } catch (error) {
    return mobileFailure(error);
  }
}
