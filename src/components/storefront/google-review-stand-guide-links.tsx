import Link from "next/link";
import { googleReviewStandGuides } from "@/lib/google-review-stand-guides";
import { businessGuides, businessGuideHref, guidesForStand } from "@/data/business-guides";

/** How-to guides first; phones see only the 3 marked onStandPage, everything shows from tablet width up. */
export function GoogleReviewStandGuideLinks() {
  return (
    <nav aria-label="Google review setup and placement guides" className="mt-6">
      <p className="tr-body-sm">Find the right spot for your stand and set up the review link for your location.</p>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
        {businessGuides.filter((guide) => guide.category === "Google reviews").map((guide) => (
          <li key={guide.slug} className={guide.onStandPage ? undefined : "hidden sm:list-item"}>
            <Link href={businessGuideHref(guide)} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{guide.seoTitle}</Link>
          </li>
        ))}
        {googleReviewStandGuides.map(({ href, label }) => (
          <li key={href} className="hidden sm:list-item">
            <Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Guides written for one stand (Yelp, Facebook, Tripadvisor…), shown on that stand's product page. */
export function StandGuideLinks({ slug, standName }: { slug: string; standName: string }) {
  const guides = guidesForStand(slug);
  if (!guides.length) return null;
  return (
    <nav aria-label={`Guides for the ${standName}`} className="mt-6">
      <p className="tr-body-sm">Set up your page and learn the platform’s rules before you order.</p>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link href={businessGuideHref(guide)} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{guide.seoTitle}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
