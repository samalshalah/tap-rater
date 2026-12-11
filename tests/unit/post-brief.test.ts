import { describe, expect, it, vi } from 'vitest';
import { extractPage, pageImages, pickPages, robotsAllow, robotsRules, scanSite, sitemapLocs, structuredFacts } from '@/lib/post-brief/site-scan';
import { briefJson, closeCutOffJson, normalizeBrief, siteFacts, mergeBriefs, serviceName, getPostBrief, pagesForAi, requestPostBriefScan, runDuePostBriefScans, runPostBriefScan, savePostBriefChoices, verifyBrief, briefChoicesSchema, briefKey } from '@/lib/post-brief/brief';

const id = '0183c8fb-0000-4000-8000-000000000001';
const actor = { kind: 'customer' as const, email: 'owner@example.com' };
const html = (body: string, head = '') => `<html><head><title>Reform Dentistry</title>${head}</head><body>${body}</body></html>`;
const missingTable = Object.assign(new Error('relation does not exist'), { code: '42P01' });

describe('website reading', () => {
  it('follows robots.txt rules for all robots', () => {
    const rules = robotsRules('User-agent: Googlebot\nDisallow: /g\n\nUser-agent: *\nDisallow: /private\nDisallow: /*?add-to-cart\nSitemap: https://x.com/s.xml');
    expect(rules).toEqual(['/private', '/*?add-to-cart']);
    expect(robotsAllow('/private/a', rules)).toBe(false);
    expect(robotsAllow('/shop?add-to-cart=1', rules)).toBe(false);
    expect(robotsAllow('/g', rules)).toBe(true);
    expect(sitemapLocs('<urlset><url><loc>https://x.com/a</loc></url><url><loc><![CDATA[https://x.com/b?x=1&amp;y=2]]></loc></url></urlset>')).toEqual(['https://x.com/a', 'https://x.com/b?x=1&y=2']);
  });

  it('pulls products, services, FAQs and areas from schema markup', () => {
    const facts = structuredFacts(`<script type="application/ld+json">${JSON.stringify({ '@graph': [
      { '@type': 'Dentist', areaServed: ['Fairfax', { '@type': 'City', name: 'Vienna' }] },
      { '@type': 'Product', name: 'Whitening kit', description: '<b>At-home</b> kit', offers: { price: '89.00', priceCurrency: 'USD' } },
      { '@type': 'Service', name: 'Dental implants', url: 'https://reform.example/implants' },
      { '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Do you take insurance?', acceptedAnswer: { text: 'Most PPO plans.' } }] },
    ] })}</script><script type="application/ld+json">{broken</script>`, 'https://reform.example/');
    expect(facts.products).toEqual([{ name: 'Whitening kit', description: 'At-home kit', url: 'https://reform.example/', price: '$89.00' }]);
    expect(facts.services[0]).toMatchObject({ name: 'Dental implants', url: 'https://reform.example/implants' });
    expect(facts.faqs).toEqual([{ question: 'Do you take insurance?', answer: 'Most PPO plans.' }]);
    expect(facts.areas).toEqual(['Fairfax', 'Vienna']);
  });

  it('keeps real photos and skips logos, icons, tiny and non-https images', () => {
    const images = pageImages(html('<img src="/img/office.jpg" alt="Our office"><img src="/logo.png"><img src="/team.jpg" width="80"><img src="http://x.com/a.jpg"><img data-src="/smile.webp" src="data:image/gif;base64,x"><img src="/icon.svg">', '<meta property="og:image" content="https://reform.example/share.jpg">'), 'https://reform.example/');
    expect(images.map((i) => i.url)).toEqual(['https://reform.example/share.jpg', 'https://reform.example/img/office.jpg', 'https://reform.example/smile.webp']);
    expect(images[1].alt).toBe('Our office');
  });

  it('reads headings and main text, not menus or scripts', () => {
    const page = extractPage(html('<nav>Menu Home</nav><main><h1>Implants &amp; crowns</h1><p>Same-day crowns in Fairfax.</p><script>x()</script></main><footer>©</footer>', '<meta name="description" content="Family dentist">'), 'https://reform.example/');
    expect(page).toMatchObject({ title: 'Reform Dentistry', description: 'Family dentist', headings: ['Implants & crowns'] });
    expect(page.text).toBe('Implants & crowns Same-day crowns in Fairfax.');
  });

  it('picks same-site pages, useful ones first, skipping carts, files, other sites and blocked paths', () => {
    const picked = pickPages(new URL('https://reform.example/'), [
      'https://www.reform.example/blog/2026/01/tips', 'https://reform.example/services/implants', 'https://reform.example/cart', 'https://other.example/services',
      'https://reform.example/brochure.pdf', 'https://reform.example/private/x', 'https://reform.example/about/', 'https://reform.example/about#team', 'https://reform.example/',
    ], ['/private'], 10);
    expect(picked).toEqual(['https://reform.example/about', 'https://reform.example/services/implants', 'https://www.reform.example/blog/2026/01/tips']);
  });

  it('scans the home page, sitemap and pages within the limits', async () => {
    const pages: Record<string, string> = {
      'https://reform.example/': html('<h1>Welcome</h1><a href="/contact">Contact</a>'),
      'https://reform.example/robots.txt': 'User-agent: *\nDisallow: /admin',
      'https://reform.example/sitemap.xml': '<urlset><url><loc>https://reform.example/services</loc></url><url><loc>https://reform.example/admin/x</loc></url></urlset>',
      'https://reform.example/services': html('<h1>Services</h1><img src="/chair.jpg" alt="Chair">'),
      'https://reform.example/contact': html('<h1>Contact</h1>'),
    };
    const fetcher = vi.fn(async (url: string) => pages[url] ? new Response(pages[url]) : new Response('missing', { status: 404 }));
    const scan = await scanSite('reform.example', fetcher as never);
    expect(scan.pages.map((p) => p.url)).toEqual(['https://reform.example/', 'https://reform.example/services', 'https://reform.example/contact']);
    expect(scan.images.map((i) => i.url)).toEqual(['https://reform.example/chair.jpg']);
    expect(fetcher.mock.calls.map((c) => c[0])).not.toContain('https://reform.example/admin/x');
    await expect(scanSite('http://localhost', fetcher as never)).rejects.toThrow(/can’t be read/);
  });
});

