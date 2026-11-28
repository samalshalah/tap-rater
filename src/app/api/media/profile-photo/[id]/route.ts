import { z } from "zod";
import { getProductMediaBucket } from "@/lib/admin-media-storage";
import { liveDb } from "@/lib/google-business/live-review-core";

export const dynamic = "force-dynamic";
// Photos a business uploaded for its Google profile; public so Google can fetch them. Not indexed.
const headers = { "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" };
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const missing = () => new Response(null, { status: 404, headers: { ...headers, "Cache-Control": "no-store" } });
  if (!z.string().uuid().safeParse(id).success) return missing();
  try {
    const [row] = await liveDb()`SELECT storage_key FROM google_profile_photos WHERE id=${id}`;
    if (!row) return missing();
    const object = await (await getProductMediaBucket())?.get(String(row.storage_key));
    const body = object?.body ?? await object?.arrayBuffer?.();
    if (!body) return missing();
    return new Response(body, { headers: { ...headers, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
  } catch { return missing(); }
}
