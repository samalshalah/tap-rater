import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqList } from "@/components/storefront/faq-list";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";
import { absoluteUrl, breadcrumbJsonLd, faqJsonLd, JsonLd } from "@/lib/seo";
import { googleReviewStandGuides } from "@/lib/google-review-stand-guides";

const industries = {
  dentists: {
    label: "Dentists",
    singular: "dental practice",
    title: "Google Review Stand for Dentists",
    description: "Custom Google review stands for dental practices. Add your logo, NFC and QR code, then help patients reach the correct Google review link after a visit.",
    image: "/uploads-optimized/use-cases/healthcare-dental-w1200.webp",
    imageAlt: "Custom Google review stand at a modern dental practice reception",
    intro: "Place a custom Google review stand at dental reception so patients can find the correct practice review page after their appointment. NFC tap and the printed QR code open the same link you approve during setup.",
    placement: "Place the stand on the patient side of reception after the appointment is complete, away from payment terminals, private paperwork, and clinical instructions.",
    check: "Use the Google review link for the exact office location. Test it on a phone and verify the practice name and address before approving the design.",
    staff: "Keep the invitation simple: point patients to the stand if they would like to share honest feedback. Do not offer incentives or ask for a particular rating.",
    faqs: [
      { question: "Can a dental practice use a Google review stand?", answer: "Yes. Use a public Google review link for the correct dental office location. The stand makes that page easier to reach; each patient decides whether to sign in and leave feedback." },
      { question: "Where should a dental review stand go?", answer: "A clear patient-facing space at reception or checkout works well. Keep it separate from payment, patient records, and any clinical guidance." },
      { question: "Can different dental offices use the same branding?", answer: "Yes, but each office should use its own Google review link. Confirm the address and business name in the destination before approving each stand." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your practice name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "How should staff mention the stand?", answer: "Ask every patient the same way, for example at checkout, and leave the choice to them. Do not offer anything in return or ask for a certain star rating." }
    ]
  },
  restaurants: {
    label: "Restaurants",
    singular: "restaurant",
    title: "Google Review Stand for Restaurants",
    description: "Custom Google review stands for restaurants. Add your logo, NFC and QR code, then give diners a simple way to reach the correct Google review link.",
    image: "/uploads-optimized/use-cases/restaurants-cafes-w1200.webp",
    imageAlt: "Café counter with an NFC menu stand beside the card reader",
    intro: "A custom Google review stand gives diners a simple route to your restaurant’s review page after their visit. Your logo, NFC tap and matching QR code are prepared for the same location link.",
    placement: "Place the stand at the host desk, pickup counter, or checkout area where guests can reach it without blocking service or payment.",
    check: "Use the Google review link for the exact restaurant location. Confirm the name and address on a phone before you approve the artwork.",
    staff: "Invite honest feedback only. Do not tie a review request to a discount, free item, or a requested rating.",
    faqs: [
      { question: "Where should a restaurant put a Google review stand?", answer: "Use a reachable host, pickup, or checkout counter. A stand should be easy to see without interrupting payments, seating, or service." },
      { question: "Can one restaurant brand use different review links?", answer: "Yes. Each location should have a stand linked to its own Google Business Profile so guests reach the restaurant they visited." },
      { question: "Do diners need an app to use the stand?", answer: "No Tap Rater app is required. Guests can tap with an NFC-enabled phone or scan the QR code with their camera, then Google may ask them to sign in." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your restaurant name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "Can I put a review stand on every table?", answer: "Yes. Every stand for the same restaurant opens the same Google review page, so you can place one on each table or at each counter." }
    ]
  },
  salons: {
    label: "Salons",
    singular: "salon or beauty studio",
    title: "Google Review Stand for Salons",
    description: "Custom Google review stands for salons and beauty studios. Add your logo, NFC and QR code so clients open the right Google review page after a visit.",
    image: "/uploads-optimized/use-cases/beauty-wellness-w1200.webp",
    imageAlt: "Custom Google review stand at a beauty and wellness reception",
    intro: "Use a custom Google review stand at salon reception to help clients open the right location’s review page after an appointment. The stand combines your logo with NFC tap and a matching QR code.",
    placement: "Place the stand at reception or beside checkout after the service is complete, leaving room for clients to use their phone without interrupting payment or retail displays.",
    check: "Check the Google review link on a phone and confirm the salon name and address before approving the custom artwork.",
    staff: "Keep the request optional and consistent for all clients. Do not connect reviews to discounts, free services, or a preferred rating.",
    faqs: [
      { question: "Can a salon use a Google review stand?", answer: "Yes. Configure the stand for the public Google review link of the exact salon location. Clients choose whether to leave feedback after opening the page." },
      { question: "Should the stand go near the salon checkout?", answer: "Checkout can work after the appointment is complete, provided the stand is on the client side and separate from payment and tipping instructions." },
      { question: "Can the stand match my salon branding?", answer: "Yes. Every stand has your logo, and you can add a short line, like your salon name, a welcome or a quote. You approve the design before you pay." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your salon name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "Can each stylist have their own stand?", answer: "Google reviews belong to the salon location, not to each stylist, so every stand opens the same review page. You can still place one at each station." }
    ]
  },
  "auto-repair-shops": {
    label: "Auto Repair Shops",
    singular: "auto repair shop",
    title: "Google Review Stand for Auto Repair Shops",
    description: "Custom Google review stands for auto repair shops. Add your logo, NFC and QR code so customers reach your Google review page at vehicle pickup.",
    image: "/uploads-optimized/use-cases/auto-repair-w1200.webp",
    imageAlt: "Mechanic at an auto parts and service counter with a laptop",
    intro: "Vehicle pickup is when customers hear what was done, pay, and get their keys back. A custom Google review stand on the service counter lets them open your shop’s review page with an NFC tap or a QR scan, using the link you approve during setup.",
    placement: "Place the stand on the customer side of the service counter where keys and paperwork are handed back, clear of the payment terminal and invoices.",
    check: "Use the Google review link for the exact shop location, not a parent brand or a dealership listing. Test it on a phone and confirm the shop name and address before approving the design.",
    staff: "When you hand back the keys, mention that the stand is there if the customer would like to share honest feedback. Do not offer service discounts for reviews or ask for a particular rating.",
    faqs: [
      { question: "Where should an auto repair shop put a Google review stand?", answer: "On the service counter where customers collect their keys and invoice. Keep it on the customer side, away from the card reader, so it is easy to reach after the visit." },
      { question: "Can several service bays or locations share one stand design?", answer: "Yes. You can use the same branding at each location, but each shop should use its own Google review link so customers review the location that worked on their vehicle." },
      { question: "Can customers use the stand if their phone has no NFC?", answer: "Yes. Every stand includes a printed QR code that opens the same Google review link, so customers can scan it with their phone camera instead of tapping." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your shop name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "Does this work for a dealership service department?", answer: "Yes. Use the Google review link for the dealership location your service customers visit. To offer several review sites from one stand, see the Automotive stands page." }
    ]
  },
  hotels: {
    label: "Hotels",
    singular: "hotel or guest house",
    title: "Google Review Stand for Hotels",
    description: "Custom Google review stands for hotels and guest houses. Add your logo, NFC and QR code so guests reach the right Google review page at checkout.",
    image: "/uploads-optimized/use-cases/hotels-hospitality-w1200.webp",
    imageAlt: "Guests checking in at a hotel front desk with an NFC stand",
    intro: "Guests often have a moment at the front desk at checkout, while settling a bill or returning key cards. A custom Google review stand there lets them open your property’s Google review page with an NFC tap or QR scan.",
    placement: "Place the stand on the guest side of the front desk near where key cards are returned, away from the payment terminal and any registration forms that show personal details.",
    check: "Use the Google review link for this property, not a sister hotel or the parent brand. Confirm the hotel name and address on a phone before approving the artwork.",
    staff: "Invite every departing guest the same way, for example by mentioning the stand when they return their key. Do not offer upgrades, points, or discounts for reviews, or ask for a particular rating.",
    faqs: [
      { question: "Where should a hotel put a Google review stand?", answer: "At the front desk where guests check out or return key cards. A second stand can go at a concierge or breakfast host desk if it is in a guest-facing spot." },
      { question: "Can a hotel group use the same design at each property?", answer: "Yes. Keep your branding consistent, but link each property’s stands to that property’s own Google review page so guests review the hotel they stayed at." },
      { question: "Does the stand replace post-stay review emails?", answer: "No. It is another way for guests to reach your Google review page while they are still at the desk. Guests still choose whether to sign in and leave feedback." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your hotel name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "Can I put review stands in guest rooms?", answer: "You can, but a stand at the front desk is seen by every departing guest. Every stand for the same hotel opens the same Google review page." }
    ]
  },
  "retail-stores": {
    label: "Retail Stores",
    singular: "retail store",
    title: "Google Review Stand for Retail Stores",
    description: "Custom Google review stands for retail stores and local shops. Add your logo, NFC and QR code so shoppers reach your Google review page at checkout.",
    image: "/uploads-optimized/use-cases/retail-grocery-w1200.webp",
    imageAlt: "Shop owner packing orders at a laptop",
    intro: "In a shop, checkout is where customers pause while items are bagged or a receipt prints. A custom Google review stand beside the register lets them open your store’s Google review page with an NFC tap or a QR scan.",
    placement: "Place the stand beside the register where it is visible while items are bagged, without crowding the card reader, impulse displays, or the bagging area.",
    check: "Use the Google review link for the exact store location. If you have several shops, test each link on a phone and confirm the address before approving the design.",
    staff: "A short, consistent mention works: let every customer know the stand is there if they would like to leave honest feedback. Do not tie reviews to coupons or loyalty points, or ask for a particular rating.",
    faqs: [
      { question: "Where should a retail store put a Google review stand?", answer: "Beside the register, on the customer side, where it can be seen while purchases are bagged. Keep it clear of the card reader so it does not slow down checkout." },
      { question: "Can a shop with several locations use one design?", answer: "Yes. Use the same branding at each shop and link every stand to its own location’s Google review page." },
      { question: "Do shoppers need an app to leave a review?", answer: "No Tap Rater app is needed. Shoppers tap with an NFC-enabled phone or scan the QR code, and Google may ask them to sign in before they leave feedback." },
      { question: "How much does a Google review stand cost?", answer: "Each stand is $39 and comes with your logo, NFC and a printed QR code, and you can add a short line, like your store name, a welcome or a quote. U.S. shipping is $6.99, free on 3 or more stands." },
      { question: "Can I have more than one stand in the store?", answer: "Yes. Every stand for the same store opens the same Google review page, so you can place one at each register." }
    ]
  }
} as const;