describe('brief checks', () => {
  const scan = { finalUrl: 'https://reform.example/', skipped: 0, images: [], pages: [extractPage(html('<main><h1>Implants</h1><p>Implants from $1,200. Serving Fairfax and Vienna.</p></main>'), 'https://reform.example/implants')] };
  it('drops invented prices, unknown links and cities that are not on the site', () => {
    const brief = verifyBrief({ summary: 'Dentist', services: [
      { name: 'Implants', description: '', url: 'https://reform.example/implants/', price: '$1200' },
      { name: 'implants', description: 'duplicate', url: '', price: '' },
      { name: 'Veneers', description: '', url: 'https://made-up.example/', price: '$499' },
    ], cities: ['Fairfax', 'Reston', 'Stafford'], keywords: ['implants in Fairfax'] }, scan, '11 Main St, Stafford, VA');
    expect(brief.services).toEqual([
      { name: 'Implants', description: '', url: 'https://reform.example/implants/', price: '$1200' },
      { name: 'Veneers', description: '', url: '', price: '' },
    ]);
    expect(brief.cities).toEqual(['Fairfax', 'Stafford']);
    expect(() => verifyBrief('not an object', scan, '')).toThrow(/wasn’t usable/);
  });

  it('keeps a price written on the page', () => {
    const brief = verifyBrief({ services: [{ name: 'Implants', url: 'https://reform.example/implants', price: '$1,200' }] }, scan, '');
    expect(brief.services[0]).toMatchObject({ url: 'https://reform.example/implants', price: '$1,200' });
  });

  it('accepts the shapes the AI really returns instead of rejecting the whole summary', () => {
    const messy = { summary: null, services: ['Grooming', { name: 'Nail trim', description: null, url: null, price: 25 }, { description: 'no name' }, null],
      products: Array.from({ length: 60 }, (_, i) => ({ title: `Shampoo ${i}` })), cities: [{ name: 'Stafford' }, 'Fairfax', 7], faqs: [{ question: 'Walk-ins?', answer: null }, 'bad'],
      tone: 'friendly', highlights: 'Family owned; Since 2010', keywords: null };
    const brief = verifyBrief(messy, scan, 'Stafford, VA');
    expect(brief.services).toEqual([{ name: 'Grooming', description: '', url: '', price: '' }, { name: 'Nail trim', description: '', url: '', price: '' }]);
    expect(brief.products).toHaveLength(40);
    expect(brief.cities).toEqual(['Stafford', 'Fairfax']);
    expect(brief.faqs).toEqual([{ question: 'Walk-ins?', answer: '' }]);
    expect(brief.highlights).toEqual(['Family owned', 'Since 2010']);
    expect(normalizeBrief('text')).toBe('text');
    expect(() => verifyBrief(null, scan, '')).toThrow(/wasn’t usable/);
  });

  it('keeps the complete part of a reply cut off at the length limit', () => {
    const cut = '{"summary":"Groomer","services":[{"name":"Bath","url":""},{"name":"Haircut","url":""},{"name":"Nai';
    expect(briefJson(cut)).toEqual({ summary: 'Groomer', services: [{ name: 'Bath', url: '' }, { name: 'Haircut', url: '' }] });
    expect(closeCutOffJson('{"a":"}')).toBeNull();
    expect(briefJson('{"summary":"has \\"quote\\" }"}')).toEqual({ summary: 'has "quote" }' });
  });

  it('reads the AI JSON even inside a code fence, and keeps the page list within budget', () => {
    expect(briefJson('```json\n{"summary":"x"}\n```')).toEqual({ summary: 'x' });
    expect(briefJson({ summary: 'y' })).toEqual({ summary: 'y' });
    expect(briefJson('no json')).toBeNull();
    const many = Array.from({ length: 80 }, (_, i) => ({ ...scan.pages[0], url: `https://reform.example/p${i}` }));
    expect(pagesForAi(many, 3000).length).toBeLessThan(80);
    expect(pagesForAi(many, 10).length).toBe(1);
  });
});

