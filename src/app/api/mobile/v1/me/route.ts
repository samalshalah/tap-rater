import { getCustomerExperience } from "@/lib/customer-experience";
import { mobileFailure, mobileJson, postsAvailable, requireMobileCustomer } from "@/lib/mobile-api";

/** Who is signed in, their locations, and which parts of Tap Rater their account has. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  try {
    const [{ portal, service, stands, multilink, unavailable }, posts] = await Promise.all([
      getCustomerExperience(auth.session.email),
      postsAvailable(auth.session.email)
    ]);
    return mobileJson({
      email: auth.session.email,
      name: portal.customer?.name ?? null,
      locations: portal.businesses.map((business) => ({
        id: business.id,
        name: business.businessName,
        address: business.address ?? null
      })),
      // The same gates as the website: Reviews and Posts need the Reviews package; "Needs you" follows the post agent release.
      features: { reviews: service, posts: service && posts, needs: posts, stands, multilink },
      // The Reviews package lookup failed: the app shows "try again" instead of "not on your plan".
      featuresUnavailable: unavailable
    });
  } catch (error) {
    return mobileFailure(error);
  }
}
