import { minimumAppVersion, mobileApiVersion, mobileJson } from "@/lib/mobile-api";

/** Read by the app at start-up, before sign-in: an older app than minAppVersion asks the user to update. */
export function GET() {
  return mobileJson({ apiVersion: mobileApiVersion, minAppVersion: minimumAppVersion });
}
