import { mobileError, mobileFailure, mobileJson } from "@/lib/mobile-api";
import { EncoderUnavailableError, getUnencodedDevices, requireMobileAdmin } from "@/lib/mobile-admin";

/** Owner only: the next stands to program, each with the one URL its tag may hold. */
export async function GET(request: Request) {
  const denied = requireMobileAdmin(request);
  if (denied) return denied;
  try {
    return mobileJson({ devices: await getUnencodedDevices() });
  } catch (error) {
    if (error instanceof EncoderUnavailableError) return mobileError(error.message, 503, "ENCODER_UNAVAILABLE");
    return mobileFailure(error);
  }
}
