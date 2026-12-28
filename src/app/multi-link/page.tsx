import { ProductFamilyImage } from "@/components/storefront/product-family-image";
import type { Metadata } from "next";
import Link from "next/link";
import { FaqList } from "@/components/storefront/faq-list";
import { JsonLd, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";
import { ProductCard } from "@/components/product/product-card";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { getStorefrontProducts } from "@/lib/product-repository";
import { hostedMultiLinkServiceAddon, productSupportsMultiLink } from "@/lib/service-addons";
import { formatPrice } from "@/lib/products";
import { multiLinkDemoImage } from "@/lib/marketing-images";

export const dynamic = "force-dynamic";

const benefits = [
  { title: "Change links anytime", body: "Edit your page from your account. You don’t need a new stand." },
  { title: "See what customers choose", body: "See how many people open your page and which links they use." },
  { title: "Put the important link first", body: "You choose the links and their order." }
];

const monthlyPrice = formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents).replace(".00", "");
const maxLinks = hostedMultiLinkServiceAddon.maxLinks;
const pageTitle = "Multi-Link NFC Stands for Business";
const description = `Shop compatible multi-link NFC stands for reviews, menus, bookings and social profiles. Add up to ${maxLinks} editable links for ${monthlyPrice}/month per page, plus the stand.`;
const faqs = [
  {
    question: "What is a multi-link NFC stand?",
    answer: `A multi-link NFC stand opens one mobile-friendly page where customers choose from up to ${maxLinks} links. Your menu, booking page, social profiles, website and feedback destinations can share one countertop stand. Multi-Link is a hosted service added to a compatible physical Tap Rater stand.`
  },
  {
    question: "How does one NFC tap open multiple links?",
    answer: "The NFC chip opens one Tap Rater page, not several websites at once. That page displays your chosen links, and the customer selects where to go. A tap does not automatically submit a review, follow an account or make a booking."
  },
  {
    question: "Can customers scan a QR code instead of tapping?",
    answer: "Yes. Every stand has NFC and a printed QR code, and both open the same Multi-Link page."
  },
  {
    question: "How much does a multi-link stand cost?",
    answer: `The physical stand is a separate one-time purchase at the price shown on its product page. The optional Multi-Link service costs ${monthlyPrice}/month per hosted page. Final stand pricing, shipping and applicable tax are shown before payment.`
  },
  {
    question: "Can I change my links after the stand arrives?",
    answer: `Yes. Manage up to ${maxLinks} links from your Tap Rater customer account. The stand continues to open the same hosted page when you update its links, so you do not need a replacement stand for those changes.`
  },
  {
    question: "What happens if I cancel Multi-Link?",
    answer: "You can cancel anytime from Multi-Link in your account. Your page stays live until the end of the month you already paid for. After that, your stand shows a “not active” page, or opens another link you choose. The stand is yours to keep."
  },
  {
    question: "Do all Tap Rater stands support Multi-Link?",
    answer: "No. Multi-Link is available only on compatible products whose printed message suits a choice of destinations. Choose from the compatible stands on this page and add the Multi-Link service during setup. If you only need one link, you don’t need Multi-Link, and there is no monthly fee."
  }
];

export const metadata: Metadata = {
  title: pageTitle,
  description,
  alternates: { canonical: "/multi-link" },
  openGraph: {
    title: `${pageTitle} | Tap Rater`,
    description,
    url: "/multi-link",
    type: "website",
    images: [{ url: multiLinkDemoImage.src, alt: multiLinkDemoImage.alt }]
  },
  twitter: {
    card: "summary_large_image",
    title: `${pageTitle} | Tap Rater`,
    description,
    images: [multiLinkDemoImage.src]
  }
};

