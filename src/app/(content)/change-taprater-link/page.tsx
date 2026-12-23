import type { Metadata } from "next";
import { ChangeLinkForm } from "@/components/forms/change-link-form";
import { PageHero, SectionShell } from "@/components/storefront/section";

export const metadata: Metadata = {
  title: "Change the Link on Your Stand",
  robots: { index: false, follow: true },
  description: "Has your review page, survey or other link changed? Send us the new link and our team will follow up with your options.",
  alternates: {
    canonical: "/change-taprater-link"
  }
};

export default function ChangeTapRaterLinkPage() {
  return (
    <main className="tr-public-shell text-ink">
      <PageHero
        eyebrow="Link update"
        title="Change the Link on Your Stand"
        body="Has your review page, survey or other link changed? Send us the new link and our team will follow up with your options. The printed QR code can't be changed, so you may need a replacement stand."
      />
      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow">
          <div className="tr-card p-5 md:p-7">
            <ChangeLinkForm />
          </div>
        </div>
      </SectionShell>
    </main>
  );
}
