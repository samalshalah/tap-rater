import { LiveReviewError } from '../google-business/live-review-core';
import { readPage, safeSiteUrl } from '../website-check';

/**
 * Reads a location's own website for the AI post brief: the sitemap and up to ~30 public pages on the same site,
 * respecting robots.txt. Pulls out page titles, headings, a short text sample, product/service/FAQ markup and
 * image candidates. Only public pages are read; nothing is changed or submitted.
 */

export type BriefFact = { name: string; description: string; url: string; price: string };
export type Structured = { products: BriefFact[]; services: BriefFact[]; faqs: { question: string; answer: string }[]; areas: string[] };
export type PageExtract = { url: string; title: string; description: string; headings: string[]; text: string; structured: Structured };
export type SiteImage = { url: string; alt: string; page: string };
export type SiteScan = { finalUrl: string; pages: PageExtract[]; images: SiteImage[]; skipped: number };

const skipPath = /\/(cart|basket|checkout|account|my-account|login|log-in|signin|sign-in|register|wp-admin|wp-login\.php|admin|search|tag|tags|author|feed|privacy|privacy-policy|terms|terms-of-service|cookie|cookies|legal|thank-you)(\/|$)|\.(pdf|jpe?g|png|gif|webp|avif|svg|zip|mp4|mov|mp3|xml|css|js|ico|txt|json)$/i;
const usefulPath = /service|product|shop|store|menu|treatment|procedure|about|faq|pricing|price|location|area|collection|catalog|offer|special|team|our-/i;
const productPath = /\/(product|products|shop|store|collections?|item|p)\//i;
const blogPath = /\/(blog|news|posts?|articles?)\/|\/\d{4}\/\d{2}\//i;
const decode = (value: string) => value.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;|&#8217;|&rsquo;/g, "'").replace(/&quot;|&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\s+/g, ' ').trim();
const strip = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
  .replace(/<(nav|footer|header)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
const clip = (value: unknown, max: number) => typeof value === 'string' ? decode(value.replace(/<[^>]+>/g, ' ')).slice(0, max) : '';
const site = (host: string) => host.toLowerCase().replace(/^www\./, '');
export const sameSite = (a: URL, b: URL) => site(a.hostname) === site(b.hostname);

/** Disallowed path prefixes for all robots (User-agent: *). Wildcards are kept as simple prefix-or-pattern rules. */
export function robotsRules(txt: string) {
  const rules: string[] = []; let applies = false, inAgents = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const [key, ...rest] = line.split(':'), value = rest.join(':').trim(), field = key.trim().toLowerCase();
    if (field === 'user-agent') { applies = (inAgents ? applies : false) || value === '*' || /taprater/i.test(value); inAgents = true; continue; }
    inAgents = false;
    if (field === 'disallow' && applies && value) rules.push(value);
  }
  return rules;
}
export function robotsAllow(path: string, rules: string[]) {
  return !rules.some((rule) => {
    if (!rule.includes('*') && !rule.endsWith('$')) return path.startsWith(rule);
    const pattern = '^' + rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(pattern).test(path);
  });
}
export const robotsSitemaps = (txt: string) => [...txt.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
export const sitemapLocs = (xml: string) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) => decode(m[1]));
export const isSitemapIndex = (xml: string) => /<sitemapindex[\s>]/i.test(xml);

