import type { Metadata } from "next";
import { BulkOrderForm } from "@/components/forms/bulk-order-form";
import { PageHero, SectionShell } from "@/components/storefront/section";

export const metadata: Metadata = {
  title: "Bulk Orders for Your Business",
  description: "Request Custom NFC Stands, Multi-Link pages or Google Reviews Management for your team or multiple locations.",
  alternates: { canonical: "/bulk-orders" }
};
export default function BulkOrdersPage() {
  return <main className="tr-public-shell text-ink">
    <PageHero eyebrow="Bulk Orders" title="Bulk Orders for Your Business" body="One team or many locations. Tell us what you need and we’ll help you plan it." />
    <SectionShell tone="soft" spacing="compact"><div className="tr-container-narrow"><div className="tr-card p-5 md:p-8">
      <h2 className="text-2xl font-semibold mb-2">Tell us about your order</h2>
      <p className="text-sm text-muted mb-7">Custom NFC Stands, Multi-Link or Google Reviews Management.</p>
      <BulkOrderForm />
    </div></div></SectionShell>
  </main>;
}
