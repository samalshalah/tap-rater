import { businessOptimizationEnabled } from "./business-optimization-feature";
import { buildEmailHtml, sendEmail } from "./email";
import { liveDb } from "./google-business/live-reviews";
import { writeProfilePost } from "./google-business/profile-posts";

/**
 * Local Pro "done for you" jobs, run once a day by the review worker:
 *  - weekly Google Post drafts for locations with the Google Profile AI agent on (drafts only; the owner approves),
 *  - holiday-hours reminders two weeks ahead when Google has no special hours for that day,
 *  - a monthly report email on the 1st (reviews, replies, calls, directions, website clicks, and when there is data:
 *    Google Maps top-3 coverage from the heat map, AI recommendations and the website check score),
 *  - ranking-drop emails when a location's newest heat map scan shows a drop (see heatmap-rank-alert-emails.ts).
 * Runs for every customer once Google Profile tools are released, and for preview accounts before that.
 * Every email here is opt-in per location (Locations → Email alerts); nothing is emailed unless the owner switched it on.
 */
type Sql = ReturnType<typeof liveDb>;
type Deps = { send?: typeof sendEmail; write?: typeof writeProfilePost; released?: boolean };
const SITE = "https://taprater.com";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const nthWeekday = (year: number, month: number, weekday: number, n: number) => {
  const first = new Date(Date.UTC(year, month, 1)); const offset = (weekday - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + offset + (n - 1) * 7));
};
const lastWeekday = (year: number, month: number, weekday: number) => {
  const last = new Date(Date.UTC(year, month + 1, 0)); const back = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month + 1, -back));
};

/** US holidays when local businesses often change hours. */
export function usHolidays(year: number) {
  return [
    { name: "New Year's Day", date: new Date(Date.UTC(year, 0, 1)) },
    { name: "Memorial Day", date: lastWeekday(year, 4, 1) },
    { name: "Independence Day", date: new Date(Date.UTC(year, 6, 4)) },
    { name: "Labor Day", date: nthWeekday(year, 8, 1, 1) },
    { name: "Thanksgiving", date: nthWeekday(year, 10, 4, 4) },
    { name: "Christmas Eve", date: new Date(Date.UTC(year, 11, 24)) },
    { name: "Christmas Day", date: new Date(Date.UTC(year, 11, 25)) },
    { name: "New Year's Eve", date: new Date(Date.UTC(year, 11, 31)) },
  ].map((h) => ({ name: h.name, date: iso(h.date) }));
}

/** Holidays from tomorrow through the next `days` days. */
export function upcomingHolidays(now: Date, days = 14) {
  const from = iso(new Date(now.getTime() + 86_400_000)), to = iso(new Date(now.getTime() + days * 86_400_000));
  return [...usHolidays(now.getUTCFullYear()), ...usHolidays(now.getUTCFullYear() + 1)].filter((h) => h.date >= from && h.date <= to);
}

/** Whether Google's special hours (lines like "2026-12-25: Closed" or "2026-12-24 – 2026-12-26: 09:00 – 13:00") cover a date. */
export function hasSpecialHours(specialHours: string, date: string) {
  return specialHours.split("\n").some((line) => {
    const m = line.match(/^(\d{4}-\d{2}-\d{2})(?:\s*–\s*(\d{4}-\d{2}-\d{2}))?:/);
    return Boolean(m && date >= m[1] && date <= (m[2] || m[1]));
  });
}

const topics = [
  "What makes this business different, in its own words",
  "A favorite product or service customers ask about",
  "A thank-you to customers and an invitation to visit",
  "Something customers may not know the business offers",
];
/** One topic per week, rotating, with a seasonal angle in holiday months. */
export function weeklyTopic(now: Date) {
  const week = Math.floor(now.getTime() / (7 * 86_400_000));
  const month = now.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const seasonal = [10, 11].includes(now.getUTCMonth()) ? ` (mention the ${month} holiday season)` : "";
  return topics[week % topics.length] + seasonal;
}

