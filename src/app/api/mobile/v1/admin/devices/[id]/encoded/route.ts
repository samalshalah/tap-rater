import { z } from "zod";
import { mobileError, mobileFailure, mobileJson, readJsonBody } from "@/lib/mobile-api";
import { EncoderUnavailableError, normalizeTagUid, recordEncodedTag, requireMobileAdmin } from "@/lib/mobile-admin";

const input = z.object({ tagUid: z.string().max(60), locked: z.boolean() }).strict();

/** Owner only: after the app wrote the stand's URL to a tag and read it back, record the tag (and that it's locked). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = requireMobileAdmin(request);
  if (denied) return denied;
  const { id } = await params;
  const body = await readJsonBody(request, 500);
  if ("response" in body) return body.response;
  const parsed = input.safeParse(body.value);
  const tagUid = parsed.success ? normalizeTagUid(parsed.data.tagUid) : null;
  if (!z.string().uuid().safeParse(id).success || !parsed.success || !tagUid) return mobileError("Check the stand and tag.", 400);
  try {
    const result = await recordEncodedTag(id, tagUid, parsed.data.locked);
    if (!result.ok) return mobileError(result.message, result.status);
    return mobileJson(result);
  } catch (error) {
    if (error instanceof EncoderUnavailableError) return mobileError(error.message, 503, "ENCODER_UNAVAILABLE");
    return mobileFailure(error);
  }
}
