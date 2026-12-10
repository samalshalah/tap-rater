import {findDirectory} from './directory-catalog';

/**
 * How a business gets onto each directory (checked 2026-12-08, see docs/directory-connections.md).
 * google: covered by the Google connection. approval: a direct connection is possible once the directory approves Tap Rater.
 * partner: only contracted partners can update it. claim: free listing the owner claims by hand.
 * provider: only listing companies (Yext, Uberall) can send details; there is no owner sign-up.
 */
export type DirectoryAccessKind = 'google'|'approval'|'partner'|'claim'|'provider';
export type DirectoryAccess = {kind:DirectoryAccessKind;url?:string;steps?:string};

const yp = 'https://www.yellowpages.com/claim-your-listing';
export const directoryAccess: Record<string, DirectoryAccess> = {
 // Covered by Google
 'google-business-profile': {kind:'google',steps:'Connected through your Google Business Profile.'},
 'gemini': {kind:'google',steps:'Gemini uses your Google Business Profile. Keep Google up to date.'},
 'waze': {kind:'google',steps:'Waze uses Google business data. Keep Google up to date.'},
 // Direct connection possible after approval; claim by hand until then
 'facebook': {kind:'approval',url:'https://www.facebook.com/pages/create',steps:'Create or claim your business Page. Use the same name, address, phone, hours and website as Google.'},
 'instagram': {kind:'approval',url:'https://www.instagram.com/',steps:'Switch to a professional account and link it to your Facebook Page. Keep its website, phone and hours current in the Instagram app: Instagram doesn’t let other apps change them.'},
 'meta-places-graph': {kind:'approval',url:'https://www.facebook.com/pages/create',steps:'Comes from your Facebook Page. Keep the Page’s address and hours correct.'},
 'apple-maps': {kind:'approval',url:'https://business.apple.com/',steps:'Sign in to Apple Business, search for your location, claim it and verify it.'},
 'siri': {kind:'approval',url:'https://business.apple.com/',steps:'Siri uses Apple Maps. Claim your location in Apple Business.'},
 // Bing's listings API is only for agencies managing 10,000+ listings, so owners claim it (free, imports from Google)
 'bing-places': {kind:'claim',url:'https://www.bing.com/forbusiness',steps:'Sign in to Bing Places and import your Google Business Profile. It copies your details to Bing.'},
 // Partners only
 'foursquare': {kind:'partner',url:'https://foursquare.com/',steps:'Search for your business and ask to claim it. Foursquare approves owners. Snapchat, TikTok and Mapbox use Foursquare’s data.'},
 'doordash': {kind:'partner',url:'https://merchants.doordash.com/en-us',steps:'Only for businesses that take DoorDash orders. Hours are set in the DoorDash merchant account.'},
 'uber-eats': {kind:'partner',url:'https://merchants.ubereats.com/',steps:'Only for businesses that take Uber Eats orders. Hours are set in the Uber Eats merchant account.'},
 'postmates': {kind:'partner',url:'https://merchants.ubereats.com/',steps:'Postmates is part of Uber Eats. Manage it in the Uber Eats merchant account.'},
 'instacart': {kind:'partner',steps:'Only for stores that sell on Instacart. Hours come from the Instacart retailer account.'},
 // Free listings the owner claims
 'yelp': {kind:'claim',url:'https://biz.yelp.com/',steps:'Search for your business, choose Claim, and verify by phone or email. Never ask customers for Yelp reviews.'},
 'nextdoor': {kind:'claim',url:'https://business.nextdoor.com/',steps:'Claim your free business page. One account can manage up to 10 pages.'},
 'bbb': {kind:'claim',url:'https://www.bbb.org/get-listed/business',steps:'Fill in the free profile form. BBB may call to verify. Accreditation is optional and paid.'},
 'tripadvisor': {kind:'claim',url:'https://www.tripadvisor.com/Owners',steps:'Search for your business and claim it. Best for restaurants, attractions and hotels.'},
 'mapquest': {kind:'claim',url:'https://www.mapquest.com/',steps:'Search for your business, open it and choose “Own this business?”. Use “See a problem?” to report wrong details.'},
 'yp-com': {kind:'claim',url:yp,steps:'Claim your free listing. It also covers Superpages and DexKnows. The free listing is enough; paid ads are optional.'},
 'superpages': {kind:'claim',url:yp,steps:'Managed through Yellow Pages. Claim once on YP.com.'},
 'dexknows': {kind:'claim',url:yp,steps:'Managed through Yellow Pages. Claim once on YP.com.'},
 'yahoo': {kind:'claim',url:'https://local.yahoo.com/',steps:'Search for your business and follow the link to add or update it.'},
 'here': {kind:'claim',url:'https://mapcreator.here.com/',steps:'Sign in to HERE Map Creator, find your business, then edit or add it. Changes can take weeks.'},
 'tomtom': {kind:'claim',url:'https://www.tomtom.com/mapshare/tools/',steps:'Report a new or changed place with TomTom MapShare. Changes can take weeks.'},
 'mapbox': {kind:'claim',url:'https://labs.mapbox.com/contribute/',steps:'Suggest the missing or wrong place in Mapbox Contribute. Mapbox mostly uses Foursquare data, so fix Foursquare too.'},
 'snapchat': {kind:'claim',url:'https://foursquare.com/',steps:'Snap Map uses Foursquare data. Claim and correct your Foursquare listing.'},
 'american-express': {kind:'claim',url:'https://www.americanexpress.com/us/merchant/map-faqs.html',steps:'If you accept Amex, sign in to your Amex merchant account and opt in to the Shop Small Map.'},
 'dun-bradstreet': {kind:'claim',url:'https://www.dnb.com/en-us/smb/duns/duns-manager.html',steps:'An owner or officer verifies their identity, then requests updates. Free; D&B reviews each change.'},
 'hotfrog': {kind:'claim',url:'https://www.hotfrog.com/',steps:'Add or claim your business. Choose the free listing when offered an upgrade.'},
 'cylex': {kind:'claim',url:'https://www.cylex.us.com/',steps:'Search for your business. If it isn’t there, choose “Add company”.'},
 'brownbook-net': {kind:'claim',url:'https://www.brownbook.net/',steps:'Create a free account, then add or claim your business.'},
 'chamberofcommerce-com': {kind:'claim',url:'https://www.chamberofcommerce.com/',steps:'Add or claim your free basic listing. Paid plans are optional.'},
 'merchantcircle': {kind:'claim',url:'https://www.merchantcircle.com/',steps:'Sign up with the free plan, verify your account, then check your listing.'},
 'ezlocal': {kind:'claim',url:'https://ezlocal.com/',steps:'Search for your business and claim the free listing.'},
 'golocal247': {kind:'claim',url:'https://www.golocal247.com/',steps:'Choose “Get Listed Today”. Moderators review new listings, usually within a day.'},
 'showmelocal': {kind:'claim',url:'https://www.showmelocal.com/',steps:'Add or claim your free basic listing.'},
 'citysquares': {kind:'claim',url:'https://citysquares.com/',steps:'Search for your business and claim it, or add it if it’s missing.'},
 'opendi': {kind:'claim',url:'https://www.opendi.us/',steps:'Create a free listing; moderators review it. Existing listings can be edited but not claimed.'},
 'ibegin': {kind:'claim',url:'https://www.ibegin.com/',steps:'Add your business. iBegin verifies it by phone.'},
 'n49': {kind:'claim',url:'https://www.n49.com/',steps:'Claim your free listing. Mostly used in Canada.'},
 'my-local-services': {kind:'claim',url:'https://www.mylocalservices.com/',steps:'Add your business details. Mostly used in the UK.'},
 // Listing companies only
 'amazon-alexa': {kind:'provider',steps:'Alexa also uses Yelp, so a correct Yelp listing helps.'},
 'tiktok': {kind:'provider',steps:'TikTok uses Foursquare data, so a correct Foursquare listing helps.'},
};
for (const id of ['8coupons','aroundme','dola','elocal','find-open','firmania','hours-com','iglobal','mapstr','money-mailer','navmii','soleo','spalocal','tupalo','uber','uscity-net','where-to','yellowpagesdirectory','ziplocalonline']) directoryAccess[id] ??= {kind:'provider'};

export const providerNote = 'Needs a listings provider such as Yext or Uberall. There’s no owner sign-up.';
export function accessFor(directory: string): DirectoryAccess | undefined {
 const id = findDirectory(directory)?.id;
 return id ? directoryAccess[id] : undefined;
}