describe('site markup first', () => {
  const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
  const page = (url: string, data: unknown) => extractPage(html(ld(data)), url);
  const scan = { finalUrl: 'https://jb.example/', skipped: 0, images: [], pages: [
    page('https://jb.example/', { '@graph': [
      { '@type': 'PetGrooming', areaServed: ['Winchester, VA', 'Front Royal, VA', 'winchester, va'] },
      { '@type': 'Service', name: 'Bath Service', url: 'https://jb.example/bath/' },
      { '@type': 'Service', name: 'Dog Grooming in Winchester, VA', url: 'https://jb.example/grooming/', description: 'Full groom.' },
    ] }),
    page('https://jb.example/bath/', { '@graph': [
      { '@type': 'Service', name: 'Pet Bath Services in Winchester, VA', url: 'https://jb.example/bath/', description: 'Quick clean-up.' },
      { '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Can I book online?', acceptedAnswer: { text: 'Yes.' } }] },
    ] }),
  ] };

  it('builds services, FAQs and areas from the site tags, one per page link', () => {
    expect(serviceName('Dog Grooming in Winchester, VA')).toBe('Dog Grooming');
    expect(serviceName('A La Carte')).toBe('A La Carte');
    const facts = siteFacts(scan);
    expect(facts.services).toEqual([
      { name: 'Bath Service', description: 'Quick clean-up.', url: 'https://jb.example/bath/', price: '' },
      { name: 'Dog Grooming', description: 'Full groom.', url: 'https://jb.example/grooming/', price: '' },
    ]);
    expect(facts.cities).toEqual(['Winchester, VA', 'Front Royal, VA']);
    expect(facts.faqs).toEqual([{ question: 'Can I book online?', answer: 'Yes.' }]);
  });

  it('adds only new AI items, and makes keywords when the AI has none', () => {
    const facts = siteFacts(scan);
    const merged = mergeBriefs(facts, { ...facts, summary: 'Groomer', services: [{ name: 'Dog grooming', description: '', url: '', price: '' }, { name: 'Nail trims', description: '', url: '', price: '' }], keywords: [] , cities: [], faqs: [] });
    expect(merged.services.map((s) => s.name)).toEqual(['Bath Service', 'Dog Grooming', 'Nail trims']);
    expect(merged.summary).toBe('Groomer');
    expect(merged.keywords).toEqual(['bath service in Winchester', 'dog grooming in Winchester', 'nail trims in Winchester']);
    expect(mergeBriefs(facts, null)).toMatchObject({ services: facts.services, faqs: facts.faqs });
    const more = mergeBriefs({ ...facts, summary: 'From the site.' }, { ...facts, summary: '', cities: ['Winchester', 'Stephens City'], keywords: ['dog grooming near me', 'dog grooming in Winchester', 'Dog grooming in Winchester'] });
    expect(more.summary).toBe('From the site.');
    expect(more.cities).toEqual(['Winchester, VA', 'Front Royal, VA', 'Stephens City']);
    expect(more.keywords).toEqual(['dog grooming in Winchester']);
  });

  it('drops junk names and reads lists sent as JSON text', () => {
    expect(normalizeBrief({ services: [{ name: ':[{' }, { name: '"' }, 'Grooming'], cities: '["Winchester", "Front Royal"]', keywords: [']', 'dog grooming'] }))
      .toMatchObject({ services: [{ name: 'Grooming' }], cities: ['Winchester', 'Front Royal'], keywords: ['dog grooming'] });
    expect(normalizeBrief({ services: ':[{ broken' })).toMatchObject({ services: [] });
  });
});

