import { getCustomerPortal } from "@/lib/customer-portal";
import { mobileFailure, mobileJson, requireMobileCustomer } from "@/lib/mobile-api";

/** The account's stands (ordered and activated) and its activated devices with tap counts. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  try {
    const portal = await getCustomerPortal(auth.session.email);
    return mobileJson({
      stands: portal.stands.map((stand) => ({
        id: stand.id,
        // The id to send to /api/mobile/v1/stands/{registryId} to change the label or location. Missing until the stand is registered.
        registryId: stand.registryId ?? null,
        standId: stand.standId ?? null,
        title: stand.title,
        kind: stand.kind,
        deviceCode: stand.deviceCode ?? null,
        label: stand.standLabel ?? null,
        locationId: stand.assignedBusinessId ?? null,
        locationName: stand.assignedBusinessName ?? null,
        assignmentVersion: stand.assignmentVersion ?? 0
      })),
      devices: portal.devices.map((device) => ({
        id: device.id,
        deviceCode: device.deviceCode,
        status: device.status,
        label: device.label ?? null,
        destinationType: device.destinationType ?? null,
        tapCount: device.tapCount
      }))
    });
  } catch (error) {
    return mobileFailure(error);
  }
}