async function eligibleLocations(sql: Sql, released: boolean) {
  // holiday_hours and google_results are the owner's email choices (off unless they switch them on).
  return sql`SELECT l.business_id, l.customer_id, l.profile_ai_enabled, b.business_name, c.email, p.observed,
      coalesce(ep.holiday_hours,false) AS holiday_hours, coalesce(ep.google_results,false) AS google_results
    FROM google_review_links l JOIN businesses b ON b.id=l.business_id AND b.customer_id=l.customer_id
    JOIN customers c ON c.id=b.customer_id
    LEFT JOIN review_email_preferences ep ON ep.business_id=l.business_id AND ep.customer_id=l.customer_id
    LEFT JOIN LATERAL (SELECT observed FROM google_profile_drafts d WHERE d.business_id=l.business_id ORDER BY d.synced_at DESC NULLS LAST LIMIT 1) p ON true
    WHERE l.enabled AND c.account_status='active' AND marketing_location_allowed(l.business_id) AND (${released} OR c.feature_preview)
    ORDER BY c.email, b.business_name`;
}

/** Weekly AI post draft per location with the Google Profile AI agent on, when no post was made in 7 days. */
export async function prepareWeeklyPostDrafts(sql: Sql, now: Date, deps: Deps = {}) {
  const write = deps.write ?? writeProfilePost;
  let drafted = 0;
  for (const l of await eligibleLocations(sql, deps.released ?? businessOptimizationEnabled)) {
    const facts = l.observed as { name?: string; categories?: string; description?: string } | null;
    if (!l.profile_ai_enabled || !facts?.name) continue;
    const [recent] = await sql`SELECT 1 FROM google_profile_posts WHERE business_id=${l.business_id} AND created_at>now()-interval '7 days' LIMIT 1`;
    if (recent) continue;
    try {
      const summary = await write({ businessName: facts.name, categories: facts.categories || "", description: facts.description || "", topic: weeklyTopic(now) },
        { businessId: String(l.business_id), customerId: String(l.customer_id), service: "profile_fix" });
      await sql`INSERT INTO google_profile_posts (business_id,customer_id,summary,status) VALUES (${l.business_id},${l.customer_id},${summary},'draft')`;
      drafted++;
    } catch { /* One location's AI failure doesn't stop the others; next day retries. */ }
  }
  return drafted;
}

async function alreadySent(sql: Sql, customerId: string, kind: string, key: string) {
  const [row] = await sql`SELECT 1 FROM local_pro_notices WHERE customer_id=${customerId} AND kind=${kind} AND key=${key}`;
  return Boolean(row);
}
/** Recorded only after the email went out, so a failed send is retried the next day. */
async function markSent(sql: Sql, customerId: string, kind: string, keys: string[]) {
  for (const key of keys) await sql`INSERT INTO local_pro_notices (customer_id,kind,key) VALUES (${customerId},${kind},${key}) ON CONFLICT DO NOTHING`;
}

/** One email per customer listing locations with no special hours set for a holiday in the next two weeks. */
export async function sendHolidayReminders(sql: Sql, now: Date, deps: Deps = {}) {
  const send = deps.send ?? sendEmail, holidays = upcomingHolidays(now);
  if (!holidays.length) return 0;
  const byCustomer = new Map<string, { email: string; lines: string[]; keys: string[] }>();
  for (const l of await eligibleLocations(sql, deps.released ?? businessOptimizationEnabled)) {
    if (!l.holiday_hours) continue;
    const special = String((l.observed as { specialHours?: string } | null)?.specialHours || "");
    for (const h of holidays) {
      if (hasSpecialHours(special, h.date)) continue;
      const entry = byCustomer.get(String(l.customer_id)) ?? { email: String(l.email), lines: [], keys: [] };
      entry.lines.push(`${l.business_name}: ${h.name} (${h.date})`);
      entry.keys.push(`${h.date}:${l.business_id}`);
      byCustomer.set(String(l.customer_id), entry);
    }
  }
  let sent = 0;
  for (const [customerId, entry] of byCustomer) {
    const fresh: string[] = [], freshKeys: string[] = [];
    for (let i = 0; i < entry.keys.length; i++) if (!(await alreadySent(sql, customerId, "holiday", entry.keys[i]))) { fresh.push(entry.lines[i]); freshKeys.push(entry.keys[i]); }
    if (!fresh.length) continue;
    const result = await send({
      to: entry.email, subject: "Set your holiday hours on Google",
      html: buildEmailHtml({ title: "Holiday hours coming up", intro: "Google doesn't have special hours yet for these days. Customers see your regular hours unless you set them, which can lead to wasted trips and 1★ reviews.", body: fresh, cta: { label: "Set holiday hours", url: `${SITE}/account/profile` } }),
    });
    if (!result.sent) continue;
    await markSent(sql, customerId, "holiday", freshKeys);
    sent++;
  }
  return sent;
}