describe('saving and scanning', () => {
  const location = { id, customer_id: 'c1', business_name: 'Reform Dentistry', address: 'Fairfax, VA', website_url: 'https://reform.example', observed: { name: 'Reform Dentistry', services: 'Implants\nCrowns' }, keywords: ['dentist fairfax'] };
  const fetcher = vi.fn(async (url: string) => url.endsWith('/') ? new Response(html('<main><h1>Implants</h1><p>Serving Fairfax.</p></main>')) : new Response('', { status: 404 }));

  it('a scan reads the site, uses one AI unit, verifies and saves', async () => {
    const sql = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: true }]).mockResolvedValue([]);
    const summarize = vi.fn().mockResolvedValue({ summary: 'Family dentist', services: [{ name: 'Implants', url: 'https://reform.example/' }], cities: ['Fairfax', 'Paris'] });
    expect(await runPostBriefScan(id, sql as never, { fetcher: fetcher as never, summarize })).toEqual({ scanned: true, pagesRead: 1, services: 1, products: 0 });
    expect(summarize.mock.calls[0][0]).toMatchObject({ businessName: 'Reform Dentistry', services: ['Implants', 'Crowns'], keywords: ['dentist fairfax'] });
    expect(summarize.mock.calls[0][1]).toEqual({ businessId: id, customerId: 'c1', service: 'profile_fix' });
    const save = sql.mock.calls[3];
    expect(save[0].join('?')).toContain("scan_status='ready'");
    expect(JSON.parse(save.find((v: unknown) => typeof v === 'string' && v.includes('Family dentist')))).toMatchObject({ cities: ['Fairfax'] });
  });

  it('asks once more without JSON mode when the first answer is thin, and keeps the fuller one', async () => {
    const tagged = vi.fn(async (url: string) => url.endsWith('/') ? new Response(html(`<p>Dog grooming in Arlington.</p><script type="application/ld+json">${JSON.stringify({ '@type': 'Service', name: 'Dog Grooming', url: 'https://reform.example/grooming' })}</script>`)) : new Response('', { status: 404 }));
    const full = { summary: 'A groomer.', tone: 'friendly', keywords: ['dog grooming in Arlington'], services: [], products: [], cities: [], faqs: [], highlights: [] };
    const summarize = vi.fn().mockResolvedValueOnce({ services: [] }).mockResolvedValueOnce(full);
    const sql = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: true }]).mockResolvedValue([]);
    await runPostBriefScan(id, sql as never, { fetcher: tagged as never, summarize });
    expect(summarize.mock.calls.map((call) => call[3])).toEqual([{ jsonMode: true }, { jsonMode: false }]);
    expect(JSON.parse(sql.mock.calls[3][2] as string)).toMatchObject({ summary: 'A groomer.', tone: 'friendly' });
    const once = vi.fn().mockResolvedValue(full);
    const sql2 = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: true }]).mockResolvedValue([]);
    await runPostBriefScan(id, sql2 as never, { fetcher: tagged as never, summarize: once });
    expect(once).toHaveBeenCalledTimes(1);
  });

  it('saves the site tags when the AI answer is unusable, and fails only when nothing was found', async () => {
    const tagged = vi.fn(async (url: string) => url.endsWith('/') ? new Response(html(`<script type="application/ld+json">${JSON.stringify({ '@type': 'Service', name: 'Dog Grooming', url: 'https://reform.example/grooming' })}</script>`)) : new Response('', { status: 404 }));
    const sql = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: true }]).mockResolvedValue([]);
    expect(await runPostBriefScan(id, sql as never, { fetcher: tagged as never, summarize: vi.fn().mockResolvedValue('garbage') })).toMatchObject({ scanned: true, services: 1 });
    expect(sql.mock.calls[3][0].join('?')).toContain("scan_status='ready'");
    const empty = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: true }]).mockResolvedValue([]);
    await expect(runPostBriefScan(id, empty as never, { fetcher: fetcher as never, summarize: vi.fn().mockRejectedValue(new Error('AI down')) })).rejects.toThrow(/couldn’t be summarized/);
    expect(empty.mock.calls[3][0].join('?')).toContain("scan_status='failed'");
  });

  it('a scan already running, or no AI allowance left, is refused and recorded', async () => {
    const running = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([]);
    await expect(runPostBriefScan(id, running as never, { fetcher: fetcher as never })).rejects.toThrow(/already running/);
    const noAllowance = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ business_id: id }]).mockResolvedValueOnce([{ allowed: false }]).mockResolvedValue([]);
    const summarize = vi.fn();
    await expect(runPostBriefScan(id, noAllowance as never, { fetcher: fetcher as never, summarize })).rejects.toThrow(/allowance is used up/);
    expect(summarize).not.toHaveBeenCalled();
    expect(noAllowance.mock.calls[3][0].join('?')).toContain("scan_status='failed'");
  });

  it('a client rescan waits 10 minutes and needs a website', async () => {
    const recent = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ scanned_at: new Date().toISOString() }]);
    await expect(requestPostBriefScan(actor, id, recent as never)).rejects.toThrow(/10 minutes/);
    const noSite = vi.fn().mockResolvedValueOnce([{ ...location, website_url: '' }]);
    await expect(requestPostBriefScan(actor, id, noSite as never)).rejects.toThrow(/Add the website/);
    const other = vi.fn().mockResolvedValueOnce([]);
    await expect(requestPostBriefScan(actor, id, other as never)).rejects.toThrow(/unavailable/);
  });

  it('saves the client choices with a version check and never sends another account', async () => {
    const choices = briefChoicesSchema.parse({ hidden: [briefKey('service', ' Veneers ')], offers: [{ title: '$50 off cleaning', startsOn: '2026-12-15' }] });
    expect(choices.hidden).toEqual(['service:veneers']);
    const sql = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([{ version: 3 }]);
    expect(await savePostBriefChoices(actor, id, 2, choices, sql as never)).toEqual({ saved: true, version: 3 });
    expect(sql.mock.calls[0].slice(1)).toContain('owner@example.com');
    expect(sql.mock.calls[1][0].join('?')).toContain('version=');
    const stale = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([]);
    await expect(savePostBriefChoices(actor, id, 2, choices, stale as never)).rejects.toThrow(/another window/);
    expect(briefChoicesSchema.safeParse({ offers: [{ title: 'x', url: 'http://insecure.example' }] }).success).toBe(false);
  });

  it('shows an empty brief before the first scan and works before the table exists', async () => {
    const none = vi.fn().mockResolvedValueOnce([location]).mockResolvedValueOnce([]);
    expect(await getPostBrief(actor, id, none as never)).toMatchObject({ available: true, status: 'never', version: 0, website: 'https://reform.example', googleServices: ['Implants', 'Crowns'], keywords: ['dentist fairfax'] });
    const missing = vi.fn().mockResolvedValueOnce([location]).mockRejectedValueOnce(missingTable);
    expect(await getPostBrief(actor, id, missing as never)).toMatchObject({ available: false });
    expect(await runDuePostBriefScans(vi.fn().mockRejectedValue(missingTable) as never)).toEqual({ skipped: 'tables_missing', scanned: 0, failed: 0 });
  });
});
