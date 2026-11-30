import { directoryDefinitions } from './directory-catalog';
import { liveDb, LiveReviewError } from './google-business/live-reviews';
import { clientFor } from './google-business/live-review-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Listing scanner. Two Google searches per location (phone number, then name + city) through DataForSEO,
 * then each result is matched to a known directory by its web address and compared with the location's
 * name and phone. It only reads search results: nothing is submitted to any directory.
 * "Not found" means not found in Google's results, which is a strong hint, not proof, that a listing is missing.
 */

// Directories whose listing pages Google indexes, keyed by catalog id. Apps, car GPS, voice assistants and
// data aggregators have no public listing pages, so search can't check them.
export const scanDomains: Record<string, readonly string[]> = {
  'yelp': ['yelp.com'], 'facebook': ['facebook.com'], 'bbb': ['bbb.org'], 'yp-com': ['yellowpages.com'],
  'superpages': ['superpages.com'], 'dexknows': ['dexknows.com'], 'mapquest': ['mapquest.com'], 'foursquare': ['foursquare.com'],
  'tripadvisor': ['tripadvisor.com'], 'nextdoor': ['nextdoor.com'], 'merchantcircle': ['merchantcircle.com'], 'hotfrog': ['hotfrog.com'],
  'brownbook-net': ['brownbook.net'], 'chamberofcommerce-com': ['chamberofcommerce.com'], 'citysquares': ['citysquares.com'],
  'cylex': ['cylex.us.com', 'cylex-usa.com'], 'ezlocal': ['ezlocal.com'], 'elocal': ['elocal.com'], 'n49': ['n49.com'],
  'showmelocal': ['showmelocal.com'], 'golocal247': ['golocal247.com'], 'ibegin': ['ibegin.com'], 'tupalo': ['tupalo.net', 'tupalo.com'],
  'opendi': ['opendi.us'], 'find-open': ['find-open.com'], 'uscity-net': ['uscity.net'], 'yellowpagesdirectory': ['yellowpagesdirectory.com'],
  'ziplocalonline': ['ziplocal.com'], 'hours-com': ['hours.com'], 'doordash': ['doordash.com'], 'uber-eats': ['ubereats.com'],
  'postmates': ['postmates.com'], 'instacart': ['instacart.com'], 'instagram': ['instagram.com'], 'tiktok': ['tiktok.com'],
  'apple-maps': ['maps.apple.com'], 'waze': ['waze.com'], 'yahoo': ['local.yahoo.com'], 'my-local-services': ['mylocalservices.com'],
  'dun-bradstreet': ['dnb.com'], '8coupons': ['8coupons.com'], 'tellows': ['tellows.com'],
};
export const scannableDirectories = directoryDefinitions.filter((d) => scanDomains[d.id]);

export type SearchItem = { url: string; title: string; description: string; domain?: string; site?: string; siteName?: string; crumb?: string };
export type ListingFinding = { directory: string; url: string; title: string; status: 'listed' | 'needs_update'; phone: string; note: string };
export type ScanLocation = { business_name: string; address: string | null; phone: string | null };

