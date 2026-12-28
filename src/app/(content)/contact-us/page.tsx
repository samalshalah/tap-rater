import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/contact-form";
import Link from "next/link";
import { businessAddress } from "@/lib/business-address";
import { PageHero, SectionHeader, SectionShell } from "@/components/storefront/section";

const help = [
  { href: "/setup-new-taprater", title: "Stand not opening your link?", body: "Send us your link and our team will help you set it up." },
  { href: "/change-taprater-link", title: "Change the link on your stand", body: "Your review page, survey or feedback URL changed. Send a request and our team will follow up." },
  { href: "/bulk-orders", title: "Order for a team or several locations", body: "Plan stands for multiple counters or locations, each with the right link for that location." },
  { href: "/faqs", title: "Shipping, returns and common questions", body: "Delivery times, what custom stands include, NFC and QR questions, and our return policy." }
];

export const metadata: Metadata = {
  title: "Contact Tap Rater",
  description: "Contact Tap Rater for NFC and QR stands, setup support, custom orders, and link updates.",
  alternates: {
    canonical: "/contact-us"
  }
};

export default async function ContactPage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const productFeedback = query?.feedback === "google-review-stand";
  return (
    <main className="tr-public-shell text-ink">
      <PageHero
        eyebrow={productFeedback ? "Product feedback" : "Contact"}
        title={productFeedback ? "How is your stand working?" : "Talk to Tap Rater"}
        body={productFeedback ? "Share your experience with your custom Google review stand. Positive and critical feedback are equally welcome. No account is required." : "Ask about NFC and QR stands, custom setup, review link changes, hosted multi-link requests, or which Tap Rater product fits your business."}
      />
      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow">
          <div className="tr-card p-5 md:p-7">
            {productFeedback ? <p className="tr-body-sm mb-6">Your feedback goes to our team for review. Permission to publish is optional, and there is no reward for leaving a review. We check your order before publishing and keep your email and order number private.</p> : null}
            <ContactForm key={productFeedback ? "google-review-stand" : "contact"} productFeedback={productFeedback} defaultProductName={productFeedback ? "Custom Google Review Stand with Your Logo" : undefined} />
          </div>
        </div>
      </SectionShell>
      {productFeedback ? null : <SectionShell spacing="compact">
        <div className="tr-container-narrow">
          <SectionHeader align="left" title="Find the right help faster" body="Many questions have a dedicated page. If yours does not, use the form above or email support@taprater.com and include your order number if you have one." />
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {help.map(({ href, title, body }) => <li key={href} className="tr-card p-5">
              <Link href={href} className="font-semibold text-brand underline underline-offset-4">{title}</Link>
              <p className="tr-body-sm mt-2">{body}</p>
            </li>)}
          </ul>
          <div className="tr-card mt-3 p-5">
            <h3 className="font-semibold text-ink">Mailing address</h3>
            <address className="tr-body-sm mt-2 not-italic">
              Tap Rater<br />
              {businessAddress.street}, {businessAddress.unit}<br />
              {businessAddress.city}, {businessAddress.region} {businessAddress.postalCode}
            </address>
            <p className="tr-body-sm mt-2">This address is for mail only. We don’t have a store to visit. Please email support@taprater.com before sending a return.</p>
          </div>
        </div>
      </SectionShell>}
    </main>
  );
}
