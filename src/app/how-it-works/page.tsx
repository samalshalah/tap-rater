import { HowItWorksHeroVisual } from "@/components/storefront/multi-link-demo-visual";
import Link from "next/link";
import type { Metadata } from "next";
import { ProcessStepCard } from "@/components/storefront/process-step-card";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { formatPrice } from "@/lib/products";
import { defaultSocialImage } from "@/lib/social-metadata";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";

const title = "How NFC & QR Code Stands Work";
const description = "Choose a stand, add your link and logo, approve the design and pay. Your NFC and QR code stand arrives ready to use. $39 each.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/how-it-works" },
  openGraph: { title: `${title} | Tap Rater`, description, url: "/how-it-works", siteName: "Tap Rater", type: "website", images: [defaultSocialImage] },
  twitter: { card: "summary_large_image", title: `${title} | Tap Rater`, description }
};

const steps = [
  ["Choose your stand", "Pick what customers should open: reviews, a menu, booking, a social page, a feedback form or your website."],
  ["Add your link and logo", "Paste your link and upload your logo. You can also add a short line, like your business name, a welcome or a quote."],
  ["Approve the design", "Check the preview and the link the QR code opens. You approve both before you pay."],
  ["Pay, and we print it", "We print your stand in the USA and ship it to you."]
];

const monthlyPrice = formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents).replace(".00", "");
const plans: Array<{ title: string; body: string; link?: { href: string; label: string } }> = [
  { title: "No account or monthly fee", body: "A stand that opens one link needs no Tap Rater account and no subscription." },
  { title: "Want more than one link?", body: `Add Multi-Link for ${monthlyPrice} a month. Customers tap or scan once, then choose from up to ${hostedMultiLinkServiceAddon.maxLinks} links. You can change them anytime.`, link: { href: "/multi-link", label: "See how Multi-Link works" } }
];

const afterOrder: Array<{ title: string; body: string; link?: { href: string; label: string } }> = [
  { title: "Your stand arrives ready", body: "Each custom stand is a 6.5 × 4.25 inch acrylic display with your logo, an NFC tap area and a printed QR code. It is printed in the USA, and U.S. delivery usually takes 4–6 business days after payment and artwork approval.", link: { href: "/shipping", label: "Shipping details" } },
  { title: "Customers tap or scan", body: "Customers hold an unlocked, NFC-enabled phone near the stand or scan the QR code with their camera. Both open the link you approved, with no app to install. Test both yourself when the stand arrives." },
  { title: "If your link changes", body: "The printed QR code can't be changed. If your stand opens one link and that link changes, you may need a replacement stand, which may cost extra. Send us the new link and we'll tell you your options. With Multi-Link, you can change your links yourself anytime.", link: { href: "/change-taprater-link", label: "Request a link change" } }
];

export default function HowItWorksPage() {
  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "How it works", href: "/how-it-works" }])} />
      <PageHero
        eyebrow="How it works"
        title="How our NFC and QR stands work"
        body="Pick a stand, add your link and logo, and approve the design before you pay. It arrives ready to use."
        media={<HowItWorksHeroVisual />}
      />

      <SectionShell tone="soft">
        <div className="tr-container">
          <SectionHeader
            eyebrow="Ordering"
            title="Order in four steps"
            body="$39 per stand. U.S. shipping is $6.99, free on 3 or more stands."
          />
          <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], index) => (
            <ProcessStepCard key={title} description={body} index={index} title={title} />
          ))}
          </div>
          <div className="my-6 tr-mobile-card-grid grid gap-4 md:grid-cols-2">
            {plans.map(({ title, body, link }) => (
              <article key={title} className="tr-card p-5">
                <h3 className="text-lg font-semibold text-ink">{title}</h3>
                <p className="tr-body-sm mt-2">{body}</p>
                {link ? <Link href={link.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{link.label}</Link> : null}
              </article>
            ))}
          </div>
          <Link href="/shop" className="tr-button-primary">
            Start shopping
          </Link>
        </div>
      </SectionShell>

      <SectionShell spacing="compact">
        <div className="tr-container">
          <SectionHeader align="left" title="After you order" body="What arrives, how customers use it, and what to do if your link changes later." />
          <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-3">
            {afterOrder.map(({ title, body, link }) => (
              <article key={title} className="tr-card p-5">
                <h3 className="text-lg font-semibold text-ink">{title}</h3>
                <p className="tr-body-sm mt-2">{body}</p>
                {link ? <Link href={link.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{link.label}</Link> : null}
              </article>
            ))}
          </div>
          <Link href="/shop" className="tr-button-primary mt-6">Shop all stands</Link>
          <nav aria-label="More help" className="mt-4 flex flex-wrap gap-x-5 text-brand underline underline-offset-4">
            <Link href="/pricing" className="inline-flex min-h-11 items-center">Pricing</Link>
            <Link href="/faqs" className="inline-flex min-h-11 items-center">Common questions</Link>
            <Link href="/business" className="inline-flex min-h-11 items-center">Shop by business</Link>
          </nav>
        </div>
      </SectionShell>
    </main>
  );
}
