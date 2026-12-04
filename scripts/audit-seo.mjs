// Read-only SEO integrity audit for a deployed storefront.
// Usage: node scripts/audit-seo.mjs [baseUrl] [--json report.json]
// Exit 0: all checks pass. Exit 1: the site published inconsistent or broken SEO data.
// Exit 2: the site or a dependency was unreachable, so nothing could be concluded.
// It only sends GET requests. It never creates customers, orders, reviews or other records.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const BOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const IMAGE_BOT = "Googlebot-Image/1.0";
const PLATFORM_SUFFIX = /-(?:review|follow|connect)-stand$/;

export class Unavailable extends Error {}

const decode = (s = "") => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&apos;|&#39;/g, "'");
const pathOf = (url) => { try { return new URL(url).pathname; } catch { return url || ""; } };
const slugOf = (url) => pathOf(url).match(/^\/product\/([^/?#]+)/)?.[1];

async function get(url, { ua = BOT, method = "GET", redirect = "manual", tries = 2 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { method, redirect, headers: { "user-agent": ua }, signal: AbortSignal.timeout(20000) });
      if (response.status >= 500 && attempt < tries) continue;
      return response;
    } catch (error) {
      if (attempt >= tries) throw new Unavailable(`${url}: ${error.cause?.code || error.message}`);
    }
  }
}

/** Parse the Google Merchant RSS feed into plain items. */
export function parseFeed(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, body]) => {
    const all = (name) => [...body.matchAll(new RegExp(`<g:${name}>([\\s\\S]*?)</g:${name}>`, "g"))].map((m) => decode(m[1]).trim());
    const one = (name) => all(name)[0];
    return { id: one("id"), title: one("title"), link: one("link"), image: one("image_link"), additionalImages: all("additional_image_link"),
      price: one("price"), salePrice: one("sale_price"), availability: one("availability"), mpn: one("mpn"), description: one("description") };
  });
}

/** Product URLs and their image from the sitemap. */
export function parseSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, body]) => ({
    loc: decode(body.match(/<loc>([^<]*)<\/loc>/)?.[1] || ""),
    images: [...body.matchAll(/<image:loc>([^<]*)<\/image:loc>/g)].map((m) => decode(m[1]))
  }));
}

