import { briefKey } from '../post-brief/keys';
import type { BriefChoices, SiteBrief } from '../post-brief/brief';
import type { Day, Holiday } from './calendar';

/**
 * What each agent post is about. Topics come only from the location's reviewed Post brief: services, products,
 * FAQs, highlights and client offers, never anything the client hid or listed under "never mention".
 */
export type TopicKind = 'service' | 'product' | 'faq' | 'highlight' | 'offer' | 'holiday';
export type Topic = { key: string; kind: TopicKind; name: string; details: string; url: string; price: string; mood?: Holiday['mood'] };

const mentions = (text: string, terms: string[]) => { const lower = text.toLowerCase(); return terms.some((term) => term && lower.includes(term)); };

/** Topics allowed on `day`: offers only while they run. Order = the client's and the site's own order. */
export function briefTopics(site: SiteBrief, choices: BriefChoices, day: Day): Topic[] {
  const hidden = new Set(choices.hidden);
  const never = choices.neverMention.map((term) => term.trim().toLowerCase()).filter(Boolean);
  const allowed = (topic: Topic) => !mentions(`${topic.name} ${topic.details}`, never);
  const offers = choices.offers
    .filter((offer) => (!offer.startsOn || offer.startsOn <= day) && (!offer.endsOn || offer.endsOn >= day))
    .map((offer): Topic => ({ key: `offer:${offer.title.trim().toLowerCase()}`, kind: 'offer', name: offer.title, details: [offer.details, offer.endsOn ? `Ends ${offer.endsOn}.` : ''].filter(Boolean).join(' '), url: offer.url, price: '' }));
  const items = (kind: 'service' | 'product', list: SiteBrief['services'], extra: string[]) => [
    ...list.filter((entry) => !hidden.has(briefKey(kind, entry.name))).map((entry): Topic => ({ key: briefKey(kind, entry.name), kind, name: entry.name, details: entry.description, url: entry.url, price: entry.price })),
    ...extra.map((name): Topic => ({ key: briefKey(kind, name), kind, name, details: '', url: '', price: '' })),
  ];
  const faqs = site.faqs.filter((faq) => faq.answer && !hidden.has(briefKey('faq', faq.question)))
    .map((faq): Topic => ({ key: briefKey('faq', faq.question), kind: 'faq', name: faq.question, details: faq.answer, url: '', price: '' }));
  const highlights = site.highlights.map((text): Topic => ({ key: `highlight:${text.trim().toLowerCase()}`.slice(0, 220), kind: 'highlight', name: text, details: '', url: '', price: '' }));
  const seen = new Set<string>();
  return [...offers, ...items('service', site.services, choices.extraServices), ...items('product', site.products, choices.extraProducts), ...faqs, ...highlights]
    .filter((topic) => allowed(topic) && !seen.has(topic.key) && seen.add(topic.key));
}

export const holidayTopic = (holiday: Holiday): Topic => ({ key: `holiday:${holiday.key}:${holiday.day.slice(0, 4)}`, kind: 'holiday', name: holiday.name, details: '', url: '', price: '', mood: holiday.mood });

/**
 * Picks the next topic. `recent` = topic keys of earlier agent posts, newest first. A running offer is promoted at
 * most every 14 days; otherwise the topic used longest ago (or never) goes next, keeping services, products and FAQs
 * interleaved so the profile doesn't repeat one theme.
 */
export function nextTopic(topics: Topic[], recent: { key: string; day: Day }[], day: Day): Topic | null {
  if (!topics.length) return null;
  const lastUsed = new Map<string, Day>();
  for (const entry of recent) if (!lastUsed.has(entry.key)) lastUsed.set(entry.key, entry.day);
  const daysSince = (key: string) => { const last = lastUsed.get(key); return last ? (Date.parse(day) - Date.parse(last)) / 86_400_000 : Infinity; };
  const offer = topics.find((topic) => topic.kind === 'offer' && daysSince(topic.key) >= 14);
  if (offer) return offer;
  const lastKind = recent[0] ? topics.find((topic) => topic.key === recent[0].key)?.kind : undefined;
  const regular = topics.filter((topic) => topic.kind !== 'offer');
  const pool = regular.length ? regular : topics;
  // Never used first (in brief order), then least recently used; break ties by avoiding the previous post's kind.
  return [...pool].sort((a, b) => {
    const gap = daysSince(b.key) - daysSince(a.key);
    if (gap !== 0 && !(daysSince(a.key) === Infinity && daysSince(b.key) === Infinity)) return gap;
    return Number(a.kind === lastKind) - Number(b.kind === lastKind);
  })[0] ?? null;
}

/** One search phrase per post: one naming the topic if there is one, otherwise the keywords take turns. */
export function keywordFor(topic: Topic, keywords: string[], turn: number): string {
  if (!keywords.length || topic.kind === 'holiday') return '';
  const words = topic.name.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
  return keywords.find((keyword) => words.some((word) => keyword.toLowerCase().includes(word))) ?? keywords[turn % keywords.length];
}
