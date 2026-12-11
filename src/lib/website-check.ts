import { liveDb, LiveReviewError } from './google-business/live-reviews';
import { cityOf, nameMatches, phoneDigits } from './listing-scan';
import type { ReviewActor } from './review-workspaces';

/**
 * Website check: reads the location's own home page and robots.txt (free, no paid API) and checks what Google
 * and AI assistants look for: name, phone, city and hours on the page, business details in schema markup,
 * a phone-friendly layout, and that AI crawlers aren't blocked. Only public pages are read; nothing is changed.
 */

export type WebsiteFinding = { id: string; label: string; state: 'pass' | 'warn' | 'fail'; detail: string };
export type WebsiteReport = { url: string; finalUrl: string; checkedAt: string; score: number; findings: WebsiteFinding[]; error: string | null };
type Location = { business_name: string; address: string | null; phone: string | null };

/** Bots that fetch pages to answer questions (blocking them hides the site from AI answers). */
export const aiSearchCrawlers = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Bingbot'] as const;
/** Bots that collect pages for AI training (blocking them is common and only partly affects answers). */
export const aiTrainingCrawlers = ['GPTBot', 'ClaudeBot', 'Google-Extended'] as const;
export const aiCrawlers = [...aiSearchCrawlers, ...aiTrainingCrawlers] as const;
const MAX_BYTES = 1_500_000;

const textOf = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const meta = (html: string, name: string) => html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, 'i'))?.[0].match(/content=["']([^"']*)["']/i)?.[1]?.trim() ?? '';

/** Every JSON-LD object on the page, with @graph and arrays flattened. */
export function schemaObjects(html: string) {
  const out: Record<string, unknown>[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') { const o = v as Record<string, unknown>; if (o['@graph']) walk(o['@graph']); if (o['@type']) out.push(o); }
  };
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* Broken JSON-LD counts as none. */ }
  }
  return out;
}
const typesOf = (o: Record<string, unknown>) => (Array.isArray(o['@type']) ? o['@type'] : [o['@type']]).map(String);
const nonBusiness = new Set(['WebSite', 'WebPage', 'BreadcrumbList', 'ImageObject', 'SiteNavigationElement', 'SearchAction', 'Person', 'FAQPage', 'Article', 'BlogPosting', 'VideoObject', 'ItemList', 'ListItem', 'Product', 'Offer', 'ReadAction', 'EntryPoint']);

/** Which AI crawlers robots.txt blocks from the whole site (a "Disallow: /" in their group, or in "*" with no group of their own). */
export function blockedCrawlers(robots: string) {
  const groups: { agents: string[]; disallowAll: boolean }[] = [];
  let current: { agents: string[]; disallowAll: boolean } | null = null, lastWasAgent = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(), [key, ...rest] = line.split(':'), value = rest.join(':').trim();
    if (!key) continue;
    const k = key.trim().toLowerCase();
    if (k === 'user-agent') { if (!current || !lastWasAgent) { current = { agents: [], disallowAll: false }; groups.push(current); } current.agents.push(value.toLowerCase()); lastWasAgent = true; continue; }
    lastWasAgent = false;
    if (current && k === 'disallow' && value === '/') current.disallowAll = true;
  }
  return aiCrawlers.filter((bot) => {
    const own = groups.filter((g) => g.agents.includes(bot.toLowerCase()));
    return own.length ? own.some((g) => g.disallowAll) : groups.some((g) => g.agents.includes('*') && g.disallowAll);
  });
}

