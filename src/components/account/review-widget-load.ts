import type { WidgetSnapshot } from "@/lib/review-widget";

const endpoint = "/api/account/reviews/widget";
const early = new Map<string, { at: number; request: Promise<WidgetSnapshot> }>();

/** Fetches JSON, giving up after `ms` so a stalled request never leaves the page loading forever. */
export async function fetchJson(url: string, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } finally { clearTimeout(timer); }
}

async function request(businessId: string): Promise<WidgetSnapshot> {
  let result;
  try { result = await fetchJson(`${endpoint}?businessId=${encodeURIComponent(businessId)}`, 10000); }
  catch { throw new Error("The website widget is taking too long to load. Please refresh the page."); }
  if (!result.response.ok) throw new Error(result.data.error || "The website widget is unavailable.");
  return result.data as WidgetSnapshot;
}

/** Starts loading a location's widget settings while the rest of the page is still loading. */
export function prefetchWidget(businessId: string) {
  if (!businessId || early.has(businessId)) return;
  const entry = { at: Date.now(), request: request(businessId) };
  entry.request.catch(() => early.delete(businessId));
  early.set(businessId, entry);
}

/** Widget settings for one location: the early request if it is fresh, otherwise a new one. */
export function loadWidget(businessId: string, fresh = false) {
  const entry = early.get(businessId);
  early.delete(businessId);
  return !fresh && entry && Date.now() - entry.at < 30000 ? entry.request : request(businessId);
}
