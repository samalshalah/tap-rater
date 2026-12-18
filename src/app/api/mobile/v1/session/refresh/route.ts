import { mobileJson, mobileTokenResponse, requireMobileCustomer } from "@/lib/mobile-api";

/** Swaps a valid token for a fresh one, so an app in regular use stays signed in. A revoked token can't be refreshed. */
export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  return mobileJson(mobileTokenResponse(auth.session.email));
}