export function analyzeWebsite(input: { url: string; finalUrl: string; status: number; html: string; robots: string }, location: Location): Omit<WebsiteReport, 'checkedAt' | 'error'> {
  const { html, robots } = input, text = textOf(html), findings: WebsiteFinding[] = [];
  const add = (id: string, label: string, state: WebsiteFinding['state'], detail: string) => findings.push({ id, label, state, detail });
  const secure = /^https:/i.test(input.finalUrl);
  add('opens', 'Opens securely', input.status === 200 && secure ? 'pass' : input.status === 200 ? 'warn' : 'fail',
    input.status !== 200 ? `The home page answered with an error (${input.status}).` : secure ? 'The home page opens over https.' : "The site doesn't use https, so browsers mark it “Not secure”.");
  const name = location.business_name.trim(), title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? '';
  add('name', 'Business name on the page', nameMatches(name, text) ? 'pass' : 'fail', nameMatches(name, text) ? `“${name}” appears on the home page.` : `“${name}” doesn't appear on the home page, so AIs may not connect the site to your Google profile.`);
  const phone = phoneDigits(location.phone), digits = text.replace(/\D/g, '');
  add('phone', 'Phone number on the page', !phone ? 'warn' : digits.includes(phone) || html.replace(/\D/g, '').includes(phone) ? 'pass' : 'fail', !phone ? 'Add a phone number to your Google profile so we can compare it.' : digits.includes(phone) || html.replace(/\D/g, '').includes(phone) ? 'Your Google phone number is on the page.' : "Your Google phone number isn't on the home page. Show it as text, the same as on Google.");
  const city = cityOf(location.address);
  add('city', 'City on the page', !city ? 'warn' : text.toLowerCase().includes(city.toLowerCase()) ? 'pass' : 'fail', !city ? 'Add an address to the location so we can check this.' : text.toLowerCase().includes(city.toLowerCase()) ? `${city} is mentioned on the page.` : `${city} isn't mentioned on the home page. Say where you are, e.g. “${name} in ${city}”.`);
  const schema = schemaObjects(html), business = schema.find((o) => typesOf(o).some((t) => !nonBusiness.has(t)) && (o.address || o.telephone || typesOf(o).some((t) => /Business|Store|Service|Organization|Shop|Salon|Clinic|Restaurant|Dentist|Groom/i.test(t))));
  const fields = business ? (['name', 'address', 'telephone', 'openingHoursSpecification', 'aggregateRating'] as const).filter((f) => business[f] || (f === 'openingHoursSpecification' && business.openingHours)) : [];
  const fieldLabel: Record<string, string> = { name: 'name', address: 'address', telephone: 'phone', openingHoursSpecification: 'hours', aggregateRating: 'rating' };
  const missing = (['name', 'address', 'telephone', 'openingHoursSpecification'] as const).filter((f) => !fields.includes(f)).map((f) => fieldLabel[f]);
  add('schema', 'Business details for Google and AI', !business ? 'fail' : missing.length ? 'warn' : 'pass', !business ? 'The page has no business schema (LocalBusiness). It tells Google and AIs your name, address, phone and hours in a form they read exactly.' : missing.length ? `Business schema found (${typesOf(business).join(', ')}), but it's missing: ${missing.join(', ')}.` : `Business schema found (${typesOf(business).join(', ')}) with name, address, phone and hours.`);
  const hours = Boolean(business?.openingHours || business?.openingHoursSpecification) || /\b(mon|monday|tue|tues|wed|thu|thur|fri|sat|sun)[a-z]*\b[^.]{0,40}\d{1,2}(:\d\d)?\s*(am|pm|a\.m\.|p\.m\.)/i.test(text);
  add('hours', 'Opening hours', hours ? 'pass' : 'warn', hours ? 'Opening hours are on the page.' : "We couldn't find opening hours on the home page.");
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  add('mobile', 'Works on phones', viewport ? 'pass' : 'fail', viewport ? 'The page is set up for phone screens.' : "The page isn't set up for phone screens (no viewport tag). Most local searches happen on phones.");
  const description = meta(html, 'description') || meta(html, 'og:description');
  add('title', 'Page title and description', title && description ? 'pass' : 'warn', title && description ? `Title: “${title.slice(0, 80)}”.` : `${title ? '' : 'The page has no title. '}${description ? '' : 'The page has no description, so search results show random text.'}`.trim());
  const noindex = /noindex/i.test(meta(html, 'robots'));
  const blocked = blockedCrawlers(robots), search = blocked.filter((b) => (aiSearchCrawlers as readonly string[]).includes(b)), training = blocked.filter((b) => (aiTrainingCrawlers as readonly string[]).includes(b));
  add('crawlers', 'Open to search engines and AI', noindex || search.length ? 'fail' : training.length ? 'warn' : 'pass',
    noindex ? 'The page tells search engines not to list it (noindex).'
      : search.length ? `robots.txt blocks ${search.join(', ')}, which AI assistants use to read pages when answering, so they can't use your site.`
      : training.length ? `robots.txt blocks AI training bots (${training.join(', ')}). AI search can still read your site, but the AIs learn less about you, and Google-Extended limits Gemini. This is often a default "block AI bots" setting in your website builder or Cloudflare.`
      : 'Search engines and AI assistants are allowed to read the site.');
  const score = Math.round((findings.filter((f) => f.state === 'pass').length + findings.filter((f) => f.state === 'warn').length * 0.5) / findings.length * 100);
  return { url: input.url, finalUrl: input.finalUrl, score, findings };
}

