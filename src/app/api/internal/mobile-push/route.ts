import { timingSafeEqual } from "node:crypto";
import { runMobilePush } from "@/lib/mobile-push";

/** Called by the Worker's cron: sends new phone alerts and reads Expo's receipts. Idle until the push tables exist. */
export async function POST(request: Request) {
  const expected = process.env.ADMIN_SESSION_SECRET;
  const received = request.headers.get("x-internal-secret");
  if (!expected || !received || Buffer.byteLength(expected) !== Buffer.byteLength(received) || !timingSafeEqual(Buffer.from(expected), Buffer.from(received))) {
    return new Response(null, { status: 401 });
  }
  return Response.json(await runMobilePush());
}
