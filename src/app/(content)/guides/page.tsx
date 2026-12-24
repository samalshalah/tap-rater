import type { Metadata } from "next";
import Link from "next/link";
import { businessGuides, businessGuideHref, guideCategoryOrder, type GuideCategory } from "@/data/business-guides";
import { PageHero, SectionShell } from "@/components/storefront/section";
import { ResponsiveUpload } from "@/components/storefront/responsive-upload";
import { googleReviewStandGuides } from "@/lib/google-review-stand-guides";
import { absoluteUrl, breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import styles from "./guides.module.css";

export const metadata: Metadata = {
  title: "Review and Social Media Guides for Businesses",
  description: "Practical guides to Google, Yelp, Facebook, Tripadvisor and Trustpilot reviews, each platform’s rules, Instagram QR codes, and choosing a custom NFC stand.",
  alternates: { canonical: "/guides" },
  openGraph: { title: "Review and Social Media Guides for Businesses", description: "Set up your links, invite honest feedback, and help customers find your social profiles.", url: "/guides", type: "website", images: [businessGuides[0].image] }
};

const categoryHeadings: Record<GuideCategory, string> = {
  "Google reviews": "Google reviews",
  Yelp: "Yelp",
  Facebook: "Facebook",
  Tripadvisor: "Tripadvisor",
  Trustpilot: "Trustpilot",
  Instagram: "Instagram",
  "Choosing a stand": "Choosing review sites and stands"
};

export default function GuidesPage() {
  return <main className="tr-public-shell text-ink">
    <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Business guides", href: "/guides" }])} />
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Tap Rater business guides", url: absoluteUrl("/guides"), mainEntity: { "@type": "ItemList", itemListElement: businessGuides.map((guide, i) => ({ "@type": "ListItem", position: i + 1, name: guide.title, url: absoluteUrl(businessGuideHref(guide)) })) } }} />
    <PageHero eyebrow="Tap Rater guides" title="Guides to reviews, QR codes and social media" body="Practical help with Google, Yelp, Facebook, Tripadvisor and Trustpilot reviews, social follows, and the links behind your custom stand." image={{ src: businessGuides[0].image, alt: businessGuides[0].imageAlt, fit: "contain", priority: true }} />
    <SectionShell spacing="compact">
      <div className="tr-container">
        {guideCategoryOrder.map((category) => ({ category, guides: businessGuides.filter((guide) => guide.category === category) })).filter(({ guides }) => guides.length).map(({ category, guides }) => <section key={category} className={styles.categoryGroup} aria-label={`${category} guides`}>
        <h2 className="tr-section-title">{categoryHeadings[category]}</h2>
        <div className={styles.guideGrid}>
          {guides.map((guide) => <article key={guide.slug} className={styles.guideCard}>
            <Link href={businessGuideHref(guide)} className={styles.cardImage} aria-label={guide.title}>
              <ResponsiveUpload src={guide.image} alt={guide.imageAlt} fallbackWidth={640} sizes="(min-width: 1024px) 640px, 85vw" className="object-contain" />
            </Link>
            <div className={styles.cardCopy}>
              <h3><Link href={businessGuideHref(guide)}>{guide.title}</Link></h3>
              <p>{guide.description}</p>
              <Link href={businessGuideHref(guide)} className="tr-button-outline mt-5">Read guide</Link>
            </div>
          </article>)}
        </div>
        </section>)}
      </div>
    </SectionShell>
    <SectionShell tone="soft" spacing="compact">
      <div className="tr-container">
        <h2 className="tr-section-title">Choosing and placing your stand</h2>
        <ul className={styles.placementLinks}>
          <li><Link href="/nfc-vs-qr-google-review-stand">NFC and QR: how tap and scan work together</Link></li>
          {googleReviewStandGuides.map((guide) => <li key={guide.href}><Link href={guide.href}>{guide.label}</Link></li>)}
        </ul>
      </div>
    </SectionShell>
  </main>;
}
