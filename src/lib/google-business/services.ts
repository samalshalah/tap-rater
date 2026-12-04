/** Google service items, kept exactly as Google sent them so republishing never drops a price or service type. */
export type ServiceItem = Record<string, unknown>;

type Structured = { serviceTypeId?: string; description?: string };
type FreeForm = { label?: { displayName?: string } };

const pretty = (id: string) => { const s = id.replace(/^job_type_id:/, '').replace(/_/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

/** The name a person sees for a service: its own label, else Google's service type in words. */
export function serviceLabel(item: ServiceItem) {
  const free = item.freeFormServiceItem as FreeForm | undefined, structured = item.structuredServiceItem as Structured | undefined;
  return (free?.label?.displayName || structured?.description || (structured?.serviceTypeId ? pretty(structured.serviceTypeId) : '')).trim();
}
/** How older imports wrote the same service, so drafts saved before this change still match. */
const legacyLabel = (item: ServiceItem) => { const s = item.structuredServiceItem as Structured | undefined; return (s?.description || s?.serviceTypeId || '').trim(); };

/**
 * The full service list to send to Google, one item per line.
 * A line that names an existing service sends that service unchanged; a new line becomes a custom service under the primary category.
 */
export function serviceItemsFor(names: string[], existing: ServiceItem[], primaryCategory: string | undefined): ServiceItem[] {
  const unused = [...existing], seen = new Set<string>(), items: ServiceItem[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const at = unused.findIndex((item) => serviceLabel(item).toLowerCase() === key || legacyLabel(item).toLowerCase() === key);
    if (at >= 0) { items.push(unused.splice(at, 1)[0]); continue; }
    if (name.length > 140) throw new Error(`Keep each service under 140 characters: "${name.slice(0, 40)}…"`);
    if (!primaryCategory) throw new Error('Choose a primary category before adding services.');
    items.push({ freeFormServiceItem: { category: primaryCategory, label: { displayName: name, languageCode: 'en' } } });
  }
  return items;
}
