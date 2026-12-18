import { getCustomerPortal } from "@/lib/customer-portal";
import { normalizeDeviceCode } from "@/lib/device-activation";
import { getDeviceByCode } from "@/lib/device-repository";
import { mobileError, mobileFailure, mobileJson, requireMobileCustomer } from "@/lib/mobile-api";

/**
 * After the app reads a stand's tag or QR code: is it a Tap Rater stand, is it activated, and is it this account's?
 * Another account's label, location and link are never returned.
 */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const deviceCode = normalizeDeviceCode(new URL(request.url).searchParams.get("code") ?? "");
  if (!deviceCode) return mobileError("This isn't a Tap Rater stand code.", 400);
  try {
    const device = await getDeviceByCode(deviceCode);
    if (!device) return mobileJson({ found: false, deviceCode }, 404);
    const portal = await getCustomerPortal(auth.session.email);
    const mine = portal.devices.some((owned) => owned.id === device.id);
    return mobileJson({
      found: true,
      deviceCode: device.deviceCode,
      status: device.status,
      needsActivation: device.status === "unactivated",
      mine,
      ...(mine ? { label: device.label ?? null, destinationType: device.destinationType ?? null } : {})
    });
  } catch (error) {
    return mobileFailure(error);
  }
}
