import { briefKey } from '../post-brief/keys';
import type { BriefChoices, SiteBrief } from '../post-brief/brief';
import { addDays, type Day, type Holiday } from './calendar';

/**
 * What each agent post is about. Topics come only from the location's reviewed Post brief: services, products,
 * FAQs, highlights, tips, client offers and events, and real 5-star Google reviews, never anything the client hid or
 * listed under "never mention".
 */
export type TopicKind = 'service' | 'product' | 'faq' | 'highlight' | 'tip' | 'review' | 'offer' | 'event' | 'holiday';
/** A Google Event or Offer post needs a title and dates; offers can carry a coupon code. */
export type PostEvent = { title: string; startsOn: Day; endsOn: Day; startTime: string; endTime: string; code?: string; terms?: string; url?: string };
export type Topic = { key: string; kind: TopicKind; name: string; details: string; url: string; price: string; mood?: Holiday['mood']; event?: PostEvent };
/** A 5-star Google review with text, as the agent may quote it (never the reviewer's name). */
export type QuotableReview = { id: string; text: string };

const mentions = (text: string, terms: string[]) => { const lower = text.toLowerCase(); return terms.some((term) => term && lower.includes(term)); };

/** Topics allowed on `day`: offers only while they run, events from 3 weeks before. Order = the client's and the site's own order. */
export function briefTopics(site: SiteBrief, choices: BriefChoices, day: Day, reviews: QuotableReview[] = []): Topic[] {
  const hidden = new Set(choices.hidden);
  const never = choices.neverMention.map((term) => term.trim().toLowerCase()).filter(Boolean);
  const allowed = (topic: Topic) => !mentions(`${topic.name} ${topic.details}`, never);
  const offers = choices.offers
    .filter((offer) => (!offer.startsOn || offer.startsOn <= day) && (!offer.endsOn || offer.endsOn >= day))
    .map((offer): Topic => ({
      key: `offer:${offer.title.trim().toLowerCase()}`, kind: 'offer', name: offer.title, details: [offer.details, offer.code ? `Code: ${offer.code}.` : '', offer.endsOn ? `Ends ${offer.endsOn}.` : ''].filter(Boolean).join(' '), url: offer.url, price: '',
      // Google offer posts need a date range; an open-ended offer runs 30 days from the post.
      event: { title: offer.title.slice(0, 58), startsOn: offer.startsOn && offer.startsOn > day ? offer.startsOn : day, endsOn: offer.endsOn || addDays(day, 30), startTime: '', endTime: '', code: offer.code, terms: offer.details, url: offer.url },
    }));
  const events = (choices.events ?? [])
    .filter((event) => addDays(event.startsOn, -21) <= day && (event.endsOn || event.startsOn) >= day)
    .map((event): Topic => ({
      key: `event:${event.title.trim().toLowerCase()}:${event.startsOn}`, kind: 'event', name: event.title, url: event.url, price: '',
      details: [event.details, `Date: ${event.startsOn}${event.endsOn && event.endsOn !== event.startsOn ? ` to ${event.endsOn}` : ''}.`, event.startTime ? `Time: ${event.startTime}${event.endTime ? `–${event.endTime}` : ''}.` : ''].filter(Boolean).join(' '),
      event: { title: event.title, startsOn: event.startsOn, endsOn: event.endsOn || event.startsOn, startTime: event.startTime, endTime: event.endTime, url: event.url },
    }));
  const items = (kind: 'service' | 'product', list: SiteBrief['services'], extra: string[]) => [
    ...list.filter((entry) => !hidden.has(briefKey(kind, entry.name))).map((entry): Topic => ({ key: briefKey(kind, entry.name), kind, name: entry.name, details: entry.description, url: entry.url, price: entry.price })),
    ...extra.map((name): Topic => ({ key: briefKey(kind, name), kind, name, details: '', url: '', price: '' })),
  ];
  const faqs = site.faqs.filter((faq) => faq.answer && !hidden.has(briefKey('faq', faq.question)))
    .map((faq): Topic => ({ key: briefKey('faq', faq.question), kind: 'faq', name: faq.question, details: faq.answer, url: '', price: '' }));
  const highlights = site.highlights.map((text): Topic => ({ key: `highlight:${text.trim().toLowerCase()}`.slice(0, 220), kind: 'highlight', name: text, details: '', url: '', price: '' }));
  // A practical tip around each described service, then a real customer's words.
  const tips = site.services.filter((entry) => entry.description && !hidden.has(briefKey('service', entry.name)))
    .map((entry): Topic => ({ key: `tip:${entry.name.trim().toLowerCase()}`.slice(0, 220), kind: 'tip', name: entry.name, details: entry.description, url: entry.url, price: '' }));
  const quotes = reviews.filter((review) => review.text.trim().length >= 60)
    .map((review): Topic => ({ key: `review:${review.id}`.slice(0, 220), kind: 'review', name: 'What a customer said', details: review.text.trim().slice(0, 600), url: '', price: '' }));
  const seen = new Set<string>();
  return [...events, ...offers, ...items('service', site.services, choices.extraServices), ...items('product', site.products, choices.extraProducts), ...faqs, ...highlights, ...tips, ...quotes]
    .filter((topic) => allowed(topic) && !seen.has(topic.key) && seen.add(topic.key));
}

