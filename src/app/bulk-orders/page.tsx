import type { Metadata } from "next";
import Link from "next/link";
import { BulkOrderForm } from "@/components/forms/bulk-order-form";
import { FaqList } from "@/components/storefront/faq-list";
import { ProcessStepCard } from "@/components/storefront/process-step-card";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";

export const metadata: Metadata = {
  title: "Bulk Orders for Your Business",
  description: "Request Custom NFC Stands, Multi-Link pages or Google Reviews Management for your team or multiple locations.",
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
    <PageHero eyebrow="Bulk Orders" title="Bulk Orders for Your Business" body="One team or many locations. Tell us what you need and we’ll help you plan it." />
    <SectionShell tone="soft" spacing="compact"><div className="tr-container-narrow"><div className="tr-card p-5 md:p-8">
      <h2 className="text-2xl font-semibold mb-2">Tell us about your order</h2>
      <p className="text-sm text-muted mb-7">Custom NFC Stands, Multi-Link or Google Reviews Management.</p>
      <BulkOrderForm />
    </div></div></SectionShell>
    <SectionShell spacing="compact">
      <div className="tr-container">
        <SectionHeader align="left" title="How bulk orders work" body="Ordering for several counters or locations follows the same approval steps as a single stand, planned together." />
        <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], index) => <ProcessStepCard key={title} title={title} description={body} index={index} />)}
        </div>
        <p className="tr-body-sm mt-6">Ordering for one location? <Link href="/shop" className="font-semibold text-brand underline underline-offset-4">Shop custom NFC stands</Link>. Several links on one stand? <Link href="/multi-link/many-locations" className="font-semibold text-brand underline underline-offset-4">Set up Multi-Link for many locations</Link>.</p>
      </div>
    </SectionShell>
    <SectionShell tone="soft" spacing="compact">
      <div className="tr-container-narrow"><SectionHeader align="left" title="Bulk order questions" /><FaqList faqs={faqs} className="mt-7 grid gap-3" /></div>
    </SectionShell>
  </main>;
}
