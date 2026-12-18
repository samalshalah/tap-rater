import { z } from "zod";
import { agentMutation, getPostAgent, requestPlanNow, savePostAgent } from "@/lib/post-agent/agent";
import { mobileError, mobileFailure, mobileJson, postsAvailable, readJsonBody, requireMobileCustomer } from "@/lib/mobile-api";

/** The AI post agent's settings for one location, e.g. to turn on "approve automatically after 48 hours" from "Needs you". */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  if (!(await postsAvailable(auth.session.email))) return mobileJson({ available: false });
  const businessId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("businessId"));
  if (!businessId.success) return mobileError("Choose a location.", 400);
  try {
    return mobileJson(await getPostAgent(auth.actor, businessId.data));
  } catch (error) {
    return mobileFailure(error, "The post agent is unavailable right now. Try again shortly.");
  }
}

export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  if (!(await postsAvailable(auth.session.email))) return mobileError("The post agent isn’t available for this account yet.", 410);
  const body = await readJsonBody(request, 4_000);
  if ("response" in body) return body.response;
  const parsed = agentMutation.safeParse(body.value);
  if (!parsed.success) return mobileError("Check the post agent settings.", 400);
  const input = parsed.data;
  try {
    if (input.action === "planNow") return mobileJson(await requestPlanNow(auth.actor, input.businessId));
    return mobileJson(await savePostAgent(auth.actor, input.businessId, input.version, input.settings));
  } catch (error) {
    return mobileFailure(error, "The post agent is unavailable right now. Try again shortly.");
  }
}