export const holidayTopic = (holiday: Holiday): Topic => ({ key: `holiday:${holiday.key}:${holiday.day.slice(0, 4)}`, kind: 'holiday', name: holiday.name, details: '', url: '', price: '', mood: holiday.mood });

/**
 * Picks the next topic. `recent` = topic keys of earlier agent posts, newest first. An upcoming event is promoted at most
 * every 7 days and a running offer at most every 14 days; otherwise the topic used longest ago (or never) goes next, keeping services, products and FAQs
 * interleaved so the profile doesn't repeat one theme.
 */
export function nextTopic(topics: Topic[], recent: { key: string; day: Day }[], day: Day): Topic | null {
  if (!topics.length) return null;
  const lastUsed = new Map<string, Day>();
  for (const entry of recent) if (!lastUsed.has(entry.key)) lastUsed.set(entry.key, entry.day);
  const daysSince = (key: string) => { const last = lastUsed.get(key); return last ? (Date.parse(day) - Date.parse(last)) / 86_400_000 : Infinity; };
  const promoted = topics.find((topic) => topic.kind === 'event' && daysSince(topic.key) >= 7) ?? topics.find((topic) => topic.kind === 'offer' && daysSince(topic.key) >= 14);
  if (promoted) return promoted;
  const lastKind = recent[0] ? topics.find((topic) => topic.key === recent[0].key)?.kind : undefined;
  const regular = topics.filter((topic) => topic.kind !== 'offer' && topic.kind !== 'event');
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
  if (!keywords.length || topic.kind === 'holiday' || topic.kind === 'review') return '';
  const words = topic.name.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
  return keywords.find((keyword) => words.some((word) => keyword.toLowerCase().includes(word))) ?? keywords[turn % keywords.length];
}

export type LibraryPhoto = { url: string; label: string; page: string };
const words = (text: string) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3));
// Only the path of a link says what it is about; the protocol and domain are the same for every page.
const pathOf = (url: string) => { try { return new URL(url).pathname; } catch { return ''; } };
const samePage = (a: string, b: string) => Boolean(a && b) && a.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase() === b.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();

/**
 * Picks a photo from the location's library for a post. Best: a photo imported from the topic's own page, then one
 * whose description shares a word with the topic. Photos used in the last 3 posts are avoided while others exist;
 * among equals the one used longest ago (or never) wins. Remembrance-day posts get no photo.
 * `recent` = photo links of earlier posts, newest first.
 */
export function pickPhoto(topic: Topic, photos: LibraryPhoto[], recent: string[]): LibraryPhoto | null {
  if (!photos.length || topic.mood === 'honor') return null;
  const topicWords = words(`${topic.name} ${pathOf(topic.url)}`);
  const score = (photo: LibraryPhoto) => samePage(photo.page, topic.url) ? 3 : [...words(`${photo.label} ${pathOf(photo.page)}`)].some((word) => topicWords.has(word)) ? 2 : 0;
  const lastUse = (photo: LibraryPhoto) => { const at = recent.indexOf(photo.url); return at < 0 ? Infinity : at; };
  const fresh = photos.filter((photo) => lastUse(photo) >= 3);
  const pool = fresh.length ? fresh : photos;
  return [...pool].sort((a, b) => score(b) - score(a) || lastUse(b) - lastUse(a))[0] ?? null;
}