type Industry = keyof typeof industries;
type PageProps = { params: Promise<{ industry: string }> };

function getIndustry(industry: string) {
  return industries[industry as Industry];
}

export function generateStaticParams() {
  return Object.keys(industries).map((industry) => ({ industry }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { industry } = await params;
  const content = getIndustry(industry);
  if (!content) return { title: "Page Not Found" };
  return {
    title: content.title,
    description: content.description,
    alternates: { canonical: `/google-review-stand-for/${industry}` },
    openGraph: {
      title: content.title,
      description: content.description,
      url: `/google-review-stand-for/${industry}`,
      images: [{ url: content.image, alt: content.imageAlt }]
    }
  };
}

export default async function IndustryGoogleReviewStandPage({ params }: PageProps) {
  const { industry } = await params;
  const content = getIndustry(industry);
  if (!content) notFound();
  const path = `/google-review-stand-for/${industry}`;
  const business = googleReviewStandGuides.find((guide) => guide.href === path);
  const otherGuides = googleReviewStandGuides.filter((guide) => guide.href !== path);
  const businessHref = business ? `/business/${business.solution}` : "/business";

  return (
    <main className="tr-public-shell text-ink">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Shop by business", href: "/business" }, ...(business ? [{ name: business.businessTitle, href: businessHref }] : []), { name: content.title, href: path }])} />
      <JsonLd data={faqJsonLd([...content.faqs])} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", url: absoluteUrl(path) }} />
      <PageHero
        eyebrow={`Custom Google review stand for ${content.label.toLowerCase()}`}
        title={`${content.title} with your logo, NFC + QR`}
        body={content.description}
        cta={{ href: "/product/google-review-stand", label: "Personalize your Google review stand" }}
        image={{ src: content.image, alt: content.imageAlt, fit: "cover", priority: true }}
      />

      <SectionShell spacing="compact">
        <div className="tr-container">
          <SectionHeader align="left" title={`How to set up a review stand for your ${content.singular}`} body={content.intro} />
          <ol className="mt-8 tr-mobile-card-grid grid gap-5 md:grid-cols-3">
            <li className="rounded-xl border border-line bg-white p-6"><p className="tr-eyebrow">01</p><h2 className="mt-3 text-xl font-semibold">Choose the location</h2><p className="tr-body-sm mt-3">{content.placement}</p></li>
            <li className="rounded-xl border border-line bg-white p-6"><p className="tr-eyebrow">02</p><h2 className="mt-3 text-xl font-semibold">Check the link</h2><p className="tr-body-sm mt-3">{content.check}</p></li>
            <li className="rounded-xl border border-line bg-white p-6"><p className="tr-eyebrow">03</p><h2 className="mt-3 text-xl font-semibold">Invite honest feedback</h2><p className="tr-body-sm mt-3">{content.staff}</p></li>
          </ol>
        </div>
      </SectionShell>

      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow">
          <SectionHeader align="left" title="Custom design, clear destination" body="Add your logo during setup, plus an optional line such as your business name, a welcome or a quote. NFC tap and the printed QR code are prepared for the same Google review destination, and you approve the design before payment." />
          <div className="mt-7 flex flex-wrap gap-3"><Link href="/product/google-review-stand" className="tr-button-primary">Build my Google review stand</Link><Link href="/category/reviews" className="tr-button-outline">Browse all NFC review stands</Link></div>
        </div>
      </SectionShell>

      <SectionShell spacing="compact">
        <div className="tr-container-narrow"><SectionHeader align="left" title={`${content.title} FAQs`} /><FaqList faqs={[...content.faqs]} className="mt-7 grid gap-3" /></div>
      </SectionShell>

      <SectionShell tone="soft" spacing="compact">
        <nav aria-label="More stands and guides" className="tr-container-narrow">
          <h2 className="text-xl font-semibold">More for your {content.singular}</h2>
          {business ? <p className="tr-body-sm mt-3">See every stand we suggest for your business on the <Link href={businessHref} className="font-semibold text-brand underline underline-offset-4">{business.businessTitle} stands</Link> page.</p> : null}
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
            {otherGuides.map(({ href, label }) => (
              <li key={href}><Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{label}</Link></li>
            ))}
          </ul>
        </nav>
      </SectionShell>
    </main>
  );
}