/** Product, service, FAQ and service-area facts from schema.org markup (JSON-LD). */
export function structuredFacts(html: string, pageUrl: string): Structured {
  const out: Structured = { products: [], services: [], faqs: [], areas: [] };
  const visit = (node: unknown, depth = 0): void => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (Array.isArray(node)) { node.slice(0, 100).forEach((n) => visit(n, depth + 1)); return; }
    const value = node as Record<string, unknown>, types = ([] as unknown[]).concat(value['@type'] ?? []).map(String);
    const url = typeof value.url === 'string' ? value.url : pageUrl;
    if (types.includes('Product')) {
      const offer = ([] as unknown[]).concat(value.offers ?? [])[0] as Record<string, unknown> | undefined;
      const price = offer?.price != null ? `${offer.priceCurrency === 'USD' || !offer.priceCurrency ? '$' : `${String(offer.priceCurrency)} `}${String(offer.price)}` : '';
      if (value.name) out.products.push({ name: clip(value.name, 120), description: clip(value.description, 300), url, price });
    }
    if (types.some((t) => t === 'Service' || t === 'MedicalProcedure' || t === 'MedicalTherapy')) {
      if (value.name) out.services.push({ name: clip(value.name, 120), description: clip(value.description, 300), url, price: '' });
    }
    if (types.includes('Question') && value.name) {
      const answer = value.acceptedAnswer as Record<string, unknown> | undefined;
      out.faqs.push({ question: clip(value.name, 200), answer: clip(answer?.text, 500) });
    }
    for (const area of ([] as unknown[]).concat(value.areaServed ?? [])) {
      const name = typeof area === 'string' ? area : (area as Record<string, unknown>)?.name;
      if (typeof name === 'string' && name.trim()) out.areas.push(clip(name, 80));
    }
    for (const key of ['@graph', 'mainEntity', 'hasOfferCatalog', 'itemListElement', 'makesOffer', 'itemOffered', 'item', 'department'])
      if (key in value) visit(value[key], depth + 1);
  };
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { visit(JSON.parse(m[1].trim())); } catch { /* Ignore broken markup. */ }
  }
  return out;
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}=["']([^"']*)["']`, 'i'))?.[1]?.trim() ?? '';
const notPhoto = /logo|icon|favicon|sprite|placeholder|spinner|loader|pixel|blank|avatar|badge|banner-text|payment|visa|mastercard|paypal|arrow|button|emoji|gravatar/i;

/** The same photo in another size: drops the query and a WordPress-style "-300x200" size suffix. */
export const photoKey = (url: string) => url.replace(/[?#].*$/, '').replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]+$)/i, '').replace(/@\dx(?=\.[a-z0-9]+$)/i, '').toLowerCase();

/** Photo candidates: page images and the share image. Logos, icons and tiny images are skipped. */
export function pageImages(html: string, pageUrl: string, limit = 20): SiteImage[] {
  const out: SiteImage[] = [], seen = new Set<string>(), base = new URL(pageUrl);
  const add = (src: string, alt: string) => {
    if (!src || src.startsWith('data:') || out.length >= limit) return;
    let url: URL; try { url = new URL(decode(src.split(/\s+/)[0]), base); } catch { return; }
    if (url.protocol !== 'https:' || /\.svg(\?|$)/i.test(url.pathname) || notPhoto.test(url.pathname) || notPhoto.test(alt)) return;
    const key = url.toString(); if (seen.has(key)) return; seen.add(key);
    out.push({ url: key, alt: clip(alt, 160), page: pageUrl });
  };
  const og = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0];
  if (og) add(attr(og, 'content'), '');
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0], width = Number(attr(tag, 'width')), height = Number(attr(tag, 'height'));
    if ((width && width < 250) || (height && height < 250)) continue;
    add(attr(tag, 'data-src') || attr(tag, 'data-lazy-src') || attr(tag, 'src') || attr(tag, 'srcset'), attr(tag, 'alt'));
  }
  return out;
}

export function extractPage(html: string, url: string): PageExtract {
  const headings = [...html.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => clip(m[2], 140)).filter(Boolean);
  const description = html.match(/<meta[^>]+name=["']description["'][^>]*>/i)?.[0];
  return {
    url,
    title: clip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 160),
    description: description ? clip(attr(description, 'content'), 300) : '',
    headings: [...new Set(headings)].slice(0, 30),
    text: strip(html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] || html.match(/<body\b[\s\S]*?<\/body>/i)?.[0] || html).slice(0, 2500),
    structured: structuredFacts(html, url),
  };
}

export const pageLinks = (html: string, base: string) => [...html.matchAll(/<a\b[^>]*\shref=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(decode(m[1]), base).toString(); } catch { return ''; } }).filter(Boolean);

/** Same-site, crawlable page addresses in the order to read them: home first, then the most useful pages. */
export function pickPages(home: URL, found: string[], rules: string[], max: number) {
  const seen = new Set<string>(), pages: { url: string; score: number; product: boolean }[] = [];
  for (const raw of found) {
    let url: URL; try { url = new URL(raw); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || !sameSite(url, home) || skipPath.test(url.pathname) || !robotsAllow(url.pathname, rules)) continue;
    url.hash = ''; url.search = ''; if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
    const key = url.toString(); if (seen.has(key) || key === home.toString().replace(/\/$/, '') || url.pathname === '/' ) continue; seen.add(key);
    const depth = url.pathname.split('/').filter(Boolean).length;
    pages.push({ url: key, score: depth + (usefulPath.test(url.pathname) ? -2 : 0) + (blogPath.test(url.pathname) ? 3 : 0), product: productPath.test(url.pathname) });
  }
  pages.sort((a, b) => a.score - b.score);
  const picked: string[] = []; let products = 0;
  for (const page of pages) {
    if (picked.length >= max) break;
    if (page.product) { if (products >= Math.ceil(max / 2)) continue; products++; }
    picked.push(page.url);
  }
  return picked;
}

const looksHtml = (body: string) => /<(html|head|body)\b/i.test(body.slice(0, 5000));

export async function scanSite(website: string, fetcher: typeof fetch = fetch, options: { maxPages?: number; deadline?: number } = {}): Promise<SiteScan> {
  const maxPages = options.maxPages ?? 30, deadline = options.deadline ?? Date.now() + 25_000;
  const start = safeSiteUrl(website);
  if (!start) throw new LiveReviewError('This website address can’t be read.', 400);
  const home = await readPage(start, fetcher).catch((e) => { throw e instanceof LiveReviewError ? e : new LiveReviewError('The website didn’t load. Check the address and try again.', 400); });
  if (home.status >= 400 || !looksHtml(home.html)) throw new LiveReviewError(`The website didn’t load (status ${home.status}). Check the address and try again.`, 400);
  const root = new URL(home.finalUrl);
  const robots = await readPage(new URL('/robots.txt', root), fetcher).then((r) => r.status === 200 ? r.html.slice(0, 200_000) : '').catch(() => '');
  const rules = robotsRules(robots);
  // Sitemap pages first (robots.txt, then the usual places); an index is followed one level, preferring page/service/product maps.
  const found: string[] = [];
  const maps = [...new Set([...robotsSitemaps(robots), new URL('/sitemap.xml', root).toString(), new URL('/sitemap_index.xml', root).toString()])].slice(0, 3);
  for (const map of maps) {
    if (Date.now() > deadline - 15_000 || found.length >= 400) break;
    const mapUrl = safeSiteUrl(map); if (!mapUrl || !sameSite(mapUrl, root)) continue;
    const xml = await readPage(mapUrl, fetcher).then((r) => r.status === 200 ? r.html : '').catch(() => '');
    if (!xml) continue;
    if (!isSitemapIndex(xml)) { found.push(...sitemapLocs(xml).slice(0, 400)); continue; }
    const children = sitemapLocs(xml).sort((a, b) => Number(!/page|service|product|collection/i.test(a)) - Number(!/page|service|product|collection/i.test(b))).slice(0, 3);
    for (const child of children) {
      const childUrl = safeSiteUrl(child); if (!childUrl || !sameSite(childUrl, root)) continue;
      const childXml = await readPage(childUrl, fetcher).then((r) => r.status === 200 ? r.html : '').catch(() => '');
      found.push(...sitemapLocs(childXml).slice(0, 300));
    }
    if (found.length) break;
  }
  found.push(...pageLinks(home.html, root.toString()));
  const queue = pickPages(root, found, rules, maxPages - 1);
  const pages: PageExtract[] = [extractPage(home.html, root.toString())], images: SiteImage[] = pageImages(home.html, root.toString());
  let skipped = 0;
  const worker = async () => {
    while (queue.length && Date.now() < deadline) {
      const next = queue.shift()!;
      try {
        const page = await readPage(new URL(next), fetcher);
        if (page.status >= 400 || !looksHtml(page.html) || !sameSite(new URL(page.finalUrl), root)) { skipped++; continue; }
        pages.push(extractPage(page.html, page.finalUrl));
        if (images.length < 120) images.push(...pageImages(page.html, page.finalUrl, 12));
      } catch { skipped++; }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  // One entry per photo: resized copies (photo-300x200.jpg, ?w=600) count as the same photo; the first one found wins.
  const unique = new Map<string, SiteImage>();
  for (const image of images) { const key = photoKey(image.url); if (!unique.has(key)) unique.set(key, image); }
  return { finalUrl: root.toString(), pages, images: [...unique.values()].slice(0, 80), skipped: skipped + queue.length };
}
