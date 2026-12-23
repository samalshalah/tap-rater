import Link from "next/link";
import { AnalyticsPreferencesButton } from "@/components/analytics/analytics-provider";

export function CheckoutFooter() {
  return <footer className="border-t border-line px-4 py-3 text-xs text-muted">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1">
      <span>© Tap Rater</span>
      <nav aria-label="Checkout footer" className="flex items-center gap-4">
        <Link href="/privacy-policy" className="inline-flex min-h-11 items-center">Privacy</Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center">Terms</Link>
        <Link href="/support" className="inline-flex min-h-11 items-center">Help</Link>
      </nav>
      <AnalyticsPreferencesButton />
    </div>
  </footer>;
}
