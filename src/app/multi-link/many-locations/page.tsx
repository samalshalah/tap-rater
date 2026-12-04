import type { Metadata } from "next";
import Link from "next/link";
import { ManyLocationsForm } from "@/components/forms/many-locations-form";
import { ProcessStepCard } from "@/components/storefront/process-step-card";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { formatPrice } from "@/lib/products";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";

export const metadata: Metadata = {
  title: "Multi-Link for many locations",
  description: "Have many locations? Tell us about them and Tap Rater will set up a Multi-Link page and stands for each one.",
  alternates: { canonical: "/multi-link/many-locations" },
};

const monthly = formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents);
const steps = [
  ["Send your locations", "List each location’s name and address, and the links you want customers there to see."],
  ["We build each page", `Every location gets its own Multi-Link page with up to ${hostedMultiLinkServiceAddon.maxLinks} links, starting with that location’s Google review link.`],
  ["Approve before paying", "You check each page, its links and the stand artwork before anything is charged."],
  ["Stands go to each counter", "Each stand opens its own location’s page, so customers never reach the wrong branch."]
];

export default async function ManyLocationsPage({ searchParams }: { searchParams?: Promise<{ business?: string }> }) {
  const params = await searchParams;
  const business = typeof params?.business === "string" ? params.business.slice(0, 160) : "";
  return (
    <main className="tr-public-shell text-ink">
      <PageHero
        eyebrow="Multi-Link"
        title="Many locations? We'll set them up for you"
        body="Tell us about your locations. We'll set up a page for each one, with its own Google review link and stands, and send you everything to approve before you pay."
      />
      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow">
          <div className="tr-card p-5 md:p-7">
            <ManyLocationsForm defaultBusiness={business} />
          </div>
        </div>
      </SectionShell>
      <SectionShell spacing="compact">
        <div className="tr-container">
          <SectionHeader align="left" title="How setup works for several locations" body={`Each location’s page is ${monthly}/month, plus its stand. You can change any page’s links later without reprinting the stand.`} />
          <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, body], index) => <ProcessStepCard key={title} title={title} description={body} index={index} />)}
          </div>
          <p className="tr-body-sm mt-6"><Link href="/multi-link/demo" className="font-semibold text-brand underline underline-offset-4">See a sample Multi-Link page</Link> or read <Link href="/multi-link" className="font-semibold text-brand underline underline-offset-4">how Multi-Link works</Link>.</p>
        </div>
      </SectionShell>
    </main>
  );
}
