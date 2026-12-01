import { heatmapFeatureEnabled } from './heatmap-feature';
import { weeklyScanPeriod } from './heatmap-schedule';
import { cityState, nameMatches } from './listing-scan';
import { liveDb, LiveReviewError } from './google-business/live-reviews';
import type { ReviewActor } from './review-workspaces';

/**
 * AI visibility. Once a week, ChatGPT and Gemini are asked the question a customer would ask
 * ("What are the best dog groomers in Winchester VA?") for each of the location's heat map keywords,
 * with web search on, through DataForSEO's LLM Responses API (same login as the heat map).
 * We record whether the business is recommended, its position, the businesses named instead and the
 * websites the AI cited. Nothing is sent to any AI about the customer beyond the public question.
 */

export const aiEngines = ['chatgpt', 'gemini', 'perplexity', 'claude'] as const;
export type AiEngine = (typeof aiEngines)[number];
export const aiEngineLabels: Record<AiEngine, string> = { chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', claude: 'Claude' };
const endpoints: Record<AiEngine, { path: string; model: string; family: RegExp }> = {
  chatgpt: { path: 'chat_gpt', model: 'gpt-4.1-mini', family: /^gpt-[\d.]+-mini$/ },
  gemini: { path: 'gemini', model: 'gemini-2.5-flash', family: /^gemini-[\d.]+-flash$/ },
  // Perplexity always searches the web (Sonar models). Claude uses the small Haiku model: the large ones cost 10–20× more per answer.
  perplexity: { path: 'perplexity', model: 'sonar', family: /^sonar$/ },
  claude: { path: 'claude', model: 'claude-haiku-4-5', family: /^claude-haiku-\d+(-\d+)?$/ },
};
type ModelInfo = { model_name?: string; web_search_supported?: boolean };
/** Version numbers in a model name, without date suffixes: gpt-4.1-mini → [4,1], claude-haiku-4-5 → [4,5]. */
const versionOf = (name: string) => (name.match(/\d+/g) ?? []).filter((d) => d.length < 8).map(Number);
const newer = (a: string, b: string) => { const x = versionOf(a), y = versionOf(b); return ((y[0] ?? 0) - (x[0] ?? 0)) || ((y[1] ?? 0) - (x[1] ?? 0)); };

/**
 * DataForSEO retires model names over time, so the model is picked from its (free) models list:
 * the preferred model if it is still offered with web search, otherwise the newest model of the same family
 * (for Gemini: the newest "gemini-X-flash"), otherwise the preferred name as a last resort.
 */
export function pickModel(engine: AiEngine, models: ModelInfo[]) {
  const { model, family } = endpoints[engine];
  const names = models.filter((m) => m.web_search_supported && m.model_name).map((m) => String(m.model_name));
  if (names.includes(model)) return model;
  return names.filter((n) => family.test(n)).sort(newer)[0] ?? model;
}
const modelCache = new Map<AiEngine, { model: string; at: number }>();
async function currentModel(engine: AiEngine, fetcher: typeof fetch, auth: string) {
  const hit = modelCache.get(engine);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.model;
  let model = endpoints[engine].model;
  try {
    const r = await fetcher(`https://api.dataforseo.com/v3/ai_optimization/${endpoints[engine].path}/llm_responses/models`, { method: 'GET', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { Authorization: auth } });
    const body = (await r.json().catch(() => null)) as { tasks?: { result?: ModelInfo[] | null }[] | null } | null;
    const models = body?.tasks?.[0]?.result ?? [];
    if (models.length) { model = pickModel(engine, models); modelCache.set(engine, { model, at: Date.now() }); }
  } catch { /* Fall back to the preferred name. */ }
  return model;
}
/** Spending stop for all AI visibility checks in a calendar month (USD). */
export const aiVisibilityMonthlyCapUsd = (env: Record<string, string | undefined> = process.env) => Number(env.AI_VISIBILITY_MONTHLY_CAP_USD) > 0 ? Number(env.AI_VISIBILITY_MONTHLY_CAP_USD) : 20;

export type AiSource = { title: string; url: string; domain: string };
export type AiAnswer = { text: string; sources: AiSource[]; costMicroUsd: number };
export type AiCheckResult = { mentioned: boolean; position: number | null; businesses: string[]; sources: AiSource[]; answer: string; costMicroUsd: number };
export type AiLocation = { business_name: string; address: string | null; website_url: string | null };

export function aiQuestion(keyword: string, place: string) {
  return `What are the best ${keyword.trim()} in ${place}? Recommend the top local businesses as a numbered list, most recommended first, with one short reason each.`.slice(0, 500);
}

const domainOf = (url: string) => { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Business names from the AI's numbered list, in order. "1. **Name** – reason" → "Name". */
export function recommendedNames(text: string) {
  const names: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:#{1,6}\s*)?(\d{1,2})[.)]\s+(.+)$/);
    if (!m) continue;
    let name = m[2].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    const bold = name.match(/\*\*(.+?)\*\*/);
    // A bold name is taken whole (it can contain brackets); otherwise the name ends at a dash, colon or bracket.
    name = bold ? bold[1].replace(/[*_`]/g, '').trim() : name.replace(/[*_`]/g, '').split(/\s[–—-]\s|:\s|\s\(|,\s(?=\d)/)[0].trim();
    name = name.replace(/[:.,]$/, '');
    if (name && name.length <= 120 && !names.some((n) => plain(n) === plain(name))) names.push(name);
  }
  return names.slice(0, 20);
}

/** Is the business in the answer? Its position comes from the numbered list; a mention elsewhere counts with no position. */
export function findMention(answer: AiAnswer, location: AiLocation): AiCheckResult {
  const names = recommendedNames(answer.text);
  const index = names.findIndex((n) => nameMatches(location.business_name, n) && nameMatches(n, location.business_name));
  const site = domainOf(location.website_url || '');
  const inText = Boolean(plain(location.business_name)) && ` ${plain(answer.text)} `.includes(` ${plain(location.business_name)} `);
  const inSources = Boolean(site) && answer.sources.some((s) => s.domain === site);
  return {
    mentioned: index >= 0 || inText || inSources,
    position: index >= 0 ? index + 1 : null,
    businesses: names.filter((_, i) => i !== index).slice(0, 10),
    sources: answer.sources.slice(0, 12),
    answer: answer.text.slice(0, 8000),
    costMicroUsd: answer.costMicroUsd,
  };
}

type RawTask = { status_code?: number; status_message?: string; cost?: number; result?: { items?: { type?: string; sections?: { text?: string; annotations?: { title?: string; url?: string; direct_url?: string }[] | null }[] }[] | null; search_results?: { title?: string; url?: string }[] | null }[] | null };

/** One question to one AI, with web search, through DataForSEO's live LLM Responses endpoint (up to ~2 minutes). */
export async function askAi(engine: AiEngine, keyword: string, place: string, fetcher: typeof fetch = fetch, env: Record<string, string | undefined> = process.env): Promise<AiAnswer> {
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) throw new LiveReviewError('AI visibility isn’t configured yet.', 503);
  const auth = `Basic ${Buffer.from(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`).toString('base64')}`;
  const { path } = endpoints[engine], model = await currentModel(engine, fetcher, auth), city = place.split(' ').slice(0, -1).join(' ');
  const task = {
    user_prompt: aiQuestion(keyword, place), model_name: model, temperature: 0.3, max_output_tokens: 900,
    // Perplexity has no web_search switch (it always searches); the others need it turned on.
    ...(engine === 'perplexity' ? { web_search_country_iso_code: 'US' } : { web_search: true }),
    ...(engine === 'chatgpt' || engine === 'claude' ? { web_search_country_iso_code: 'US', ...(city ? { web_search_city: city } : {}) } : {}),
  };
  let response: Response;
  try {
    response = await fetcher(`https://api.dataforseo.com/v3/ai_optimization/${path}/llm_responses/live`, {
      method: 'POST', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(150000),
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify([task]),
    });
  } catch {
    throw new LiveReviewError(`${aiEngineLabels[engine]} didn't answer in time. It will be retried.`, 504);
  }
  const body = (await response.json().catch(() => null)) as { status_code?: number; tasks?: RawTask[] | null } | null;
  const t = body?.tasks?.[0];
  if (!response.ok || body?.status_code !== 20000 || !t || t.status_code !== 20000) {
    if (t?.status_code === 40501) modelCache.delete(engine);
    console.warn('AI visibility check failed', { engine, model, code: t?.status_code ?? body?.status_code, message: String(t?.status_message || '').slice(0, 120) });
    throw new LiveReviewError(`${aiEngineLabels[engine]} didn't return an answer. It will be retried.`, 502);
  }
  const sections = (t.result?.[0]?.items || []).filter((i) => i.type === 'message').flatMap((i) => i.sections || []);
  const seen = new Set<string>(), sources: AiSource[] = [];
  const annotations = sections.flatMap((s) => s.annotations || []);
  // Without inline citations (Perplexity sometimes), fall back to the search results the AI read.
  const cited: { title?: string; url?: string; direct_url?: string }[] = annotations.length ? annotations : (t.result?.[0]?.search_results || []);
  for (const a of cited) {
    const url = String(a.direct_url || a.url || ''), domain = domainOf(url);
    if (!domain || seen.has(domain) || domain.endsWith('vertexaisearch.cloud.google.com')) continue;
    seen.add(domain); sources.push({ title: String(a.title || domain).slice(0, 120), url: url.slice(0, 500), domain });
  }
  // Claude splits one answer across many text sections mid-sentence, so those are joined without breaks,
  // except where a section ends a sentence and the next starts a new one ("…for you." + "Based on…").
  const parts = sections.map((s) => s.text || '');
  const text = (engine === 'claude'
    ? parts.reduce((all, part) => all + (/[.!?:]$/.test(all) && /^[A-Z0-9*#]/.test(part) ? '\n\n' : '') + part, '')
    : parts.join('\n')).trim();
  return { text, sources, costMicroUsd: Math.ceil((typeof t.cost === 'number' ? t.cost : 0) * 1e6) };
}

type Sql = ReturnType<typeof liveDb>;
type Deps = { fetcher?: typeof fetch; env?: Record<string, string | undefined>; now?: Date };

async function monthSpentMicroUsd(sql: Sql) {
  const [row] = await sql`SELECT coalesce(sum(cost_microusd),0)::bigint AS spent FROM ai_visibility_checks WHERE created_at>=date_trunc('month',now())`;
  return Number(row?.spent || 0);
}

/** Runs this week's missing checks for one location (keywords × AIs). Already-checked pairs are never paid for again. */
export async function checkLocation(sql: Sql, businessId: string, deps: Deps = {}) {
  const now = deps.now ?? new Date(), week = weeklyScanPeriod(now), env = deps.env ?? process.env;
  const [location] = await sql`SELECT b.id,b.customer_id,b.business_name,b.address,coalesce(nullif(b.website_url,''),(SELECT gp.observed->>'website' FROM google_profile_drafts gp WHERE gp.business_id=b.id ORDER BY gp.synced_at DESC NULLS LAST LIMIT 1),'') AS website_url FROM businesses b WHERE b.id=${businessId} AND b.status IS DISTINCT FROM 'marketing_removed'`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  const tracks = await sql`SELECT DISTINCT t.keyword FROM local_heatmap_tracks t WHERE t.business_id=${businessId} AND t.active ORDER BY t.keyword LIMIT 5`;
  if (!tracks.length) throw new LiveReviewError('Add heat map keywords first. AI visibility uses the same keywords.', 400);
  const done = await sql`SELECT keyword,engine FROM ai_visibility_checks WHERE business_id=${businessId} AND week=${week}::date`;
  const pairs = tracks.flatMap((t) => aiEngines.map((engine) => ({ keyword: String(t.keyword), engine })))
    .filter((p) => !done.some((d) => d.keyword === p.keyword && d.engine === p.engine));
  if (!pairs.length) return { checked: 0, failed: 0, week, alreadyChecked: true };
  // Each question costs a few cents; stop before the month's cap instead of running past it.
  if ((await monthSpentMicroUsd(sql)) + pairs.length * 50000 > aiVisibilityMonthlyCapUsd(env) * 1e6) throw new LiveReviewError('AI visibility reached this month’s spending limit. Checks resume next month.', 429);
  const place = cityState(location.address as string | null) || String(location.address || '');
  if (!place) throw new LiveReviewError('Add the location’s address first.', 400);
  const results = await Promise.allSettled(pairs.map(async (p) => {
    const result = findMention(await askAi(p.engine, p.keyword, place, deps.fetcher, env), location as unknown as AiLocation);
    await sql`INSERT INTO ai_visibility_checks (business_id,customer_id,keyword,engine,week,mentioned,position,businesses,sources,answer,cost_microusd)
      VALUES (${businessId},${location.customer_id},${p.keyword},${p.engine},${week}::date,${result.mentioned},${result.position},${JSON.stringify(result.businesses)}::jsonb,${JSON.stringify(result.sources)}::jsonb,${result.answer},${result.costMicroUsd})
      ON CONFLICT (business_id,keyword,engine,week) DO NOTHING`;
  }));
  return { checked: results.filter((r) => r.status === 'fulfilled').length, failed: results.filter((r) => r.status === 'rejected').length, week, alreadyChecked: false };
}

/**
 * Weekly job (runs with the heat map job every 15 minutes). Checks at most 2 locations per run that have heat map
 * keywords and this week's checks not finished (a failed AI is retried hourly). While the heat map is paused, only feature_preview accounts are checked.
 */
export async function runAiVisibilityMaintenance(sql: Sql = liveDb(), deps: Deps = {}) {
  const env = deps.env ?? process.env;
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) return { status: 'not_configured', locations: 0 };
  const week = weeklyScanPeriod(deps.now ?? new Date());
  const due = await sql`SELECT b.id FROM businesses b JOIN customers c ON c.id=b.customer_id
    JOIN local_rank_schedules s ON s.business_id=b.id AND s.enabled
    WHERE c.account_status='active' AND b.status IS DISTINCT FROM 'marketing_removed' AND (${heatmapFeatureEnabled} OR c.feature_preview)
      AND EXISTS (SELECT 1 FROM local_heatmap_tracks t WHERE t.business_id=b.id AND t.active)
      -- This week isn't finished (every keyword × AI), and nothing new in the last hour, so a failing AI is retried hourly, not every run.
      AND (SELECT count(*) FROM ai_visibility_checks a WHERE a.business_id=b.id AND a.week=${week}::date)
        < ${aiEngines.length} * LEAST(5, (SELECT count(DISTINCT t.keyword) FROM local_heatmap_tracks t WHERE t.business_id=b.id AND t.active))
      AND NOT EXISTS (SELECT 1 FROM ai_visibility_checks a WHERE a.business_id=b.id AND a.week=${week}::date AND a.created_at>now()-interval '1 hour')
    ORDER BY b.id LIMIT 2`;
  let locations = 0;
  for (const row of due) { try { await checkLocation(sql, String(row.id), deps); locations++; } catch { /* The next run retries. */ } }
  return { status: 'processed', locations };
}

/** Latest results for one location: the most recent week per keyword and AI, plus the week before for the trend. */
export async function aiVisibilitySnapshot(actor: ReviewActor, businessId: string, sql: Sql = liveDb()) {
  const email = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : '';
  const [location] = await sql`SELECT b.id,b.business_name,coalesce(nullif(b.website_url,''),(SELECT gp.observed->>'website' FROM google_profile_drafts gp WHERE gp.business_id=b.id ORDER BY gp.synced_at DESC NULLS LAST LIMIT 1),'') AS website_url FROM businesses b JOIN customers c ON c.id=b.customer_id
    WHERE b.id=${businessId} AND c.account_status='active' AND (${actor.kind === 'admin'} OR lower(c.email)=${email})`;
  if (!location) throw new LiveReviewError('Location unavailable.', 404);
  const rows = await sql`SELECT keyword,engine,week::text AS week,mentioned,position,businesses,sources,answer,created_at FROM ai_visibility_checks
    WHERE business_id=${businessId} AND week>=(SELECT max(week) FROM ai_visibility_checks WHERE business_id=${businessId})-7 ORDER BY week DESC,keyword,engine`;
  const keywords = await sql`SELECT DISTINCT keyword FROM local_heatmap_tracks WHERE business_id=${businessId} AND active ORDER BY keyword LIMIT 5`;
  const listings = await sql`SELECT directory,status,listing_url FROM local_directory_listings WHERE business_id=${businessId}`;
  return { businessName: location.business_name, website: (location.website_url as string | null) || '', keywords: keywords.map((k) => String(k.keyword)), checks: rows, thisWeek: weeklyScanPeriod(),
    listings: listings.map((l) => ({ directory: String(l.directory), status: String(l.status), url: String(l.listing_url || '') })) };
}
