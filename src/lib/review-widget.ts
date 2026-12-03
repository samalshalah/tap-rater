import { z } from 'zod';
import { liveDb } from './google-business/live-review-core';
import { getPublicSiteUrl } from './public-site-url';
import { wireReviewCarousel } from './review-widget-carousel';
import { cleanWidgetColors, widgetColorPattern, type WidgetColors } from './review-widget-colors';
import { allReviewsUrl, ensureReviewUrl, savedReviewUrl, toolLocation, type MakeClient } from './review-tools-core';
import type { ReviewActor } from './review-workspaces';

/**
 * Website reviews widget: a snippet the business pastes into its own website that shows its recent Google reviews,
 * its overall Google rating, and a "Write a review" button. Reviews come from the ones Tap Rater already syncs.
 * The overall rating and the link to every review on Google are always shown, so a widget set to 4★ and up
 * never presents a filtered selection as all of the business's reviews.
 */

type Sql = ReturnType<typeof liveDb>;
const STARS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'];

export type WidgetReview = { author: string; stars: number; text: string; date: string };
export type WidgetData = { business: string; average: number | null; total: number; reviewUrl: string | null; allUrl: string | null; reviews: WidgetReview[] };
export type WidgetSettings = { minStars: number; count: number; theme: 'match' | 'light' | 'dark' | 'custom'; layout: 'full' | 'reviews'; display: 'grid' | 'carousel'; perRow: number; colors: WidgetColors };

