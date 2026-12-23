import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { findMultiLinkDemo, multiLinkDemos, readMultiLinkDemoFocus, renderMultiLinkDemoHtml, type MultiLinkDemoFocus } from "@/lib/multilink-demo";

const focusTabs: Array<{ id: MultiLinkDemoFocus; label: string }> = [{ id: "general", label: "All links" }, { id: "reviews", label: "Reviews" }, { id: "social", label: "Social" }];
const demoHref = (type: string, focus: MultiLinkDemoFocus) => `/multi-link/demo?type=${type}${focus === "general" ? "" : `&focus=${focus}`}`;
import { createQrSvg } from "@/lib/qr-code";
import { formatPrice } from "@/lib/products";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import { multiLinkDemoImage } from "@/lib/marketing-images";

const title = "Multi-Link Demo for NFC & QR Code Stands";
const description = "Preview the page customers open when they tap an NFC stand or scan its QR code. Try sample menus, booking links, reviews and social profiles by business type.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/multi-link/demo" },
  openGraph: { title: `${title} | Tap Rater`, description, url: "/multi-link/demo", type: "website", images: [{ url: multiLinkDemoImage.src, alt: multiLinkDemoImage.alt }] },
  twitter: { card: "summary_large_image", title: `${title} | Tap Rater`, description, images: [multiLinkDemoImage.src] }
};

export default async function MultiLinkDemoPage({ searchParams }: { searchParams: Promise<{ type?: string; focus?: string }> }) {
  const { type, focus: focusParam } = await searchParams;
  const demo = findMultiLinkDemo(type);
  const focus = readMultiLinkDemoFocus(focusParam);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://taprater.com").replace(/\/$/, "");
  const viewPath = `/multi-link/demo/view?type=${demo.id}${focus === "general" ? "" : `&focus=${focus}`}`;
  const qrSvg = await createQrSvg(`${siteUrl}${viewPath}`).catch(() => "");
  const monthly = formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents);

  return <main className="tr-public-shell text-ink">
    <JsonLd data={breadcrumbJsonLd([{ name: "Home", href: "/" }, { name: "Multi-Link", href: "/multi-link" }, { name: title, href: "/multi-link/demo" }])} />
    <section className="tr-container py-10 lg:py-16">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-16 lg:gap-y-0">
        <div className="min-w-0 lg:col-start-1">
          <p className="tr-eyebrow text-brand">Interactive preview</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
          <p className="tr-body mt-4 max-w-xl">Choose a business type to see what customers open with one tap or scan. Switch between All links, Reviews and Social to compare the layouts.</p>

          <nav aria-label="Business type" className="mt-6 flex flex-wrap gap-2">
            {multiLinkDemos.map((item) => {
              const active = item.id === demo.id;
              return <Link key={item.id} href={demoHref(item.id, focus)} scroll={false} aria-current={active ? "page" : undefined}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"}`}>{item.tab}</Link>;
            })}
          </nav>
          <nav aria-label="Page type" className="mt-3 flex flex-wrap gap-2">
            {focusTabs.map((tab) => {
              const active = tab.id === focus;
              return <Link key={tab.id} href={demoHref(demo.id, tab.id)} scroll={false} aria-current={active ? "page" : undefined}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand"}`}>{tab.label}</Link>;
            })}
          </nav>
        </div>

        <figure className="mx-auto w-full max-w-[320px] lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="overflow-hidden rounded-[2.6rem] border-[10px] border-ink bg-ink shadow-xl">
            <iframe key={`${demo.id}:${focus}`} title={`Sample Multi-Link page for ${demo.businessName}`} sandbox="" srcDoc={renderMultiLinkDemoHtml(demo, focus)} className="block h-[600px] w-full rounded-[1.9rem] border-0 bg-white" />
          </div>
          <figcaption className="mt-3 text-center text-xs text-muted">
            {demo.businessName} is a sample business.{" "}
            <a href={viewPath} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-brand underline lg:hidden">Open full screen<ExternalLink size={12} aria-hidden="true" /></a>
          </figcaption>
        </figure>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <ul className="grid max-w-xl gap-3 lg:mt-8 text-sm sm:text-base">
            {["Up to 20 links: reviews, menu, booking, payments, social and more", "Change your links anytime. The stand never needs reprinting", "See how many people open your page and which links they tap", `${monthly}/month per page, plus the stand`].map((point) => <li key={point} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />{point}</li>)}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/multi-link#compatible-stands" className="tr-button-primary">Shop Multi-Link Stands<ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href="/multi-link" className="tr-button-outline">How Multi-Link works</Link>
          </div>

          {qrSvg ? <div className="mt-10 hidden items-center gap-4 rounded-xl border border-line bg-soft p-4 lg:flex lg:max-w-md">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-white [&>svg]:h-full [&>svg]:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <p className="text-sm text-muted"><span className="block font-semibold text-ink">Try it on your phone</span>Scan this code to open the {demo.tab.toLowerCase()} sample the way your customers will.</p>
          </div> : null}
        </div>
      </div>
    </section>
    <section className="border-t border-line bg-soft">
      <div className="tr-container-narrow py-10 lg:py-14">
        <h2 className="tr-section-title">How customers use a Multi-Link page</h2>
        <p className="tr-body mt-4">The NFC tap area and the QR code on the stand both open the page. Customers do not need an app or an account. They pick the link they want, such as leaving a review, viewing the menu, booking a visit or following you on social media.</p>
        <p className="tr-body mt-4">You choose up to {hostedMultiLinkServiceAddon.maxLinks} links and their order. When something changes, such as a new booking system or a seasonal menu, you update the page and the same stand keeps working.</p>
        <h2 className="tr-section-title mt-8">What should customers see first?</h2>
        <p className="tr-body mt-4">At a restaurant table, put the menu first. At a salon reception desk, lead with the next appointment. At an open house, start with the property details and follow with the agent’s contact page.</p>
        <p className="tr-body-sm mt-4">Have several locations? <Link href="/multi-link/many-locations" className="font-semibold text-brand underline underline-offset-4">Set up a page for each location</Link> or <Link href="/bulk-orders" className="font-semibold text-brand underline underline-offset-4">request a quote for multiple stands</Link>.</p>
      </div>
    </section>
  </main>;
}
