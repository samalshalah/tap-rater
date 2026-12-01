// Directories whose listing pages Google indexes, keyed by catalog id. Apps, car GPS, voice assistants and
// data aggregators have no public listing pages, so search can't check them.
export const scanDomains: Record<string, readonly string[]> = {
  'yelp': ['yelp.com'], 'facebook': ['facebook.com'], 'bbb': ['bbb.org'], 'yp-com': ['yellowpages.com'],
  'superpages': ['superpages.com'], 'dexknows': ['dexknows.com'], 'mapquest': ['mapquest.com'], 'foursquare': ['foursquare.com'],
  'tripadvisor': ['tripadvisor.com'], 'nextdoor': ['nextdoor.com'], 'merchantcircle': ['merchantcircle.com'], 'hotfrog': ['hotfrog.com'],
  'brownbook-net': ['brownbook.net'], 'chamberofcommerce-com': ['chamberofcommerce.com'], 'citysquares': ['citysquares.com'],
  'cylex': ['cylex.us.com', 'cylex-usa.com'], 'ezlocal': ['ezlocal.com'], 'elocal': ['elocal.com'], 'n49': ['n49.com'],
  'showmelocal': ['showmelocal.com'], 'golocal247': ['golocal247.com'], 'ibegin': ['ibegin.com'], 'tupalo': ['tupalo.net', 'tupalo.com'],
  'opendi': ['opendi.us'], 'find-open': ['find-open.com'], 'uscity-net': ['uscity.net'], 'yellowpagesdirectory': ['yellowpagesdirectory.com'],
  'ziplocalonline': ['ziplocal.com'], 'hours-com': ['hours.com'], 'doordash': ['doordash.com'], 'uber-eats': ['ubereats.com'],
  'postmates': ['postmates.com'], 'instacart': ['instacart.com'], 'instagram': ['instagram.com'], 'tiktok': ['tiktok.com'],
  'apple-maps': ['maps.apple.com'], 'waze': ['waze.com'], 'yahoo': ['local.yahoo.com'], 'my-local-services': ['mylocalservices.com'],
  'dun-bradstreet': ['dnb.com'], '8coupons': ['8coupons.com'], 'tellows': ['tellows.com'],
};

/** Catalog id of the directory a web address belongs to, if any. */
export function directoryForDomain(domain: string) {
  const host = domain.toLowerCase().replace(/^www\./, '');
  return Object.entries(scanDomains).find(([, domains]) => domains.some((d) => host === d || host.endsWith('.' + d)))?.[0];
}