/** The SEO signals Google reads from a product page's server HTML. */
export function parseProductPage(html) {
  const meta = (attr, key) => decode(html.match(new RegExp(`<meta[^>]*${attr}="${key}"[^>]*content="([^"]*)"`))?.[1]
    ?? html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attr}="${key}"`))?.[1] ?? "");
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(([, json]) => {
    try { return JSON.parse(json); } catch { return { invalid: true }; }
  });
  const nodes = blocks.flatMap((block) => Array.isArray(block) ? block : block["@graph"] ?? [block]);
  const products = nodes.filter((node) => node["@type"] === "Product" || node["@type"] === "ProductGroup");
  const product = products[0];
  const offerNode = product?.offers ?? product?.hasVariant?.[0]?.offers;
  const offer = Array.isArray(offerNode) ? offerNode[0] : offerNode;
  const images = [product?.image].flat().filter(Boolean).map((image) => typeof image === "string" ? image : image.url);
  // Every <img> in document order: Google picks a search thumbnail from these, often the first stand it sees.
  const pageImages = [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)].map((m) => decode(m[1]));
  const h1 = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")).trim());
  return {
    title: decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ""),
    description: meta("name", "description"),
    robots: meta("name", "robots"),
    canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "",
    ogImage: meta("property", "og:image"),
    ogImageAlt: meta("property", "og:image:alt"),
    twitterImage: meta("name", "twitter:image"),
    h1,
    invalidJsonLd: blocks.some((block) => block.invalid),
    productNodes: products.length,
    name: product?.name,
    sku: product?.sku ?? product?.hasVariant?.[0]?.sku,
    images,
    pageImages,
    types: nodes.flatMap((node) => [node["@type"], node.mainEntity?.["@type"]]).flat().filter(Boolean),
    price: offer?.price,
    availability: offer?.availability,
    rating: product?.aggregateRating,
    primaryImageOfPage: nodes.find((node) => node["@type"] === "WebPage")?.primaryImageOfPage
  };
}

/** Platform words in a product slug, e.g. "yelp" for yelp-review-stand. */
export function platformOf(slug) {
  return PLATFORM_SUFFIX.test(slug) ? slug.replace(PLATFORM_SUFFIX, "") : undefined;
}

/** Another platform named in an image path, if any. Shared lifestyle images name no platform. */
export function foreignPlatform(imageUrl, slug, platforms) {
  const own = platformOf(slug);
  const words = pathOf(imageUrl).toLowerCase().split(/[^a-z0-9]+/);
  const path = pathOf(imageUrl).toLowerCase();
  return platforms.find((platform) => platform !== own
    && (platform.includes("-") ? path.includes(platform) : words.includes(platform))
    && !(own && own.includes(platform)));
}

const amount = (value) => value === undefined ? undefined : Number(String(value).replace(/[^0-9.]/g, ""));

/** Compare one product's channels. Returns problems as plain sentences. */
export function compareProduct({ slug, base, page, feedItem, sitemapImages, platforms }) {
  const problems = [];
  const canonical = `${base}/product/${slug}`;
  if (page.canonical !== canonical) problems.push(`canonical is ${page.canonical || "missing"}, expected ${canonical}`);
  if (/noindex/i.test(page.robots)) problems.push("page is noindex");
  if (!page.title) problems.push("missing <title>");
  if (!page.description) problems.push("missing meta description");
  if (page.h1.length !== 1) problems.push(`expected one H1, found ${page.h1.length}`);
  if (page.invalidJsonLd) problems.push("invalid JSON-LD");
  if (page.productNodes !== 1) problems.push(`expected one Product node, found ${page.productNodes}`);
  if (!page.images.length) problems.push("Product JSON-LD has no image");
  const primary = page.images[0];
  const signals = { "og:image": page.ogImage, "twitter:image": page.twitterImage, "WebPage primaryImageOfPage": page.primaryImageOfPage,
    "feed image_link": feedItem?.image, "sitemap image": sitemapImages[0] };
  for (const [label, value] of Object.entries(signals)) {
    if (!value) problems.push(`${label} missing`);
    else if (primary && value !== primary) problems.push(`${label} ${pathOf(value)} differs from JSON-LD image ${pathOf(primary)}`);
  }
  for (const [label, value] of Object.entries({ "JSON-LD image": primary, ...signals, ...Object.fromEntries((feedItem?.additionalImages ?? []).map((src, i) => [`feed additional image ${i + 1}`, src])) })) {
    const other = value && foreignPlatform(value, slug, platforms);
    if (other) problems.push(`${label} ${pathOf(value)} shows the ${other} stand`);
  }
  if (primary && page.pageImages) {
    const unsized = (url) => pathOf(url).replace(/-w\d+(\.\w+)$/, "$1");
    const ownAt = page.pageImages.findIndex((src) => unsized(src) === unsized(primary));
    const foreign = page.pageImages.slice(0, ownAt === -1 ? undefined : ownAt).find((src) => foreignPlatform(src, slug, platforms));
    if (ownAt === -1) problems.push(`page HTML never shows its main photo ${pathOf(primary)}`);
    if (foreign) problems.push(`page HTML shows ${pathOf(foreign)} (the ${foreignPlatform(foreign, slug, platforms)} stand) before its own photo; Google may use it as the search thumbnail`);
  }
  if (feedItem) {
    if (slugOf(feedItem.link) !== slug) problems.push(`feed link ${feedItem.link} is for another product`);
    if (page.sku && feedItem.mpn !== page.sku) problems.push(`feed mpn ${feedItem.mpn} differs from JSON-LD sku ${page.sku}`);
    const feedPrice = amount(feedItem.salePrice ?? feedItem.price);
    if (page.price !== undefined && Math.abs(feedPrice - amount(page.price)) > 0.005) problems.push(`feed price ${feedPrice} differs from page price ${page.price}`);
    const inStock = /InStock$/.test(page.availability || "");
    if (page.availability && inStock !== (feedItem.availability === "in_stock")) problems.push(`feed availability ${feedItem.availability} differs from page ${page.availability}`);
  }
  return problems;
}

/** Listing pages that must carry breadcrumbs and an ItemList of what they list. */
const LISTING_PAGE = /^\/(shop|category\/[^/]+|business)$/;
const BREADCRUMB_PAGE = /^\/(shop|product\/[^/]+|category\/[^/]+|business(\/[^/]+)?|google-review-stand-for\/[^/]+)$/;

/** Page-level checks for any indexable page in the sitemap. Returns problems as plain sentences. */
export function checkPage({ url, page }) {
  const problems = [];
  const path = new URL(url).pathname;
  const same = (a, b) => a.replace(/\/$/, "") === b.replace(/\/$/, "");
  if (!same(page.canonical || "", url)) problems.push(`canonical is ${page.canonical || "missing"}`);
  if (/noindex/i.test(page.robots)) problems.push("page is noindex but listed in the sitemap");
  if (!page.title) problems.push("missing <title>");
  else if (page.title.length > 70) problems.push(`title is ${page.title.length} characters (over 70, Google cuts it off)`);
  if (!page.description) problems.push("missing meta description");
  else if (page.description.length > 160) problems.push(`meta description is ${page.description.length} characters (over 160)`);
  else if (page.description.length < 50) problems.push(`meta description is only ${page.description.length} characters`);
  if (page.h1.length !== 1) problems.push(`expected one H1, found ${page.h1.length}`);
  if (page.invalidJsonLd) problems.push("invalid JSON-LD");
  if (BREADCRUMB_PAGE.test(path) && !page.types.includes("BreadcrumbList")) problems.push("no BreadcrumbList structured data");
  if (LISTING_PAGE.test(path) && !page.types.includes("ItemList")) problems.push("listing page has no ItemList structured data");
  return problems;
}

/** Titles or descriptions shared by more than one page. */
export function duplicateMetadata(pages) {
  const problems = [];
  for (const key of ["title", "description"]) {
    const byValue = new Map();
    for (const { url, page } of pages) if (page[key]) byValue.set(page[key], [...(byValue.get(page[key]) ?? []), new URL(url).pathname]);
    for (const [value, paths] of byValue) if (paths.length > 1) problems.push(`${paths.join(", ")} share the same ${key}: "${value.slice(0, 70)}"`);
  }
  return problems;
}

async function checkImage(url, cache) {
  if (!cache.has(url)) cache.set(url, (async () => {
    const response = await get(url, { ua: IMAGE_BOT, redirect: "manual" });
    const type = response.headers.get("content-type") || "";
    const bytes = (await response.arrayBuffer()).byteLength;
    if (response.status !== 200) return `image ${pathOf(url)} returned ${response.status}`;
    if (!type.startsWith("image/")) return `image ${pathOf(url)} is ${type}, not an image`;
    if (bytes < 1000) return `image ${pathOf(url)} is only ${bytes} bytes`;
    return null;
  })());
  return cache.get(url);
}

async function pool(items, size, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) { const i = next++; results[i] = await task(items[i], i); } }));
  return results;
}

export async function auditSeo(base) {
  base = base.replace(/\/+$/, "");
  // Pages name the public origin (https://taprater.com) even when the audit runs against a local build.
  let site = base;
  const local = (url) => site === base ? url : url.replace(site, base);
  const [feedResponse, sitemapResponse] = await Promise.all([get(`${base}/merchant-feed.xml`), get(`${base}/sitemap.xml`)]);
  if (feedResponse.status >= 500 || sitemapResponse.status >= 500) throw new Unavailable(`feed ${feedResponse.status}, sitemap ${sitemapResponse.status}`);
  const siteProblems = [];
  if (feedResponse.status !== 200) siteProblems.push(`merchant feed returned ${feedResponse.status}`);
  if (sitemapResponse.status !== 200) siteProblems.push(`sitemap returned ${sitemapResponse.status}`);
  const feed = parseFeed(await feedResponse.text());
  const sitemap = parseSitemap(await sitemapResponse.text());
  site = new URL(sitemap[0]?.loc || base).origin;
  const productUrls = sitemap.filter(({ loc }) => slugOf(loc));
  if (!feed.length) siteProblems.push("merchant feed has no products");
  if (!productUrls.length) siteProblems.push("sitemap lists no products");
  const ids = new Map();
  for (const item of feed) ids.set(item.id, (ids.get(item.id) ?? 0) + 1);
  for (const [id, count] of ids) if (count > 1) siteProblems.push(`merchant ID ${id} is used ${count} times`);
  const mpns = feed.map((item) => item.mpn);
  for (const mpn of new Set(mpns)) if (mpns.filter((value) => value === mpn).length > 1) siteProblems.push(`MPN ${mpn} is used more than once in the feed`);
  const slugs = [...new Set([...productUrls.map(({ loc }) => slugOf(loc)), ...feed.map((item) => slugOf(item.link))].filter(Boolean))];
  const platforms = [...new Set(slugs.map(platformOf).filter(Boolean))];
  for (const item of feed) if (!productUrls.some(({ loc }) => slugOf(loc) === slugOf(item.link))) siteProblems.push(`feed product ${slugOf(item.link)} is not in the sitemap`);

  const images = new Map();
  const products = await pool(slugs, 6, async (slug) => {
    const url = `${site}/product/${slug}`;
    const response = await get(local(url));
    if (response.status >= 500) throw new Unavailable(`${url} returned ${response.status}`);
    const feedItem = feed.find((item) => slugOf(item.link) === slug);
    if (response.status !== 200) return { slug, url, status: response.status, problems: [`product page returned ${response.status}${response.headers.get("location") ? ` to ${response.headers.get("location")}` : ""}`], feedItem };
    const page = parseProductPage(await response.text());
    const sitemapImages = productUrls.find(({ loc }) => slugOf(loc) === slug)?.images ?? [];
    const problems = compareProduct({ slug, base: site, page, feedItem, sitemapImages, platforms });
    if (!feedItem) problems.push("not in the merchant feed");
    if (feedItem) {
      const variant = await get(local(feedItem.link));
      if (variant.status !== 200) problems.push(`feed link returned ${variant.status}`);
      else if (parseProductPage(await variant.text()).canonical !== `${site}/product/${slug}`) problems.push("feed link page has a different canonical");
    }
    for (const src of new Set([page.images[0], feedItem?.image, ...(feedItem?.additionalImages ?? [])].filter(Boolean))) {
      const problem = await checkImage(local(src), images);
      if (problem) problems.push(problem);
    }
    // compareProduct already covers canonical, robots, title, description, H1 and JSON-LD validity.
    const covered = /^(canonical|page is noindex|missing |expected one H1|invalid JSON-LD)/;
    problems.push(...checkPage({ url, page }).filter((problem) => !covered.test(problem)));
    return { slug, url, status: 200, page, feedItem, sitemapImage: sitemapImages[0], problems };
  });

  // Every other page in the sitemap: categories, shop, business pages, guides and the rest.
  const pages = await pool(sitemap.map(({ loc }) => loc).filter((loc) => !slugOf(loc)), 6, async (url) => {
    const response = await get(local(url));
    if (response.status >= 500) throw new Unavailable(`${url} returned ${response.status}`);
    if (response.status !== 200) return { url, status: response.status, problems: [`sitemap page returned ${response.status}`] };
    const page = parseProductPage(await response.text());
    return { url, status: 200, page, problems: checkPage({ url, page }) };
  });
  siteProblems.push(...duplicateMetadata([...products, ...pages].filter((entry) => entry.page)));
  return { base, checkedAt: new Date().toISOString(), feedItems: feed.length, siteProblems, products, pages };
}

async function main() {
  const args = process.argv.slice(2);
  const jsonAt = args.indexOf("--json");
  const jsonPath = jsonAt >= 0 ? args.splice(jsonAt, 2)[1] : undefined;
  const base = args[0] || process.env.SEO_AUDIT_BASE_URL || "https://taprater.com";
  try {
    const report = await auditSeo(base);
    if (jsonPath) writeFileSync(jsonPath, JSON.stringify(report, null, 2));
    const failing = report.products.filter((product) => product.problems.length);
    const failingPages = report.pages.filter((page) => page.problems.length);
    console.log(`SEO audit of ${report.base}: ${report.products.length} products, ${report.pages.length} other pages, ${report.feedItems} feed items`);
    for (const problem of report.siteProblems) console.log(`  FAIL site: ${problem}`);
    for (const product of failing) for (const problem of product.problems) console.log(`  FAIL ${product.slug}: ${problem}`);
    for (const page of failingPages) for (const problem of page.problems) console.log(`  FAIL ${new URL(page.url).pathname}: ${problem}`);
    if (report.siteProblems.length || failing.length || failingPages.length) process.exit(1);
    console.log("  All product images, IDs, prices, canonicals and metadata agree, and every sitemap page passes the page checks.");
  } catch (error) {
    if (error instanceof Unavailable) {
      console.error(`SEO audit could not reach the site, so nothing was concluded: ${error.message}`);
      process.exit(2);
    }
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