type SearchStats = { top3_now?: unknown; top3_before?: unknown; ai_mentioned?: unknown; ai_checked?: unknown; site_score?: unknown };
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
/** "Google Maps: in the top 3 across 65% of your area (up from 58%). AI assistants recommended you in 6 of 20 answers. Website score 89/100." */
export function localSearchLine(s: SearchStats) {
  const parts: string[] = [], now = num(s.top3_now), before = num(s.top3_before), checked = num(s.ai_checked) ?? 0, score = num(s.site_score);
  if (now !== null) parts.push(`Google Maps: in the top 3 across ${now}% of your area${before === null || before === now ? '' : ` (${now > before ? 'up' : 'down'} from ${before}%)`}`);
  if (checked > 0) parts.push(`AI assistants recommended you in ${num(s.ai_mentioned) ?? 0} of ${checked} answers`);
  if (score !== null) parts.push(`Website score ${score}/100`);
  return parts.length ? parts.join('. ') + '.' : '';
}

/** Monthly report (sent on the 1st for the previous month): one email per customer with a section per location. */
export async function sendMonthlyReports(sql: Sql, now: Date, deps: Deps = {}) {
  if (now.getUTCDate() !== 1) return 0;
  const send = deps.send ?? sendEmail;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)), end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const month = start.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), key = iso(start).slice(0, 7);
  const locations = await eligibleLocations(sql, deps.released ?? businessOptimizationEnabled);
  const byCustomer = new Map<string, { email: string; ids: string[]; names: Map<string, string> }>();
  for (const l of locations) {
    if (!l.google_results) continue;
    const entry = byCustomer.get(String(l.customer_id)) ?? { email: String(l.email), ids: [] as string[], names: new Map<string, string>() };
    entry.ids.push(String(l.business_id)); entry.names.set(String(l.business_id), String(l.business_name)); byCustomer.set(String(l.customer_id), entry);
  }
  let sent = 0;
  for (const [customerId, entry] of byCustomer) {
    if (await alreadySent(sql, customerId, "monthly_report", key)) continue;
    const stats = await sql`SELECT b.id,
        (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=b.id AND nullif(r.data->>'createTime','')::timestamptz>=${start.toISOString()} AND nullif(r.data->>'createTime','')::timestamptz<${end.toISOString()}) AS new_reviews,
        (SELECT round(avg(CASE r.data->>'starRating' WHEN 'FIVE' THEN 5 WHEN 'FOUR' THEN 4 WHEN 'THREE' THEN 3 WHEN 'TWO' THEN 2 WHEN 'ONE' THEN 1 END),1) FROM google_live_reviews r WHERE r.business_id=b.id AND nullif(r.data->>'createTime','')::timestamptz>=${start.toISOString()} AND nullif(r.data->>'createTime','')::timestamptz<${end.toISOString()}) AS rating,
        (SELECT count(*)::int FROM google_live_reviews r WHERE r.business_id=b.id AND r.publish_state='published' AND nullif(r.data->'reviewReply'->>'updateTime','')::timestamptz>=${start.toISOString()} AND nullif(r.data->'reviewReply'->>'updateTime','')::timestamptz<${end.toISOString()}) AS replies,
        (SELECT coalesce(sum(value),0)::int FROM google_profile_metrics_daily m WHERE m.business_id=b.id AND m.metric='CALL_CLICKS' AND m.day>=${iso(start)}::date AND m.day<${iso(end)}::date) AS calls,
        (SELECT coalesce(sum(value),0)::int FROM google_profile_metrics_daily m WHERE m.business_id=b.id AND m.metric='BUSINESS_DIRECTION_REQUESTS' AND m.day>=${iso(start)}::date AND m.day<${iso(end)}::date) AS directions,
        (SELECT coalesce(sum(value),0)::int FROM google_profile_metrics_daily m WHERE m.business_id=b.id AND m.metric='WEBSITE_CLICKS' AND m.day>=${iso(start)}::date AND m.day<${iso(end)}::date) AS website,
        (SELECT round(avg((p.rank IS NOT NULL AND p.rank<=3)::int)*100)::int FROM local_rank_points p JOIN local_rank_runs r ON r.id=p.run_id WHERE r.business_id=b.id AND p.state='complete'
          AND r.period=(SELECT max(period) FROM local_rank_runs x WHERE x.business_id=b.id AND x.period>=${iso(start)}::date AND x.period<${iso(end)}::date)) AS top3_now,
        (SELECT round(avg((p.rank IS NOT NULL AND p.rank<=3)::int)*100)::int FROM local_rank_points p JOIN local_rank_runs r ON r.id=p.run_id WHERE r.business_id=b.id AND p.state='complete'
          AND r.period=(SELECT max(period) FROM local_rank_runs x WHERE x.business_id=b.id AND x.period<${iso(start)}::date)) AS top3_before,
        (SELECT count(*) FILTER (WHERE a.mentioned)::int FROM ai_visibility_checks a WHERE a.business_id=b.id AND a.week=(SELECT max(week) FROM ai_visibility_checks x WHERE x.business_id=b.id AND x.week<${iso(end)}::date)) AS ai_mentioned,
        (SELECT count(*)::int FROM ai_visibility_checks a WHERE a.business_id=b.id AND a.week=(SELECT max(week) FROM ai_visibility_checks x WHERE x.business_id=b.id AND x.week<${iso(end)}::date)) AS ai_checked,
        (SELECT (w.report->>'score')::int FROM website_checks w WHERE w.business_id=b.id AND w.report->>'error' IS NULL) AS site_score
      FROM businesses b WHERE b.id=ANY(${entry.ids}::uuid[])`;
    const body = stats.map((s) => `${entry.names.get(String(s.id))}: ${s.new_reviews} new reviews${s.rating ? ` (average ${s.rating}★)` : ""}, ${s.replies} replies posted, ${s.calls} calls, ${s.directions} direction requests, ${s.website} website visits.${localSearchLine(s) ? ` ${localSearchLine(s)}` : ""}`);
    const result = await send({
      to: entry.email, subject: `Your Google results for ${month}`,
      html: buildEmailHtml({ title: `Your Google results for ${month}`, intro: "Here's what your Google listing brought in last month, and what Tap Rater did for you.", body, cta: { label: "See full performance", url: `${SITE}/account/reviews/overview` } }),
    });
    if (!result.sent) continue;
    await markSent(sql, customerId, "monthly_report", [key]);
    sent++;
  }
  return sent;
}

/** Daily entry point (called by the review worker on its 14:00 UTC run). */
export async function runLocalProAutomation(sql: Sql = liveDb(), now = new Date(), deps: Deps = {}) {
  const result = { drafts: 0, holidayEmails: 0, reports: 0, rankDropEmails: 0 };
  try { result.drafts = await prepareWeeklyPostDrafts(sql, now, deps); } catch { console.warn("Weekly post drafts unavailable"); }
  try { result.holidayEmails = await sendHolidayReminders(sql, now, deps); } catch { console.warn("Holiday reminders unavailable"); }
  try { result.reports = await sendMonthlyReports(sql, now, deps); } catch { console.warn("Monthly reports unavailable"); }
  // Released with the Heat Map (heatmapFeatureEnabled), not with the Google Profile tools.
  try { const { sendRankDropAlerts } = await import("./heatmap-rank-alert-emails"); result.rankDropEmails = await sendRankDropAlerts(sql, now, { send: deps.send }); } catch { console.warn("Ranking drop emails unavailable"); }
  return result;
}
