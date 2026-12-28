import type { Metadata } from "next";
import Link from "next/link";
import { FaqList } from "@/components/storefront/faq-list";
import { PageHero, SectionShell } from "@/components/storefront/section";
import { moreFaqGroups } from "@/data/homepage-faqs";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import { getFaqContent, orderedEnabledFaqs } from "@/lib/website-content";

export const metadata: Metadata = {
  title: "NFC & QR Stand FAQs",
  description: "Answers about NFC and QR stands: how tapping works, which phones work, setup, logos, links, ordering and delivery.",
  alternates: {
    canonical: "/faqs"
  }
};

export default async function FaqsPage() {
  const content = await getFaqContent();
  const faqs = orderedEnabledFaqs(content);

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "FAQs", href: "/faqs" }])} />
      <PageHero
        eyebrow="Support"
        title="Tap Rater FAQs"
        body="Practical answers about Tap Rater stands, QR and NFC setup, custom designs, and ordering."
      />
      <SectionShell tone="soft">
        <div className="tr-container">
          <FaqList faqs={faqs} className="mx-auto grid max-w-4xl gap-3" />
          {moreFaqGroups.map(({ heading, faqs: items }) => (
            <div key={heading} className="mx-auto mt-8 max-w-4xl">
              <h2 className="mb-3 text-lg font-semibold text-ink">{heading}</h2>
              <FaqList faqs={items} className="grid gap-3" />
            </div>
          ))}
          <nav aria-label="Explore stands by purpose" className="mx-auto mt-7 flex max-w-4xl flex-wrap gap-5 text-sm font-semibold text-brand underline underline-offset-4">
            <Link href="/product/google-review-stand">Tap Rater Review Stand for Google Reviews</Link>
            <Link href="/product/yelp-review-stand">Yelp Review Stand</Link>
            <Link href="/product/facebook-review-stand">Facebook Review Stand</Link>
            <Link href="/product/menu-and-order-stand">Menu and Order Stand</Link>
            <Link href="/product/instagram-follow-stand">Instagram Follow Stand</Link>
          </nav>
        </div>
      </SectionShell>
    </main>
  );
}
