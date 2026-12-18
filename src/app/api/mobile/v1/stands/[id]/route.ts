import { z } from "zod";
import { saveStandAssignment } from "@/lib/customer-stand-registry";
import { mobileError, mobileJson, readJsonBody, requireMobileCustomer } from "@/lib/mobile-api";

const input = z
  .object({
    businessId: z.string().uuid().nullable(),
    label: z.string().trim().max(80),
    version: z.number().int().nonnegative().max(2147483646)
  })
  .strict();

/** Gives a stand a label and a location, the same as the website's stand assignment. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const { id } = await params;
  const body = await readJsonBody(request, 1_000);
  if ("response" in body) return body.response;
  const value = input.safeParse(body.value);
  if (!z.string().uuid().safeParse(id).success || !value.success) return mobileError("Check the location and stand label.", 400);
  try {
    const saved = await saveStandAssignment(auth.session.email, id, value.data.businessId, value.data.label, value.data.version);
    if (!saved) return mobileError("This stand changed or the location is unavailable. Refresh and try again.", 409);
    return mobileJson({ saved: true, version: saved.assignment_version });
  } catch {
    return mobileError("The stand could not be saved. Try again shortly.", 503);
  }
}
