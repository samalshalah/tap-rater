import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, SectionShell } from "@/components/storefront/section";

export const metadata: Metadata = {
  title: "Delete your Tap Rater account",
  description: "How to ask Tap Rater to delete your account, from the Tap Rater app or by email, and what is deleted.",
  alternates: { canonical: "/delete-account" }
};

const sections = [
  {
    title: "How to ask",
    body: [
      "In the Tap Rater app: open Account, tap Delete my account, then confirm.",
      "Without the app: email support@taprater.com from the email address on your account and ask us to delete it. We reply to that address to confirm before deleting anything."
    ]
  },
  {
    title: "What happens next",
    body: [
      "We delete the account within 30 days and email you when it's done. Any active Tap Rater plan is canceled as part of the deletion.",
      "We delete your sign-in, locations, saved reviews and reply drafts, Google posts, alert settings and phone registrations, and disconnect Google. Your stands stop pointing to your pages."
    ]
  },
  {
    title: "What we keep",
    body: [
      "We keep order, invoice and payment records as long as tax and accounting law requires. Stripe keeps its own payment records. Replies and posts already published on Google stay on Google; you can remove them there."
    ]
  }
];

export default function DeleteAccountPage() {
  return (
    <main className="tr-public-shell text-ink">
      <PageHero eyebrow="Account" title="Delete your Tap Rater account" body="You can ask us to delete your Tap Rater account and its data at any time." />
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
          <p className="tr-body-sm">
            See also the{" "}
            <Link href="/privacy-policy" className="font-semibold text-brand hover:text-brand-dark">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </SectionShell>
    </main>
  );
}
