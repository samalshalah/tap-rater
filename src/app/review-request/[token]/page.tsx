import type { Metadata } from "next";
import { reviewRequestByToken } from "@/lib/review-requests";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review emails", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Unsubscribe page linked from every review request email. A button, so link scanners cannot unsubscribe anyone. */
export default async function ReviewRequestUnsubscribePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ stopped?: string }> }) {
  const [{ token }, { stopped }] = await Promise.all([params, searchParams]);
  let request: Awaited<ReturnType<typeof reviewRequestByToken>> = null, unavailable = false;
  try { request = await reviewRequestByToken(token); } catch { unavailable = true; }
  return <section className="tr-section bg-[#f6f8ff] px-4 py-12 sm:py-16"><div className="mx-auto max-w-xl rounded-xl border border-line bg-white p-6 sm:p-8">
    {unavailable ? <p>This page could not load just now. Please refresh in a moment.</p>
      : !request ? <><h1 className="text-2xl font-semibold">This link is not valid.</h1><p className="mt-3 text-muted">It may have been copied incompletely.</p></>
      : request.optedOut || stopped ? <><h1 className="text-2xl font-semibold">You&apos;re unsubscribed</h1><p className="mt-3 text-muted">{request.business} will not send you review emails through Tap Rater again.</p></>
      : <><h1 className="text-2xl font-semibold">Stop review emails from {request.business}?</h1>
        <p className="mt-3 text-muted">You will no longer get emails asking you to review {request.business}.</p>
        <form method="post" action={`/api/review-request/${token}`} className="mt-6"><button type="submit" className="tr-button-primary">Unsubscribe</button></form></>}
  </div></section>;
}
