import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <main className="tr-public-shell text-ink">
    <div className="tr-container min-h-[50vh] py-16">
      <h1 className="tr-page-title">Page not found</h1>
      <p className="tr-body mt-4">This page doesn’t exist or has moved.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/shop" className="tr-button-primary">Shop all stands</Link>
        <Link href="/contact-us" className="tr-button-outline">Contact us</Link>
      </div>
    </div>
  </main>;
}
