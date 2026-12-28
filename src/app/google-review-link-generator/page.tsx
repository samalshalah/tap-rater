import type { Metadata } from "next";
import Link from "next/link";
import { GoogleReviewLinkGenerator } from "@/components/storefront/google-review-link-generator";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { FaqList } from "@/components/storefront/faq-list";
import { JsonLd, faqJsonLd, breadcrumbJsonLd, absoluteUrl } from "@/lib/seo";

const title = "Free Google Review Link & QR Code Generator";
const description = "Find your business, copy your Google review link and download a free QR code. Use it in messages, on printed signs or with an NFC review stand. No signup.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/google-review-link-generator" },
  openGraph: { title: `${title} | Tap Rater`, description, url: "/google-review-link-generator", type: "website", images: [{ url: "/product-families/custom-nfc-stand-w960.webp", alt: "Custom Google review NFC stand with logo and QR code" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/product-families/custom-nfc-stand-w960.webp"] }
};
const faqs = [
  { question: "Is this Google review link generator free?", answer: "Yes. Finding your business, copying the review link and downloading its QR code are free. You do not need a Tap Rater account. Physical stands and optional paid services are separate." },
  { question: "Does this tool generate Google reviews?", answer: "It generates a link to the review form, not customer reviews or ratings. Customers decide what to write and submit their own feedback on Google. Nothing is posted automatically." },
  { question: "Can I use the link with an NFC tag or stand?", answer: "Yes. Use the Google review URL as the website destination when programming a writable NFC tag, or provide it when ordering a custom Tap Rater stand. A compatible phone opens the link after a tap; the printed QR code offers another way to reach the same page." },
  { question: "Why can’t I find my business?", answer: "Try the business name with its city or full address. Check that you are selecting the right location. If search is unavailable or the profile does not appear, copy the review link from your Google Business Profile and paste it into the tool." },
  { question: "Can one link work for several locations?", answer: "Each location has its own Google review destination. Generate and test a separate link for every location so customers reach the correct business profile." },
  { question: "Does the link expire?", answer: "Tap Rater does not add an expiry or paid redirect to the generated Google URL. Its availability depends on Google and the business profile. Test it again if your listing changes, merges or moves." },
  { question: "Does this generate Facebook or Amazon review links?", answer: "This tool is specifically for Google Business Profiles. Facebook and Amazon use different review destinations; a Google Place ID cannot create those links. Use the appropriate destination from the platform you want customers to visit." }
];
export default function GoogleReviewLinkGeneratorPage() {
  return <main className="tr-public-shell text-ink">
    <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: title, href: "/google-review-link-generator" }])} />
    <JsonLd data={faqJsonLd(faqs)} />
    <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: title, url: absoluteUrl("/google-review-link-generator"), applicationCategory: "BusinessApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript", description, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }} />
    <PageHero eyebrow="Free business tool" title={title} body="Find your business. Copy your review link. Download a QR code for sharing, printing or your NFC stand." cta={{ href: "#generator", label: "Create my review link" }} />
    <SectionShell spacing="compact"><div className="tr-container"><GoogleReviewLinkGenerator /></div></SectionShell>
    <SectionShell tone="soft"><div className="tr-container">
      <SectionHeader eyebrow="How it works" title="From business name to shareable link." />
      <ol className="grid gap-5 md:grid-cols-3 mt-7">{[
        ["1. Find your location", "Search your business name and city. Match the address, especially if you have more than one location."],
        ["2. Check the destination", "Select the business and open Test link. Confirm that the review form belongs to your location."],
        ["3. Share or print", "Copy the URL into a message, or download the QR code. Scan your printed proof before displaying it."]
      ].map(([heading, body]) => <li className="tr-card p-6" key={heading}><h3 className="text-lg font-semibold">{heading}</h3><p className="tr-body-sm mt-3">{body}</p></li>)}</ol>
    </div></SectionShell>
    <SectionShell id="find-your-link"><div className="tr-container grid gap-8 md:grid-cols-2">
      <div><SectionHeader eyebrow="Already on Google?" title="Find your review link in Google Business Profile." />
        <p className="tr-body mt-4">Open the profile you manage, choose Read Reviews, then Get more reviews. Copy the link and paste it into the tool above to create your QR code.</p>
        <p className="tr-body-sm mt-4">Google also provides a review QR code from a desktop browser. <a href="https://support.google.com/business/answer/16816815" target="_blank" rel="noopener noreferrer" className="underline text-brand">See Google’s instructions ↗</a></p>
        <p className="tr-body-sm mt-4">Printing signs for several locations? <Link href="/guides/google-review-link-qr-code" className="underline text-brand">Check each QR code before printing</Link> so customers reach the right branch.</p>
      </div>
      <div className="tr-card p-6"><h2 className="text-2xl font-semibold">Use your Google review link with NFC.</h2><p className="tr-body mt-4">An NFC review link generator prepares the destination URL. Writing that URL to a physical tag is a separate step. Choose the URL or website record in your tag-writing app, write it to a compatible tag, then test it with a phone.</p><p className="tr-body mt-4">For a Tap Rater stand, supply the link during customization. Your stand combines NFC and a printed QR code with your branding.</p><Link href="/product/google-review-stand" className="tr-editorial-link mt-5">Explore Custom Google Review Stands →</Link></div>
    </div></SectionShell>
    <SectionShell tone="soft"><div className="tr-container"><SectionHeader eyebrow="Choose what comes next" title="Turn your link into a customer touchpoint." />
      <div className="grid gap-5 md:grid-cols-3 mt-7">{[
        ["Custom NFC Stands", "Your logo and review link, ready for your counter.", "/product/google-review-stand"],
        ["Multi-Link", "Offer up to 20 links on one editable business page.", "/multi-link"],
        ["Google Reviews Management", "Review insights and replies: 4–5★ posted for you, 1–3★ drafted for your approval.", "/google-reviews"]
      ].map(([heading, body, href]) => <article className="tr-card p-6" key={heading}><h3 className="text-xl font-semibold">{heading}</h3><p className="tr-body-sm mt-3">{body}</p><Link href={href} className="tr-editorial-link mt-5">Explore →</Link></article>)}</div>
      <p className="tr-body-sm mt-6">Ask customers for honest feedback without incentives. Invite all customers to share their experience, whatever their rating.</p>
    </div></SectionShell>
    <SectionShell><div className="tr-container"><SectionHeader eyebrow="Common questions" title="Google review links, QR codes and NFC." /><FaqList faqs={faqs} /></div></SectionShell>
  </main>;
}
