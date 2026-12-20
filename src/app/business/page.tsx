import type { Metadata } from "next";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { ResponsiveUpload } from "@/components/storefront/responsive-upload";
import { getBusinessUseImagePosition } from "@/lib/storefront-visuals";
import { ArrowUpRight } from "lucide-react";
import styles from "@/components/storefront/business-pages.module.css";
import { getPublicBusinessUses } from "@/lib/admin-business-uses";
import Link from "next/link";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, JsonLd } from "@/lib/seo";
import { lockedBusinessUses } from "@/lib/catalog-architecture";
import { googleReviewStandGuides } from "@/lib/google-review-stand-guides";
import { FaqList } from "@/components/storefront/faq-list";

export const metadata: Metadata = {
  title: "Shop NFC Stands by Business",
  description:
    "Shop Tap Rater NFC and QR tabletop stands by business use: restaurants, dealerships, healthcare, beauty, hospitality, retail, real estate, events, and more.",
  alternates: { canonical: "/business" }
};

// Plain card text for the original catalog descriptions. Text edited in Admin is shown as written.
const defaultDescriptions = new Map(lockedBusinessUses.map((useCase) => [useCase.slug, useCase.description]));
const cardCopy: Record<string, string> = {
  automotive: "Review, service and contact stands for dealerships and repair shops.",
  "restaurant-food": "Menu, ordering and review stands for restaurants, cafés and food trucks.",
  "hotel-travel": "Review and guest information stands for hotels, rentals and travel desks.",
  "healthcare-dental": "Review, booking and patient resource stands for medical and dental offices.",
  "home-services": "Review and contact stands for contractors and home service teams.",
  legal: "Review and contact stands for law firm reception desks.",
  "real-estate": "Review, listing and contact stands for agents, open houses and offices.",
  "beauty-salon-wellness": "Booking, review and social stands for salons, spas and wellness studios.",
  "retail-local-business": "Review, social and website stands for shops and local businesses."
};

function cardText(useCase: { slug: string; shortDescription?: string; description?: string }) {
  if (useCase.shortDescription) return useCase.shortDescription;
  const usesDefault = !useCase.description || useCase.description === defaultDescriptions.get(useCase.slug);
  return (usesDefault && cardCopy[useCase.slug]) || useCase.description;
}

const hubFaqs = [
  { question: "Which stand should I choose for my business?", answer: "Start with what you want customers to do: leave a review, follow you, book a visit, see your menu or open your website. Pick your business above to see the stands that fit it, or shop all stands." },
  { question: "What comes on every stand?", answer: "Every stand is a 6.5 × 4.25 inch acrylic display with your logo, business name, an NFC tap area and a printed QR code. You see your artwork before you pay. Each stand is $39, and U.S. shipping is $6.99, free on 3 or more stands." },
  { question: "Can I use stands at several locations?", answer: "Yes. Each stand opens its own link, so every location can have its own review page or booking page. Order one stand per counter or location, or use Bulk Orders for a larger order." },
  { question: "Can one stand open more than one link?", answer: "A stand opens one link. Add Multi-Link for $9.99 a month to open a page with up to 20 links that you can change anytime." }
];

export default async function SolutionsPage() {
  const businessUses = await getPublicBusinessUses();
  const visibleBusinessUses = businessUses;

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Shop by business", href: "/business" }])} />
      <JsonLd data={itemListJsonLd("Shop NFC Stands by Business", "/business", visibleBusinessUses.map((useCase) => ({ name: useCase.title, href: `/business/${useCase.slug}` })))} />
      <PageHero
        eyebrow="Shop by business"
        title="Shop NFC stands by business."
        body="From restaurant tables to reception desks, find a stand that helps customers reach your reviews, menus, booking pages, and more. Choose your business to get started."
        cta={{ href: "#businesses", label: "Find your business" }}
        image={{
          src: visibleBusinessUses[0]?.bannerImageUrl || visibleBusinessUses[0]?.imageUrl || "/uploads/use-cases/restaurants-cafes.webp",
          alt: visibleBusinessUses[0]?.title || "Tap Rater business use",
          fit: "cover", priority: true
        }}
      />

      <SectionShell tone="soft">
        <div className="tr-container scroll-mt-28" id="businesses">
          <SectionHeader
            eyebrow="Shop by business"
            title="Where will your stand go?"
            body="Explore products for your setting, then choose the destination and design that work for you."
          />
          <div className={styles.collection}>
            {visibleBusinessUses.map((useCase) => {
              const src = useCase.bannerImageUrl || useCase.imageUrl || "/uploads/products/no-photo-available.png";
              return <Link key={useCase.slug} href={`/business/${useCase.slug}`} className={styles.card}>
                <ResponsiveUpload src={src} alt={useCase.title} sizes="(min-width: 1440px) 419px, (min-width: 1024px) calc((100vw - 136px) / 3), calc((100vw - 44px) / 2)" fallbackWidth={640} style={{ objectPosition: getBusinessUseImagePosition(src) }} />
                <div className={styles.cardCopy}><h2 className={styles.cardTitle}>{useCase.title}<ArrowUpRight size={20} aria-hidden="true" /></h2><p>{cardText(useCase)}</p></div>
              </Link>;
            })}
          </div>
          <div className="mt-10 flex flex-col justify-between gap-4 rounded-xl border border-line bg-white p-6 sm:flex-row sm:items-center"><div><h2 className="text-xl font-semibold">Don’t see your business?</h2><p className="mt-2 text-sm text-muted">Choose by what customers should do: <Link href="/category/reviews" className="font-semibold text-brand underline underline-offset-4">leave a review</Link>, <Link href="/category/social-media" className="font-semibold text-brand underline underline-offset-4">follow you</Link>, <Link href="/category/appointments" className="font-semibold text-brand underline underline-offset-4">book a visit</Link> or <Link href="/category/website-link-stands" className="font-semibold text-brand underline underline-offset-4">open your links</Link>.</p></div><Link href="/shop" className="tr-editorial-link shrink-0">Shop all stands →</Link></div>
        </div>
      </SectionShell>
      <SectionShell spacing="compact">
        <div className="tr-container-narrow">
          <h2 className="tr-section-title">Looking for a stand for Google reviews?</h2>
          <p className="tr-body mt-4">For a restaurant checkout, reception desk, or service counter, the <Link href="/product/google-review-stand" className="font-semibold text-brand underline underline-offset-4">review stand for Google Reviews</Link> connects visitors to your business’s review form. Every custom stand includes NFC, your logo, business name, and a printed QR code.</p>
          <p className="tr-body mt-4">During stand setup, search for your business location or paste its Google review link. You can check the destination before ordering.</p>
          <nav aria-label="Google review stands by business" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-brand underline underline-offset-4">
            {googleReviewStandGuides.map((guide) => <Link key={guide.href} href={guide.href}>{guide.label}</Link>)}
          </nav>
          <Link href="/product/google-review-stand" className="tr-button-primary mt-6">Shop the Google review stand</Link>
        </div>
      </SectionShell>
      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow">
          <JsonLd data={faqJsonLd(hubFaqs)} />
          <h2 className="tr-section-title">Questions before choosing your stand</h2>
          <FaqList faqs={hubFaqs} className="mt-7 grid gap-3" />
        </div>
      </SectionShell>
    </main>
  );
}
