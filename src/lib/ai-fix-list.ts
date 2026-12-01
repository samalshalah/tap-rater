import { directoryDefinitions } from './directory-catalog';
import { directoryForDomain } from './directory-domains';

/**
 * AI fix list: turns the websites ChatGPT and Gemini cited in this week's answers into actions.
 * A cited directory is matched with the location's listing status; a cited local guide becomes "get mentioned";
 * cited rival websites become one website tip. Pure, so it runs in the browser on the AI visibility snapshot.
 */

type Source = { domain: string; url: string };
export type FixCheck = { engine: string; keyword: string; businesses: string[]; sources: Source[] };
export type FixListing = { directory: string; status: string; url: string };
export type AiFix = {
  kind: 'directory' | 'local' | 'website' | 'rivals';
  state: 'todo' | 'fix' | 'ok';
  title: string;
  detail: string;
  domain: string;
  url: string;
  engines: string[];
  keywords: number;
};

const engineLabel: Record<string, string> = { chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', claude: 'Claude' };
const compact = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const hostOf = (url: string) => { try { return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
/** "winchester.hometownguru.com" → "hometownguru"; "paws-n-all.com" → "pawsnall". */
const siteLabel = (domain: string) => { const parts = domain.split('.'); return compact(parts.length > 1 ? parts[parts.length - 2] : domain); };
const who = (engines: Set<string>) => [...engines].map((e) => engineLabel[e] ?? e).join(' and ');
const keywordsText = (n: number) => `${n} keyword${n === 1 ? '' : 's'}`;

export function isRivalSite(domain: string, rivals: string[]) {
  const label = siteLabel(domain);
  if (label.length < 5) return false;
  return rivals.some((name) => { const c = compact(name); return c.length >= 5 && (c.startsWith(label.slice(0, 10)) || label.startsWith(c.slice(0, 10))); });
}

export function buildAiFixes(checks: FixCheck[], listings: FixListing[], website: string, limit = 8): AiFix[] {
  const own = hostOf(website);
  const cited = new Map<string, { url: string; engines: Set<string>; keywords: Set<string> }>();
  for (const c of checks) for (const s of c.sources) {
    const domain = s.domain.toLowerCase().replace(/^www\./, '');
    if (!domain) continue;
    const entry = cited.get(domain) ?? { url: s.url, engines: new Set<string>(), keywords: new Set<string>() };
    entry.engines.add(c.engine); entry.keywords.add(c.keyword); cited.set(domain, entry);
  }
  const rivals = [...new Set(checks.flatMap((c) => c.businesses))];
  const fixes: AiFix[] = [], rivalSites: string[] = [];
  let ownCited: { engines: Set<string>; keywords: Set<string> } | null = null;
  for (const [domain, e] of cited) {
    const base = { domain, url: e.url, engines: [...e.engines], keywords: e.keywords.size };
    if (own && (domain === own || domain.endsWith('.' + own))) { ownCited = e; continue; }
    const directoryId = directoryForDomain(domain);
    if (directoryId) {
      const name = directoryDefinitions.find((d) => d.id === directoryId)?.name ?? domain;
      const listing = listings.find((l) => l.directory === name);
      const status = listing?.status ?? 'not_checked';
      const used = `${who(e.engines)} use${e.engines.size === 1 ? 's' : ''} ${name} for ${keywordsText(e.keywords.size)}.`;
      if (status === 'listed') fixes.push({ ...base, kind: 'directory', state: 'ok', url: listing?.url || e.url, title: `Keep your ${name} listing up to date`, detail: `${used} You're listed there, so keep your hours, photos and reviews current.` });
      else if (status === 'needs_update') fixes.push({ ...base, kind: 'directory', state: 'fix', url: listing?.url || e.url, title: `Fix your ${name} listing`, detail: `${used} Your listing there has details that don't match your Google profile.` });
      else fixes.push({ ...base, kind: 'directory', state: 'todo', title: `Get listed on ${name}`, detail: `${used} ${status === 'missing' ? "You're not listed there yet." : "We haven't found a listing for you there yet."}` });
      continue;
    }
    if (isRivalSite(domain, rivals)) { rivalSites.push(domain); continue; }
    fixes.push({ ...base, kind: 'local', state: 'todo', title: `Get mentioned on ${domain}`, detail: `${who(e.engines)} use${e.engines.size === 1 ? 's' : ''} this site for ${keywordsText(e.keywords.size)}. Ask to be added, or claim your page if it has one.` });
  }
  if (rivalSites.length) {
    const ownText = ownCited ? `Your website is cited for ${keywordsText(ownCited.keywords.size)} too.` : website ? "Your own website isn't cited yet." : "You don't have a website on your profile yet.";
    fixes.push({ kind: 'rivals', state: ownCited ? 'ok' : 'todo', domain: rivalSites[0], url: '', engines: [], keywords: rivalSites.length,
      title: 'Make your website easy for AI to read', detail: `The AIs read your rivals' own websites (${rivalSites.slice(0, 3).join(', ')}). ${ownText} List your services, city, hours and reviews on your site.` });
  } else if (ownCited) {
    fixes.push({ kind: 'website', state: 'ok', domain: own, url: website, engines: [...ownCited.engines], keywords: ownCited.keywords.size, title: 'Your website is being used', detail: `${who(ownCited.engines)} cite${ownCited.engines.size === 1 ? 's' : ''} your website for ${keywordsText(ownCited.keywords.size)}. Keep your services, city and hours on it.` });
  }
  const order = { fix: 0, todo: 1, ok: 2 } as const, kindOrder = { directory: 0, local: 1, rivals: 2, website: 2 } as const;
  return fixes.sort((a, b) => order[a.state] - order[b.state] || b.keywords - a.keywords || b.engines.length - a.engines.length || kindOrder[a.kind] - kindOrder[b.kind] || a.domain.localeCompare(b.domain)).slice(0, limit);
}