/** Public web addresses only: http(s), a real host name, no credentials, no IP addresses or local names. */
export function safeSiteUrl(raw: string) {
  try {
    const u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port && !['80', '443'].includes(u.port)) return null;
    const host = u.hostname.toLowerCase();
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':') || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(host)) return null;
    return u;
  } catch { return null; }
}

export async function readPage(url: URL, fetcher: typeof fetch) {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const r = await fetcher(current.toString(), { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TapRaterSiteCheck/1.0; +https://taprater.com)', Accept: 'text/html,*/*' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      const next = safeSiteUrl(new URL(r.headers.get('location')!, current).toString());
      if (!next) throw new LiveReviewError('The website redirects to an address we can’t check.', 400);
      current = next; continue;
    }
    const body = r.body ? await readLimited(r) : '';
    return { status: r.status, finalUrl: current.toString(), html: body };
  }
  throw new LiveReviewError('The website redirects too many times.', 400);
}
async function readLimited(r: Response) {
  const reader = r.body!.getReader(), chunks: Uint8Array[] = []; let size = 0;
  while (size < MAX_BYTES) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); size += value.length; }
  reader.cancel().catch(() => undefined);
  return new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))).subarray(0, MAX_BYTES));
}

type Sql = ReturnType<typeof liveDb>;
async function ownedLocation(actor: ReviewActor, businessId: string, sql: Sql) {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [location] = await sql`SELECT b.id,b.business_name,b.address,coalesce(nullif(b.website_url,''),(SELECT gp.observed->>'website' FROM google_profile_drafts gp WHERE gp.business_id=b.id ORDER BY gp.synced_at DESC NULLS LAST LIMIT 1),'') AS website_url,
      coalesce(nullif(b.phone,''),(SELECT p.observed->>'phone' FROM google_profile_drafts p WHERE p.business_id=b.id ORDER BY p.synced_at DESC NULLS LAST LIMIT 1),'') AS phone
    FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${businessId} AND c.account_status='active' AND b.status IS DISTINCT FROM 'marketing_removed' AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  return location;
}

/** Latest saved check; a new one runs when asked (at most every 10 minutes) or when the saved one is older than 7 days. */
export async function websiteCheck(actor: ReviewActor, businessId: string, refresh = false, sql: Sql = liveDb(), fetcher: typeof fetch = fetch): Promise<WebsiteReport | null> {
  const location = await ownedLocation(actor, businessId, sql);
  const [saved] = await sql`SELECT report,checked_at FROM website_checks WHERE business_id=${businessId}`;
  const age = saved ? Date.now() - new Date(saved.checked_at as string).getTime() : Infinity;
  if (saved && (age < 10 * 60_000 || (!refresh && age < 7 * 86_400_000))) return saved.report as WebsiteReport;
  const website = String(location.website_url || '').trim();
  if (!website) { if (refresh) throw new LiveReviewError('Add your website to your Google profile first.', 400); return null; }
  if (!refresh && !saved) return null;
  const url = safeSiteUrl(website);
  if (!url) throw new LiveReviewError('This website address can’t be checked.', 400);
  let report: WebsiteReport;
  try {
    const page = await readPage(url, fetcher);
    const robots = await readPage(new URL('/robots.txt', page.finalUrl), fetcher).then((r) => (r.status === 200 ? r.html.slice(0, 200_000) : '')).catch(() => '');
    report = { ...analyzeWebsite({ url: url.toString(), finalUrl: page.finalUrl, status: page.status, html: page.html, robots }, location as unknown as Location), checkedAt: new Date().toISOString(), error: null };
  } catch (e) {
    if (e instanceof LiveReviewError) throw e;
    report = { url: url.toString(), finalUrl: url.toString(), checkedAt: new Date().toISOString(), score: 0, findings: [], error: 'We couldn’t open the website. Check that it’s online.' };
  }
  await sql`INSERT INTO website_checks (business_id,report,checked_at) VALUES (${businessId},${JSON.stringify(report)}::jsonb,now())
    ON CONFLICT (business_id) DO UPDATE SET report=EXCLUDED.report,checked_at=now()`;
  return report;
}
