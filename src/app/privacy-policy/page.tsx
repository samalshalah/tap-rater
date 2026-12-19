import Link from "next/link";
import type { Metadata } from "next";
import { PageHero, SectionShell } from "@/components/storefront/section";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Tap Rater handles contact details, order information, destination links, uploaded logos, support requests, and payment processing.",
  alternates: { canonical: "/privacy-policy" },
};

const sections = [
  {
    title: "Information we collect",
    body: [
      "Tap Rater collects the information needed to sell, customize, support, and fulfill NFC stand orders. This may include your name, email address, business name, destination link, shipping or order details, uploaded logo files, design notes, and support request details.",
      "For Branded + QR orders, we collect the business name, destination URL, logo file, and generated QR value needed to prepare the stand.",
    ],
  },
  {
    title: "Address suggestions",
    body: [
      "When you type a shipping street address, the typed address text is sent to Google Maps Platform to suggest matching U.S. addresses. Selecting a suggestion fills the shipping fields; you can review and edit them before placing an order. You can also enter an address manually.",
    ],
  },
  {
    title: "Payments",
    body: [
      "Payments are processed by Stripe. Tap Rater does not store full card numbers in the website database. Stripe may collect and process payment information according to its own services and policies.",
    ],
  },
  {
    title: "How we use information",
    body: [
      "We use order and setup information to process checkout, generate QR codes, prepare order details, answer support requests, update destination links, and communicate about your order.",
      "We may review uploaded content to confirm it is appropriate and compatible with the selected stand option.",
    ],
  },
  {
    title: "Files and destination links",
    body: [
      "Uploaded logos and related setup files may be stored so Tap Rater can review and fulfill the order. Destination links are used to program NFC behavior, generate QR codes when selected, and support future link-change requests.",
    ],
  },
  {
    title: "Form security",
    body: [
      "Contact, setup, and link-change forms use Cloudflare Turnstile to help prevent automated spam and abuse. Cloudflare processes browser and device signals for this security check; our server sends the verification token and, when available, your IP address to Cloudflare to validate the submission. We do not send the contents of your support message or uploaded artwork to Turnstile.",
    ],
  },
  {
    title: "Analytics",
    body: [
      "When enabled, optional Google Analytics runs only after you accept analytics. It measures public storefront visits, product selections, cart activity, checkout steps, and confirmed purchases. With your analytics consent, we also keep session-level journey reports in our own database for up to 90 days, using approved campaign labels, public page paths, device categories, and product identifiers. Rejecting analytics does not prevent shopping or checkout. We do not enable advertising personalization or Google Signals.",
      "Analytics may use browser identifiers, device information, product identifiers, quantities, prices, and an internal order identifier. We do not intentionally send customer names, email addresses, phone numbers, shipping addresses, uploaded files, destination links, or checkout session identifiers to Google Analytics. Account, admin, and customer-hosted pages are excluded from our analytics events. For consented, attributable purchases, our server sends the verified purchase to Google even if you close the confirmation page. Google processes analytics data under its own privacy policy.",
      "With analytics consent, we keep approved source, medium, and campaign labels on your browser for up to 30 days so a return visit can be connected to the most recent non-direct campaign. We recognize Google ad arrivals without storing their click identifiers in these journey records. If you separately accept ad measurement, the Google tag receives approved Google ad-click identifiers and may store advertising measurement cookies to connect purchases to Google Ads. Existing analytics or Meta consent alone does not enable this. Advertising personalization and Google Signals remain disabled. Use Cookie preferences in the footer to change your choice. Rejecting analytics stops future collection and clears these campaign labels and our Google Analytics cookies on this browser; it does not erase data previously collected. We also respect the Global Privacy Control browser signal by keeping optional analytics off. Your choice is stored for up to 180 days. Essential cart, account, payment, and security storage is separate from optional analytics.",
    ],
  },
  {
    title: "Optional Meta marketing measurement",
    body: [
      "If you accept marketing cookies, Meta Pixel receives browsing and shopping events, catalog product identifiers, quantities, prices, and a transaction identifier for confirmed purchases. Meta also receives technical information such as your IP address and browser information and may use cookies to measure ads and personalize advertising on Facebook and Instagram. We do not enable automatic advanced matching or send your form entries, email address, destination links, uploaded artwork, or payment credentials in these events.",
      "Marketing is off until you choose to accept it. Prior Google Analytics consent does not enable Meta marketing. You may reject optional cookies, accept analytics only, or withdraw consent using Cookie preferences. We honor Global Privacy Control and exclude identified staff/testing browsers. Meta handles information under its privacy policy at https://www.facebook.com/privacy/policy/.",
    ],
  },
  {
    title: "AI reply suggestions",
    body: [
        "Sample workspaces use fictional reviews. For connected Google businesses, AI processing requires permission in the business’s review settings. When you request suggestions, Cloudflare Workers AI processes the business name, review text and star rating. Review text may contain information its author shared publicly. We do not send account passwords, Google access tokens or customer login email addresses to the AI model.",
        "Suggestions can be inaccurate. Review and edit them before approving a draft. Customer review workspaces keep replies as drafts; approval does not publish a reply to Google. Sample mode never publishes replies to Google, and sample content will not be converted into live reviews.",
        "We temporarily cache Google review content for the review workflow, refreshing it through Google and removing cached records after 30 days without refresh. You can stop Google review access in your workspace. Contact support@taprater.com to end Tap Rater’s management relationship and remove remaining Google permissions."
    ]
  },
  {
    title: "Optional Google Business Profile connection",
    body: [
      "Authorized business administrators can choose to connect a Google account to Tap Rater. We use the account identifier and email address to identify the connection and store encrypted access and refresh tokens on our server. Google Business Profile permissions allow broad profile management. Tap Rater uses this connection to list managed businesses and import reviews for the selected workspace. Customer replies remain drafts, including approved drafts; reply publishing is disabled.",
      "You may separately invite admin@taprater.com as a Manager of your Google Business Profile. This grants the business account profile management access and requires invitation acceptance. Connecting through Google does not automatically send or accept this invitation. You keep ownership and can remove the manager in Google Business Profile settings under People and access. Disconnecting the app and removing a manager are separate actions.",
      "Google account and Business Profile data are used only to provide the requested connection and review-management features. We do not sell this data, use it for advertising, or use it to train generalized AI models. Tap Rater's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including its Limited Use requirements.",
      "Administrators can disconnect Google from the Google reviews page to revoke access and remove stored tokens, or revoke Tap Rater access in their Google Account settings. Contact support@taprater.com for help or requests to remove related account data. Google processes information according to its own privacy policy at https://policies.google.com/privacy.",
    ],
  },
  {
    title: "Google Customer Reviews",
    body: [
      "After a confirmed purchase, we share your order identifier, email address, delivery country, and estimated delivery date with Google to display the Google Customer Reviews survey invitation. Google sends a survey email only if you choose to participate in its invitation. This choice is separate from analytics consent and is not required to complete your purchase.",
      "Google and other third parties may use cookies, web beacons, or similar technologies to provide this program. You can block or remove cookies through your browser settings, although doing so may prevent the invitation from working. Google processes this information under the Google Privacy Policy at https://policies.google.com/privacy.",
    ],
  },
  {
    title: "Tap Rater phone app",
    body: [
      "The Tap Rater app for iPhone and Android uses the same account as the website. It keeps your sign-in in the phone's secure storage (Keychain on iPhone, Keystore on Android) and remembers the location you last chose. Signing out removes them from the phone.",
      "If you turn on alerts, we store the phone's push token, whether it is an iPhone or Android phone, the app version and the alerts you chose. Alerts are sent through Expo's push service and then Apple or Google. Alert text names the location and the star rating, never the reviewer's name or what they wrote. Every alert is off until you turn it on. You can turn alerts off in the app, and signing out stops them.",
      "The app uses NFC and the camera only when you choose Add a stand or Check a stand, to read the stand's link or QR code. It accepts only taprater.com stand links and does not keep camera images. When we program a stand, we record its NFC tag's serial number with the stand.",
      "The app has no ads and no third-party analytics, and it does not track you across other apps or websites.",
    ],
  },
  {
    title: "Deleting your account",
    body: [
      "You can ask us to delete your account in the app (Account, then Delete my account) or by email, as described at taprater.com/delete-account. We delete the account within 30 days and email you when it's done. We keep order, invoice and payment records as long as tax and accounting law requires.",
    ],
  },
  {
    title: "Contact us",
    body: [
      "For privacy or support questions, contact Tap Rater through the support page.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      eyebrow="Privacy Policy"
      title="How Tap Rater handles customer and order information."
      intro="This page summarizes the practical information Tap Rater collects to operate the storefront, support customers, and prepare NFC stand orders."
      sections={sections}
    />
  );
}

function PolicyPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: { title: string; body: string[] }[];
}) {
  return (
    <main className="tr-public-shell text-ink">
      <PageHero eyebrow={eyebrow} title={title} body={intro} />

      <SectionShell tone="soft" spacing="compact">
        <div className="tr-container-narrow grid gap-4">
          {sections.map((section) => (
            <article key={section.title} className="tr-card p-5">
              <h2 className="tr-card-title">{section.title}</h2>
              <div className="tr-body-sm mt-3 grid gap-3">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </article>
          ))}
          <div className="tr-card p-5">
            <p className="tr-body-sm mb-3">
              Form security uses Cloudflare Turnstile. See the{" "}
              <a
                href="https://www.cloudflare.com/privacypolicy/"
                className="font-semibold text-brand hover:text-brand-dark"
              >
                Cloudflare Privacy Policy
              </a>
              .
            </p>
            <p className="tr-body-sm mb-3">
              Address suggestions use Google Maps Platform and are subject to
              the{" "}
              <a
                href="https://policies.google.com/privacy"
                className="font-semibold text-brand hover:text-brand-dark"
              >
                Google Privacy Policy
              </a>
              .
            </p>
            <p className="tr-body-sm">
              Need help?{" "}
              <Link
                href="/support"
                className="font-semibold text-brand hover:text-brand-dark"
              >
                Contact Tap Rater support
              </Link>
              .
            </p>
          </div>
        </div>
      </SectionShell>
    </main>
  );
}