export default async function MultiLinkPage() {
  const databaseCompatibleProducts = (await getStorefrontProducts()).filter(productSupportsMultiLink);
  const compatibleProducts = databaseCompatibleProducts.slice(0, 8);

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Multi-Link stands", href: "/multi-link" }])} />
      <JsonLd data={faqJsonLd(faqs)} />
      <PageHero
        tall
        eyebrow="Tap Rater products"
        title="Multi-Link NFC & QR Stands"
        body={`Customers tap or scan once, then choose: leave a review, book, see your menu or follow you. Add up to ${maxLinks} links and change them anytime.`}
        price={`${monthlyPrice}/month per page`}
        note="Compatible stand sold separately."
        media={<ProductFamilyImage name="multi-link" alt={multiLinkDemoImage.alt} />}
        cta={{ href: "#compatible-stands", label: "Shop Compatible Stands" }}
        secondary={{ href: "/multi-link/demo", label: "See a Live Demo" }}
      />

      <SectionShell tone="soft">
        <div className="tr-container">
          <SectionHeader
            eyebrow="Hosted page"
            title="One stand for everything you want to share."
          />
          <div className="mt-8 tr-mobile-card-grid grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {benefits.map((benefit, index) => (
              <article key={benefit.title} className="tr-card p-5">
                <p className="tr-eyebrow text-brand">{String(index + 1).padStart(2, "0")}</p>
                <h3 className="mt-3 text-lg font-semibold leading-6 text-ink">{benefit.title}</h3>
                <p className="tr-body-sm mt-2">{benefit.body}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#compatible-stands" className="tr-button-primary">
              Shop Compatible Stands
            </Link>
            <Link href="/pricing" className="tr-button-outline">
              Compare Pricing
            </Link>
          </div>
        </div>
      </SectionShell>

      <SectionShell tone="soft">
        <div className="tr-container">
          <SectionHeader eyebrow="Choose your setup" title="One link or Multi-Link?" body="Choose the experience you want customers to see after they tap." />
          <div className="mt-8 tr-mobile-card-grid grid gap-5 md:grid-cols-2">
            <article className="tr-card p-6">
              <h3 className="text-xl font-semibold">One link: no monthly fee</h3>
              <p className="tr-body mt-3">Open one website, booking or review link.</p>
            </article>
            <article className="tr-card p-6">
              <h3 className="text-xl font-semibold">Multi-Link: up to 20 links</h3>
              <p className="tr-body mt-3">Open an editable Tap Rater page with up to {maxLinks} links. The service is {monthlyPrice}/month per page, plus the compatible physical stand.</p>
            </article>
          </div>
          <p className="tr-body mt-6">Multi-Link works with the stands shown below. The printed QR code and NFC tap both open the same page. The destination you link to may require its own app or sign-in.</p>
          <Link href="/pricing" className="tr-editorial-link mt-5">Compare stand and Multi-Link pricing</Link>
        </div>
      </SectionShell>

      <SectionShell spacing="default">
        <div id="compatible-stands" className="tr-container">
          <SectionHeader
            align="left"
            eyebrow="Compatible products"
            title="Shop stands that can add Multi-Link."
            body="Choose your stand, then add Multi-Link during setup."
          />
          <div className="tr-product-grid mt-8">
            {compatibleProducts.map((product) => (
              <ProductCard key={product.slug} product={product} linkType="page of links" />
            ))}
          </div>
          <p className="tr-body mt-6">Have several locations? <Link href="/multi-link/many-locations" className="tr-editorial-link">We can set up a page for each one.</Link></p>
          {compatibleProducts.length === 0 ? <p className="tr-body mt-6">No compatible stands are available right now. <Link href="/contact-us" className="tr-editorial-link">Contact us for help choosing a stand.</Link></p> : null}
        </div>
      </SectionShell>
      <SectionShell tone="soft">
        <div className="tr-container">
          <SectionHeader eyebrow="Before you choose" title="Multi-link stand questions" />
          <FaqList faqs={faqs} />
        </div>
      </SectionShell>
    </main>
  );
}
