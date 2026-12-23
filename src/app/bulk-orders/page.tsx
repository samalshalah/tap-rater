import type { Metadata } from "next";
import Link from "next/link";
import { BulkOrderForm } from "@/components/forms/bulk-order-form";
import { FaqList } from "@/components/storefront/faq-list";
import { ProcessStepCard } from "@/components/storefront/process-step-card";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { breadcrumbJsonLd, faqJsonLd, JsonLd } from "@/lib/seo";

const title = "Bulk NFC Review Stands for Multiple Locations";
export const metadata: Metadata = {
  title,
  description: "Request a bulk quote for custom NFC and QR stands. Mix stand types, match each branch to its own link and review artwork before payment.",
  alternates: { canonical: "/bulk-orders" }
};

const steps = [
  ["Tell us what you need", "Share the products, quantities and number of locations. A rough estimate is fine."],
  ["Review the plan", "We confirm which stand and link each location needs, with pricing, shipping and timing before you pay."],
  ["Approve the artwork", "Each design shows your logo and the destination for that location, so every stand opens the right page."],
  ["Receive and test", "Stands arrive ready to use. Tap and scan each one at its counter to check the link."]
];

const faqs = [
  { question: "Can each location have its own review link?", answer: "Yes. Every stand is set up with the link you approve for it, so customers at each location reach that location’s own Google, Yelp or other review page." },
  { question: "Can I mix different stands in one order?", answer: "Yes. A bulk order can include review, social, menu and other stands, and Multi-Link pages for locations that need several links on one stand." },
  { question: "How long does a bulk order take?", answer: "A single custom stand usually arrives within 4–6 business days in the U.S. after payment and artwork approval. For larger orders we confirm timing with your plan." }
];

export default function BulkOrdersPage() {
  return <main className="tr-public-shell text-ink">
    <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: title, href: "/bulk-orders" }])} />
    <JsonLd data={faqJsonLd(faqs)} />
    <PageHero eyebrow="Bulk orders" title={title} body="Get a quote for custom stands with your logo, NFC and a printed QR code. Mix review, menu or social stands and choose a link for each counter." />
    <SectionShell tone="soft" spacing="compact"><div className="tr-container-narrow"><div className="tr-card p-5 md:p-8">
      <h2 className="text-2xl font-semibold mb-2">Tell us about your order</h2>
      <p className="text-sm text-muted mb-7">For example, two counters at each of three branches means six stands and three locations. Include any differences in artwork or delivery addresses in the notes.</p>
      <BulkOrderForm />
    </div></div></SectionShell>
    <SectionShell spacing="compact">
      <div className="tr-container">
        <SectionHeader align="left" title="How bulk orders work" body="Ordering for several counters or locations follows the same approval steps as a single stand, planned together." />
        <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], index) => <ProcessStepCard key={title} title={title} description={body} index={index} />)}
        </div>
        <h2 className="tr-section-title mt-8">Which link belongs on each stand?</h2>
        <p className="tr-body mt-4 max-w-3xl">For <Link href="/category/reviews" className="text-brand underline">NFC review stands</Link>, list the branch name, street address and destination together. Two desks at the same hotel can share a link. A second hotel needs its own listing. Use the <Link href="/google-review-link-generator" className="text-brand underline">Google review link generator</Link> to check each location.</p>
        <p className="tr-body mt-4 max-w-3xl">If guests need a menu, booking link and review page at the same counter, try the <Link href="/multi-link/demo" className="text-brand underline">interactive Multi-Link demo</Link>. You can <Link href="/multi-link/many-locations" className="text-brand underline">set up a separate page for each branch</Link>. Hosting carries a monthly fee per page.</p>
        <p className="tr-body-sm mt-6">Already know what you need? <Link href="/shop" className="font-semibold text-brand underline underline-offset-4">Shop custom NFC stands</Link>.</p>
      </div>
    </SectionShell>
    <SectionShell tone="soft" spacing="compact">
      <div className="tr-container-narrow"><SectionHeader align="left" title="Bulk order questions" /><FaqList faqs={faqs} className="mt-7 grid gap-3" /></div>
    </SectionShell>
  </main>;
}