/** Google sends translated reviews as "(Translated by Google) …\n\n(Original)\n…". Keep the reviewer's own words. */
export function cleanReviewText(comment: string) {
  const original = comment.match(/\(Original\)\s*([\s\S]+)$/);
  let text = original ? original[1] : comment.split(/\n*\(Translated by Google\)/)[0] || comment.replace(/^\(Translated by Google\)\s*/, '');
  text = text.replace(/^\(Translated by Google\)\s*/, '');
  return text.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

type ReviewData = { reviewer?: { displayName?: string; isAnonymous?: boolean }; starRating?: string; comment?: string; createTime?: string };

/** Newest reviews with written text at or above the chosen rating. */
export function pickWidgetReviews(rows: ReviewData[], settings: Pick<WidgetSettings, 'minStars' | 'count'>): WidgetReview[] {
  const picked: WidgetReview[] = [];
  const sorted = [...rows].sort((a, b) => String(b.createTime || '').localeCompare(String(a.createTime || '')));
  for (const r of sorted) {
    const stars = STARS.indexOf(String(r.starRating)) + 1, text = cleanReviewText(String(r.comment || ''));
    if (stars < settings.minStars || text.length < 3) continue;
    const name = r.reviewer?.isAnonymous ? '' : String(r.reviewer?.displayName || '').trim();
    picked.push({ author: name.slice(0, 60) || 'A Google user', stars, text: text.slice(0, 1200), date: String(r.createTime || '') });
    if (picked.length >= settings.count) break;
  }
  return picked;
}

const e = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const month = (iso: string) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const starRow = (n: number) => '★★★★★'.slice(0, n) + '<span class="off">' + '★★★★★'.slice(0, 5 - n) + '</span>';

export type WidgetLook = { theme: WidgetSettings['theme']; layout: WidgetSettings['layout']; display?: WidgetSettings['display']; perRow?: number; colors?: WidgetColors };

/** Dark or light text for anything that sits straight on a custom background (rating count, arrows' dots, footer). */
const textOn = (background: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return 'inherit';
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(background.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#1f2933' : '#ffffff';
};

const GAP = 14, MIN_CARD = 220;
/** Cards side by side: the chosen number at most, fewer where the space is too narrow for cards of at least 220px. */
function perRowCss(perRow: number) {
  const most = Math.min(4, Math.max(1, Math.round(perRow) || 3));
  let css = `.list{--n:${most}}`;
  for (let k = most; k >= 2; k--) css += `@container (width < ${k * MIN_CARD + (k - 1) * GAP}px){.list{--n:${k - 1}}}`;
  return css;
}

/**
 * The widget's HTML, placed in a shadow root on the business's site so its styles never clash with theirs.
 * It uses the site's own font. "match" has no background and takes the site's text colour, so it fits light and dark sites.
 * The "reviews" layout shows only the cards; "full" adds the overall rating and a "Write a review" button.
 * "custom" uses the business's own background (or none), card, name, date and review text colours.
 * Both keep a small "Reviews from Google" link to the full Google listing.
 * Cards sit in a grid or a carousel with up to `perRow` side by side. The carousel scrolls and swipes on its own;
 * its arrows and dots appear once wireReviewCarousel has run.
 */
export function renderReviewWidget(data: WidgetData, look: WidgetLook = { theme: 'match', layout: 'full' }, site = getPublicSiteUrl()) {
  const t = look.theme, carousel = look.display === 'carousel';
  const k = t === 'custom' ? cleanWidgetColors(look.colors) : null;
  const ink = k ? textOn(k.background) : t === 'dark' ? '#f1f4f8' : t === 'light' ? '#1f2933' : 'inherit';
  const line = k ? `color-mix(in srgb, ${k.text} 18%, transparent)` : t === 'dark' ? '#2c3643' : t === 'light' ? '#e3e7ec' : 'color-mix(in srgb, currentColor 18%, transparent)';
  const card = k ? k.card : t === 'dark' ? '#1f2732' : t === 'light' ? '#fff' : 'transparent';
  const off = k ? `color-mix(in srgb, ${k.text} 22%, transparent)` : t === 'dark' ? '#3a4553' : t === 'light' ? '#d6dbe1' : 'color-mix(in srgb, currentColor 22%, transparent)';
  const bg = k ? k.background : t === 'dark' ? '#151b23' : 'transparent';
  const css = `:host{display:block}*{box-sizing:border-box}
.w{container-type:inline-size;font-family:inherit;font-size:14px;line-height:1.5;text-align:left;color:${ink};background:${bg};padding:${bg === 'transparent' ? '0' : '20px'};border-radius:14px}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.sum{display:flex;align-items:center;gap:10px;font-size:15px}.avg{font-size:30px;font-weight:700;line-height:1}
.st{color:#f5b301;letter-spacing:1px}.st .off{color:${off}}
.sum a{color:inherit;opacity:.75}
.btn{display:inline-block;background:#1a73e8;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 16px;border-radius:8px}
.grid{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:${GAP}px}
.track{display:flex;gap:${GAP}px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;outline-offset:4px}.track::-webkit-scrollbar{display:none}
.track>.card{flex:0 0 calc((100% - (var(--n) - 1) * ${GAP}px) / var(--n));scroll-snap-align:start}
.nav{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:14px}.nav[hidden]{display:none}
.nav>button{width:34px;height:34px;border-radius:50%;border:1px solid ${line};background:${card === 'transparent' ? 'transparent' : card};color:inherit;font:inherit;font-size:18px;line-height:1;cursor:pointer;display:grid;place-items:center}
.nav>button:disabled{opacity:.35;cursor:default}
.dots{display:flex;gap:6px}.dots>button{width:8px;height:8px;padding:0;border:0;border-radius:50%;color:inherit;background:currentColor;opacity:.25;cursor:pointer}.dots>button[aria-current=true]{opacity:.8}
${perRowCss(look.perRow ?? 3)}
.card{background:${card};border:1px solid ${line};border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:8px}
.who{display:flex;align-items:center;gap:10px}.av{width:34px;height:34px;border-radius:50%;background:#1a73e8;color:#fff;display:grid;place-items:center;font-weight:700;font-size:15px;flex:none}
.nm{font-weight:600;font-size:14px}.dt{font-size:12px;opacity:.65}
.tx{font-size:14px;line-height:1.5;margin:0;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden}
.ft{margin-top:12px;font-size:11px;opacity:.6;text-align:right}.ft a{color:inherit}${k ? `
.card,.nav>button{color:${k.text}}.nm,.avg{color:${k.name}}.dt{color:${k.date};opacity:1}.tx{color:${k.text}}` : ''}`;
  const count = `${data.total.toLocaleString('en-US')} Google reviews`;
  const header = look.layout === 'reviews' ? '' : '<div class="top"><div class="sum">' +
    (data.average != null ? `<span class="avg">${data.average.toFixed(1)}</span><span><span class="st" aria-label="${data.average.toFixed(1)} out of 5 stars">${starRow(Math.round(data.average))}</span><br>` : '<span>') +
    (data.allUrl ? `<a href="${e(data.allUrl)}" target="_blank" rel="noopener">${count}</a>` : count) + '</span></div>' +
    (data.reviewUrl ? `<a class="btn" href="${e(data.reviewUrl)}" target="_blank" rel="noopener">Write a review</a>` : '') + '</div>';
  const cards = data.reviews.map((r) => `<article class="card"><div class="who"><span class="av" aria-hidden="true">${e(r.author.charAt(0).toUpperCase() || 'G')}</span><div><div class="nm">${e(r.author)}</div><div class="dt">${e(month(r.date))}</div></div></div>` +
    `<div class="st" aria-label="${r.stars} out of 5 stars">${starRow(r.stars)}</div><p class="tx">${e(r.text)}</p></article>`).join('');
  const source = data.allUrl ? `<a href="${e(data.allUrl)}" target="_blank" rel="noopener">Reviews from Google</a>` : 'Reviews from Google';
  const list = carousel
    ? `<div class="list track" tabindex="0" role="group" aria-label="Reviews, scroll sideways for more">${cards}</div>` +
      '<div class="nav" hidden><button type="button" class="prev" aria-label="Previous reviews">&#8249;</button><div class="dots"></div><button type="button" class="next" aria-label="Next reviews">&#8250;</button></div>'
    : `<div class="list grid">${cards}</div>`;
  return `<style>${css}</style><section class="w" aria-label="${e(data.business)} Google reviews"${carousel ? ' data-tr-carousel' : ''}>${header}${list}` +
    `<div class="ft">${source} · <a href="${e(site)}" target="_blank" rel="noopener">Tap Rater</a></div></section>`;
}

/** The loader the business pastes once. It fills every element with data-taprater-reviews. */
export function widgetLoaderScript(site = getPublicSiteUrl()) {
  return `(function(){var __name=function(f){return f};var wire=(${String(wireReviewCarousel)});var base=${JSON.stringify(site)};function load(el){if(el.getAttribute("data-tr-loaded"))return;el.setAttribute("data-tr-loaded","1");` +
    `var key=el.getAttribute("data-taprater-reviews");if(!/^[a-f0-9]{32}$/.test(key||""))return;` +
    `fetch(base+"/api/widget/reviews/"+key).then(function(r){return r.ok?r.text():""}).then(function(html){if(!html)return;` +
    `var root=el.attachShadow?(el.shadowRoot||el.attachShadow({mode:"open"})):el;root.innerHTML=html;try{wire(root)}catch(e){}}).catch(function(){});}` +
    `function all(){var els=document.querySelectorAll("[data-taprater-reviews]");for(var i=0;i<els.length;i++)load(els[i]);}` +
    `all();if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",all);})();`;
}

export const embedCode = (key: string, site = getPublicSiteUrl()) => `<div data-taprater-reviews="${key}"></div>\n<script src="${site}/api/widget/embed" async></script>`;

async function widgetData(location: { id: string; business_name: string; google_place_id: string | null; google_review_url: string | null }, settings: WidgetSettings, sql: Sql): Promise<WidgetData> {
  const [rows, [summary]] = await Promise.all([
    sql`SELECT data FROM google_live_reviews WHERE business_id=${location.id} AND NOT suspected_spam AND coalesce(data->>'comment','')<>''
      AND array_position(ARRAY['ONE','TWO','THREE','FOUR','FIVE'],data->>'starRating')>=${settings.minStars}
      ORDER BY data->>'createTime' DESC LIMIT ${settings.count * 3}`,
    sql`SELECT round(avg(array_position(ARRAY['ONE','TWO','THREE','FOUR','FIVE'],r.data->>'starRating')),1) AS average, count(*)::int AS saved,
        (SELECT review_total FROM google_review_links l WHERE l.business_id=${location.id}) AS total
      FROM google_live_reviews r WHERE r.business_id=${location.id}`,
  ]);
  return {
    business: location.business_name,
    average: summary?.average == null ? null : Number(summary.average),
    total: Math.max(Number(summary?.total) || 0, Number(summary?.saved) || 0),
    reviewUrl: savedReviewUrl(location), allUrl: allReviewsUrl(location.google_place_id),
    reviews: pickWidgetReviews(rows.map((r) => r.data as ReviewData), settings),
  };
}

const settingsFrom = (row: Record<string, unknown> | undefined): WidgetSettings => ({
  minStars: Number(row?.widget_min_stars) || 4, count: Number(row?.widget_count) || 6, theme: row?.widget_theme === 'dark' || row?.widget_theme === 'light' || row?.widget_theme === 'custom' ? row.widget_theme : 'match',
  layout: row?.widget_layout === 'reviews' ? 'reviews' : 'full', display: row?.widget_display === 'carousel' ? 'carousel' : 'grid',
  perRow: Math.min(4, Math.max(1, Number(row?.widget_per_row) || 3)), colors: cleanWidgetColors(row?.widget_colors),
});

export type WidgetSnapshot = WidgetSettings & { enabled: boolean; key: string; embed: string; previewHtml: string; shown: number; connected: boolean };

export async function widgetSnapshot(actor: ReviewActor, businessId: string, sql: Sql = liveDb(), makeClient?: MakeClient): Promise<WidgetSnapshot> {
  const location = await toolLocation(actor, businessId, sql);
  await ensureReviewUrl(location, sql, makeClient);
  await sql`INSERT INTO review_tools (business_id) VALUES (${businessId}) ON CONFLICT (business_id) DO NOTHING`;
  const [row] = await sql`SELECT widget_key, widget_enabled, widget_min_stars, widget_count, widget_theme, widget_layout, widget_display, widget_per_row, widget_colors FROM review_tools WHERE business_id=${businessId}`;
  const settings = settingsFrom(row), data = await widgetData(location, settings, sql);
  return { ...settings, enabled: row?.widget_enabled === true, key: String(row?.widget_key), embed: embedCode(String(row?.widget_key)),
    previewHtml: renderReviewWidget(data, settings), shown: data.reviews.length, connected: Boolean(location.owner) };
}

export const widgetSettingsSchema = z.object({ enabled: z.boolean(), minStars: z.number().int().min(1).max(5), count: z.number().int().min(3).max(12), theme: z.enum(['match', 'light', 'dark', 'custom']), layout: z.enum(['full', 'reviews']),
  display: z.enum(['grid', 'carousel']), perRow: z.number().int().min(1).max(4),
  colors: z.object({ background: z.string().regex(widgetColorPattern).or(z.literal('transparent')), card: z.string().regex(widgetColorPattern), name: z.string().regex(widgetColorPattern),
    date: z.string().regex(widgetColorPattern), text: z.string().regex(widgetColorPattern) }) });
export const widgetLookSchema = widgetSettingsSchema.omit({ enabled: true });

/** The widget with settings the owner is trying out, before saving. Nothing is stored. */
export async function widgetPreview(actor: ReviewActor, businessId: string, look: z.infer<typeof widgetLookSchema>, sql: Sql = liveDb()) {
  const location = await toolLocation(actor, businessId, sql);
  const data = await widgetData(location, look, sql);
  return { html: renderReviewWidget(data, look), shown: data.reviews.length };
}

export async function saveWidgetSettings(actor: ReviewActor, businessId: string, input: z.infer<typeof widgetSettingsSchema>, sql: Sql = liveDb()) {
  await toolLocation(actor, businessId, sql);
  await sql`INSERT INTO review_tools (business_id, widget_enabled, widget_min_stars, widget_count, widget_theme, widget_layout, widget_display, widget_per_row, widget_colors)
    VALUES (${businessId}, ${input.enabled}, ${input.minStars}, ${input.count}, ${input.theme}, ${input.layout}, ${input.display}, ${input.perRow}, ${JSON.stringify(cleanWidgetColors(input.colors))}::jsonb)
    ON CONFLICT (business_id) DO UPDATE SET widget_enabled=excluded.widget_enabled, widget_min_stars=excluded.widget_min_stars,
      widget_count=excluded.widget_count, widget_theme=excluded.widget_theme, widget_layout=excluded.widget_layout,
      widget_display=excluded.widget_display, widget_per_row=excluded.widget_per_row, widget_colors=excluded.widget_colors, updated_at=now()`;
}

/** What a business's website shows. Null when the key is unknown, the widget is off, or the service has ended. */
export async function publicWidgetHtml(key: string, sql: Sql = liveDb()) {
  if (!/^[a-f0-9]{32}$/.test(key)) return null;
  const [row] = await sql`SELECT t.widget_min_stars, t.widget_count, t.widget_theme, t.widget_layout, t.widget_display, t.widget_per_row, t.widget_colors, b.id, b.business_name, b.google_place_id, b.google_review_url
    FROM review_tools t JOIN businesses b ON b.id=t.business_id JOIN customers c ON c.id=b.customer_id
    WHERE t.widget_key=${key} AND t.widget_enabled AND c.account_status='active' AND marketing_location_allowed(b.id)`;
  if (!row) return null;
  const settings = settingsFrom(row);
  const data = await widgetData({ id: String(row.id), business_name: String(row.business_name), google_place_id: (row.google_place_id as string | null) ?? null,
    google_review_url: (row.google_review_url as string | null) ?? null }, settings, sql);
  return data.reviews.length ? renderReviewWidget(data, settings) : null;
}
