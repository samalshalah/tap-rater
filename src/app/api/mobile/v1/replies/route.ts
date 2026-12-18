import { z } from "zod";
import { mobileError, mobileFailure, mobileJson, postsAvailable, requireMobileCustomer } from "@/lib/mobile-api";
import { waitingReplies } from "@/lib/waiting-replies";

/** AI review replies waiting for the client at one location (4–5★ only, as on the dashboard). */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  if (!(await postsAvailable(auth.session.email))) return mobileJson({ available: false });
  const businessId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("businessId"));
  if (!businessId.success) return mobileError("Choose a location.", 400);
  try {
    return mobileJson(await waitingReplies(auth.actor, businessId.data));
  } catch (error) {
    return mobileFailure(error);
  }
}