export const phoneDigits = (value: string | null | undefined) => { const d = (value || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
export const formatPhone = (digits: string) => digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : digits;
const phonesIn = (text: string) => [...text.matchAll(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g)].map((m) => phoneDigits(m[0])).filter(Boolean);
const stop = new Set(['the', 'and', 'of', 'llc', 'inc', 'co', 'company', 'a', 'an', 'at', 'in', 'dds', 'pc', 'pllc']);
const words = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 1 && !stop.has(w));

/** True when most of the business name's words appear in the text (handles "Bingo Tires & Auto Services" vs "Bingo Tires and Auto"). */
export function nameMatches(name: string, text: string) {
  const wanted = words(name); if (!wanted.length) return false;
  const have = new Set(words(text));
  return wanted.filter((w) => have.has(w)).length / wanted.length >= 0.6;
}

/** City and state from a Google-style address: "400 Emmet St N, Charlottesville, VA 22903, USA". */
export function cityState(address: string | null) {
  const parts = (address || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.at(-1)?.toUpperCase() === 'USA' || parts.at(-1)?.toUpperCase() === 'UNITED STATES') parts.pop();
  if (parts.length < 2) return '';
  const state = parts.at(-1)!.split(/\s+/)[0];
  return `${parts.at(-2)} ${state}`.trim();
}

function domainOf(url: string) { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } }
const isGoogleHost = (host: string) => /(^|\.)google\.[a-z.]+$/i.test(host);
/** Google sometimes wraps result links (google.com/goto?..., google.com/url?...). Return the real page address inside. */
export function unwrapLink(url: string) {
  try {
    const u = new URL(url);
    if (!isGoogleHost(u.hostname)) return url;
    for (const value of u.searchParams.values()) {
      if (!/^https?:\/\//i.test(value)) continue;
      const inner = new URL(value);
      if (!isGoogleHost(inner.hostname)) return inner.toString();
    }
    return url;
  } catch { return url; }
}
/** Host from Google's displayed breadcrumb, e.g. "https://www.yelp.com › biz › bingo" → "yelp.com". */
export function breadcrumbHost(breadcrumb: string) {
  const first = breadcrumb.trim().split(/\s|›/)[0] || '';
  return domainOf(/^https?:\/\//i.test(first) ? first : 'https://' + first);
}
const label = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const byHost = (host: string) => host && !isGoogleHost(host) ? scannableDirectories.find((d) => scanDomains[d.id].some((domain) => host === domain || host.endsWith('.' + domain))) : undefined;
const byName = (name: string) => { const n = label(name); return n ? scannableDirectories.find((d) => [d.name, ...d.aliases].some((alias) => label(alias) === n)) : undefined; };
/**
 * Which directory a result belongs to. Google now often wraps result links in an opaque google.com redirect,
 * so the site is read from the result's domain, its displayed breadcrumb, its website name, or the site name
 * at the end of its title ("… - Yelp"), in that order.
 */
function directoryFor(item: SearchItem) {
  return byHost((item.domain || '').toLowerCase().replace(/^www\./, '')) || byHost(domainOf(item.url)) || byHost(item.site || '')
    || byName(item.siteName || '') || byName(item.title.split(/\s[-|–—]\s/).at(-1) || '');
}

/** City from a Google-style address: "1330 Old Bridge Rd, Woodbridge, VA 22192, USA" → "Woodbridge". */
export function cityOf(address: string | null) {
  const parts = (address || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (/^(usa|united states)$/i.test(parts.at(-1) || '')) parts.pop();
  return parts.length >= 2 ? parts.at(-2)! : '';
}
const mentions = (text: string, phrase: string) => Boolean(phrase) && new RegExp(`(^|[^\\p{L}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(text);

/** A real page address from Google's breadcrumb ("https://www.yelp.com › biz › bingo"), or just the site when the path is shortened. */
export function breadcrumbUrl(breadcrumb: string) {
  const parts = breadcrumb.split('›').map((p) => p.trim()).filter(Boolean);
  const host = breadcrumbHost(breadcrumb); if (!host) return '';
  const origin = `https://${/^https?:\/\/www\./i.test(parts[0] || '') ? 'www.' : ''}${host}`;
  const path = parts.slice(1);
  return path.length && !path.some((p) => /\.\.\.|…|\s/.test(p)) ? `${origin}/${path.map(encodeURIComponent).join('/')}` : origin;
}

/**
 * First matching result per directory, kept only when it is clearly this location: its phone appears, or its
 * name and its city both appear. Name alone isn't enough, because brands with several locations share a name.
 */
export function matchListings(items: SearchItem[], location: ScanLocation): ListingFinding[] {
  const ownPhone = phoneDigits(location.phone), city = cityOf(location.address), seen = new Map<string, ListingFinding>();
  for (const item of items) {
    const directory = directoryFor(item); if (!directory || seen.has(directory.name)) continue;
    const text = `${item.title} ${item.description}`, phones = phonesIn(text);
    const phoneMatch = Boolean(ownPhone) && phones.includes(ownPhone), named = nameMatches(location.business_name, text);
    const inCity = !city || mentions(`${text} ${item.crumb || ''}`, city);
    if (!phoneMatch && !(named && inCity)) continue;
    const otherPhone = ownPhone ? phones.find((p) => p !== ownPhone) : undefined;
    const wrongPhone = Boolean(otherPhone) && !phoneMatch;
    // Keep the real page address; Google's redirect links are opaque and may stop working.
    const url = isGoogleHost(domainOf(item.url)) ? breadcrumbUrl(item.crumb || '') : item.url;
    seen.set(directory.name, {
      directory: directory.name, url: url.slice(0, 2048), title: item.title.slice(0, 200),
      status: wrongPhone ? 'needs_update' : 'listed', phone: formatPhone(phoneMatch ? ownPhone : otherPhone || ''),
      note: wrongPhone ? `Scan: this listing shows ${formatPhone(otherPhone!)}, but your phone is ${formatPhone(ownPhone)}.` : '',
    });
  }
  return [...seen.values()];
}

type RawItem = { type?: unknown; url?: unknown; domain?: unknown; title?: unknown; description?: unknown; breadcrumb?: unknown; website_name?: unknown };
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** One Google search (US, English, top 50 results) through DataForSEO's live organic endpoint. */
export async function searchGoogle(keyword: string, fetcher: typeof fetch = fetch, env: Record<string, string | undefined> = process.env, depth = 50) {
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) throw new LiveReviewError("The listing scanner isn't configured yet.", 503);
  let response: Response;
  try {
    response = await fetcher('https://api.dataforseo.com/v3/serp/google/organic/live/advanced', {
      method: 'POST', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(40000),
      headers: { Authorization: `Basic ${Buffer.from(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`).toString('base64')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([{ keyword, location_code: 2840, language_code: 'en', device: 'desktop', depth }]),
    });
  } catch (error) {
    // A slow or unreachable provider gets a plain message instead of the generic "unavailable".
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    console.warn('Listing scan search did not respond', { timedOut });
    throw new LiveReviewError(timedOut ? 'The search provider is slow right now and didn’t answer in time. Try the scan again in a few minutes.' : "The listing scan couldn't reach the search provider. Try again later.", 504);
  }
  if (!response.ok) throw new LiveReviewError("The listing scan couldn't reach the search provider. Try again later.", 502);
  const body = (await response.json().catch(() => null)) as { status_code?: number; tasks?: { status_code?: number; status_message?: string; cost?: number; result?: { items?: RawItem[] | null }[] | null }[] | null } | null;
  const task = body?.tasks?.[0];
  if (body?.status_code !== 20000 || !task || task.status_code !== 20000) {
    const code = task?.status_code ?? body?.status_code ?? 'unknown';
    console.warn('Listing scan search failed', { code, message: str(task?.status_message).slice(0, 120) });
    throw new LiveReviewError(`The search provider didn't return results (code ${code}). Try again later.`, 502);
  }
  const raw: RawItem[] = Array.isArray(task.result?.[0]?.items) ? task.result![0].items! : [];
  const items: SearchItem[] = raw.filter((i) => i.type === 'organic' && str(i.url)).map((i) => {
    // When Google wraps the link, its reported domain is google.com too, so trust the unwrapped address instead.
    const url = unwrapLink(str(i.url)), wrapped = url !== str(i.url);
    return { url, title: str(i.title), description: str(i.description), domain: wrapped || isGoogleHost(str(i.domain)) ? undefined : str(i.domain) || undefined, site: breadcrumbHost(str(i.breadcrumb)) || undefined, siteName: str(i.website_name) || undefined, crumb: str(i.breadcrumb) || undefined };
  });
  // A few raw results are kept with the scan so an empty result can be explained later (the link itself is not stored).
  const sample = raw.slice(0, 6).map((i) => ({ type: str(i.type), domain: str(i.domain), breadcrumb: str(i.breadcrumb).slice(0, 80), website_name: str(i.website_name).slice(0, 60), title: str(i.title).slice(0, 80) }));
  return { items, sample, costMicroUsd: Math.ceil((typeof task.cost === 'number' ? task.cost : 0) * 1e6) };
}

export const scanCooldownHours = 20;
/** Directories searched one by one with site: (the ones customers actually use). */
export const keyDirectorySites = ['yelp.com', 'facebook.com', 'bbb.org', 'yellowpages.com', 'mapquest.com', 'foursquare.com', 'tripadvisor.com', 'nextdoor.com'] as const;

/** The location's primary phone straight from its connected Google profile; empty if not connected or unavailable. */
async function googlePhone(businessId: string, sql: ReturnType<typeof liveDb>) {
  try {
    const [link] = await sql`SELECT owner,parent FROM google_review_links WHERE business_id=${businessId} AND enabled AND parent LIKE 'accounts/%/locations/%' LIMIT 1`;
    if (!link) return '';
    const client = await clientFor(String(link.owner));
    return (await client.getProfile('locations/' + String(link.parent).split('/locations/')[1])).phone || '';
  } catch { return ''; }
}

/** Scan one location's listings and save what was found. At most one scan per location every 20 hours. */
export async function scanListings(actor: ReviewActor, businessId: string, sql = liveDb(), fetcher: typeof fetch = fetch, env: Record<string, string | undefined> = process.env) {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [location] = await sql`SELECT b.id,b.customer_id,b.business_name,b.address,
      coalesce(nullif(b.phone,''),(SELECT p.observed->>'phone' FROM google_profile_drafts p WHERE p.business_id=b.id ORDER BY p.synced_at DESC NULLS LAST LIMIT 1),'') AS phone
    FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${businessId} AND c.account_status='active' AND b.status IS DISTINCT FROM 'marketing_removed' AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  const [recent] = await sql`SELECT created_at FROM local_listing_scans WHERE business_id=${businessId} AND created_at>now()-${scanCooldownHours}*interval '1 hour' ORDER BY created_at DESC LIMIT 1`;
  if (recent) throw new LiveReviewError('This location was scanned in the last day. Results update once a day.', 429);
  const name = String(location.business_name || '').trim();
  let phone = phoneDigits(location.phone as string | null);
  if (!phone) phone = phoneDigits(await googlePhone(businessId, sql));
  if (!name) throw new LiveReviewError('Add the business name before scanning.', 400);
  const place = cityState(location.address as string | null), quotedName = `"${name.replace(/"/g, '')}"`;
  // Two broad searches, plus one search inside each key directory (small locations rarely surface in broad results).
  const queries: { keyword: string; depth: number }[] = [
    ...(phone ? [{ keyword: `"${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}"`, depth: 50 }] : []),
    { keyword: `${quotedName} ${place}`.trim(), depth: 50 },
    ...keyDirectorySites.map((site) => ({ keyword: `site:${site} ${quotedName} ${place}`.trim(), depth: 10 })),
  ];
  let cost = 0; const items: SearchItem[] = [], searches: { query: string; results: number; sites: string[]; sample: unknown[] }[] = [];
  let lastError: unknown = null;
  // Both searches run at the same time, so a scan takes as long as the slower one, not both added up.
  const settled = await Promise.allSettled(queries.map((query) => searchGoogle(query.keyword, fetcher, env, query.depth)));
  settled.forEach((outcome, index) => {
    const query = queries[index].keyword;
    if (outcome.status === 'fulfilled') {
      const result = outcome.value; cost += result.costMicroUsd; items.push(...result.items);
      searches.push({ query, results: result.items.length, sites: [...new Set(result.items.map((i) => (i.domain || domainOf(i.url)).replace(/^www\./, '')).filter(Boolean))].slice(0, 25), sample: result.sample });
    } else { lastError = outcome.reason; searches.push({ query, results: 0, sites: [], sample: [{ error: outcome.reason instanceof Error ? outcome.reason.message.slice(0, 160) : 'failed' }] }); }
  });
  // Only give up when every search failed; one failed search still leaves useful results.
  if (lastError && searches.every((x) => x.results === 0 && x.sites.length === 0 && x.sample.some((v) => typeof v === 'object' && v !== null && 'error' in v))) throw lastError;
  const findings = matchListings(items, { business_name: name, address: location.address as string | null, phone });
  const foundNames = new Set(findings.map((f) => f.directory));
  const notFound = scannableDirectories.filter((d) => !foundNames.has(d.name)).map((d) => d.name);
  for (const f of findings) {
    // Fill rows nobody has checked by hand; refresh rows an earlier scan filled. Manual checks are never overwritten.
    await sql`INSERT INTO local_directory_listings (business_id,customer_id,directory,status,listing_url,listed_name,listed_address,listed_phone,notes,listed_website,checked_at,found_by_scan_at)
      VALUES (${businessId},${location.customer_id},${f.directory},${f.status},${f.url},${f.title},'',${f.phone},${f.note},'',now(),now())
      ON CONFLICT (business_id,directory) DO UPDATE SET status=EXCLUDED.status,listing_url=EXCLUDED.listing_url,listed_name=EXCLUDED.listed_name,
        listed_phone=EXCLUDED.listed_phone,notes=EXCLUDED.notes,checked_at=now(),found_by_scan_at=now(),correction_state='draft',approved_profile_version=NULL,
        version=local_directory_listings.version+1,updated_at=now()
      WHERE local_directory_listings.customer_id=EXCLUDED.customer_id AND (local_directory_listings.found_by_scan_at IS NOT NULL OR local_directory_listings.status='not_checked')`;
  }
  // A directory an earlier scan filled but this scan no longer confirms goes back to "Not checked". Manual rows are untouched.
  await sql`UPDATE local_directory_listings SET status='not_checked',listing_url='',listed_name='',listed_phone='',notes='',checked_at=NULL,found_by_scan_at=NULL,
      correction_state='draft',approved_profile_version=NULL,version=version+1,updated_at=now()
    WHERE business_id=${businessId} AND customer_id=${location.customer_id} AND found_by_scan_at IS NOT NULL AND NOT (directory = ANY(${[...foundNames]}::text[]))`;
  const needsUpdate = findings.filter((f) => f.status === 'needs_update').length;
  const [saved] = await sql`INSERT INTO local_listing_scans (business_id,found,needs_update,not_found,cost_microusd,results)
    VALUES (${businessId},${findings.length},${needsUpdate},${notFound.length},${cost},${JSON.stringify([...findings, { searches }])}::jsonb)
    RETURNING created_at`;
  return { scannedAt: new Date(saved.created_at as string).toISOString(), found: findings.length, needsUpdate, notFound, checked: scannableDirectories.length, costMicroUsd: cost, searchResults: searches.reduce((n, s) => n + s.results, 0) };
}
