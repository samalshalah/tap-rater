"use client";

import { loadWebsiteNavigation } from "@/lib/website-content-client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnalyticsPreferencesButton } from "@/components/analytics/analytics-provider";
import { businessAddress } from "@/lib/business-address";
import { toBusinessHref } from "@/lib/business-routes";
import { socialProfiles } from "@/lib/social-profiles";

type FooterContent = {
  intro: string;
  columns: Array<{
    label: string;
    order: number;
    links: Array<{ label: string; href: string; order: number; enabled: boolean }>;
  }>;
};

const footerLinkOverrides: Record<string, { label?: string; href?: string }> = {
  "/category/website-link-stands|Website & Link Stands": { label: "Multi-Link Ready Stands" },
  "/category/website-link-stands|Website Link Stands": { label: "Multi-Link Ready Stands" },
  "/category/website-link-stands|Website Links": { label: "Multi-Link Ready Stands" },
  "/category/website-link-stands|Multi-Link": { label: "Multi-Link Ready Stands" },
  "/category/website-link-stands|Multi-Link Stands": { label: "Multi-Link Ready Stands" },
  "/category/website-link-stands|Multi-Link Stand": { label: "Multi-Link Ready Stands" },
  "/solutions/auto-dealerships|Automotive": { href: "/business/automotive" },
  "/solutions/restaurants-cafes|Restaurants": { href: "/business/restaurant-food" },
  "/solutions/beauty-wellness|Beauty & Wellness": { href: "/business/beauty-salon-wellness" }
};

function normalizeFooterLink(link: FooterContent["columns"][number]["links"][number]) {
  const override = footerLinkOverrides[`${link.href}|${link.label}`];
  const next = override ? { ...link, ...override } : link;
  return { ...next, href: toBusinessHref(next.href) };
}

const defaultFooterContent: FooterContent = {
  intro: "NFC tabletop stands for reviews, menus, booking, social media, feedback, and business links. Every stand includes your logo, NFC and a printed QR code.",
  columns: [
    {
      label: "Shop",
      order: 10,
      links: [
        { label: "All Stands", href: "/shop", order: 10, enabled: true },
        { label: "Review Stands", href: "/category/reviews", order: 20, enabled: true },
        { label: "Menu Stands", href: "/category/menu", order: 30, enabled: true },
        { label: "Multi-Link Ready Stands", href: "/category/website-link-stands", order: 40, enabled: true },
        { label: "Multi-Link", href: "/multi-link", order: 50, enabled: true }
      ]
    },
    {
      label: "Solutions",
      order: 20,
      links: [
        { label: "Automotive", href: "/business/automotive", order: 10, enabled: true },
        { label: "Restaurants", href: "/business/restaurant-food", order: 20, enabled: true },
        { label: "Healthcare", href: "/business/healthcare-dental", order: 30, enabled: true },
        { label: "Beauty & Wellness", href: "/business/beauty-salon-wellness", order: 40, enabled: true }
      ]
    },
    {
      label: "Resources",
      order: 30,
      links: [
        { label: "How It Works", href: "/how-it-works", order: 10, enabled: true },
        { label: "FAQ", href: "/faqs", order: 20, enabled: true },
        { label: "Support", href: "/support", order: 30, enabled: true },
        { label: "Contact", href: "/contact-us", order: 40, enabled: true }
      ]
    },
    {
      label: "Company",
      order: 40,
      links: [
        { label: "Terms", href: "/terms", order: 10, enabled: true },
        { label: "Privacy", href: "/privacy-policy", order: 20, enabled: true },
        { label: "Refund Policy", href: "/refund-policy", order: 30, enabled: true },
        { label: "Shipping", href: "/shipping", order: 40, enabled: true }
      ]
    }
  ]
};

export function Footer() {
  const [content, setContent] = useState<FooterContent>(defaultFooterContent);
  const columns = useMemo(
    () => content.columns
      .slice()
      .sort((first, second) => first.order - second.order || first.label.localeCompare(second.label))
      .map((column) => ({
        ...column,
        links: column.links
          .filter((link) => link.enabled)
          .map(normalizeFooterLink)
          .sort((first, second) => first.order - second.order || first.label.localeCompare(second.label))
      })),
    [content]
  );

  useEffect(() => {
    let active = true;
    loadWebsiteNavigation()
      .then((body) => {
        if (active && body?.footer?.columns) {
          setContent(body.footer);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="border-t border-line bg-white text-ink">
      <div className="tr-container grid gap-8 py-12 md:grid-cols-[1.35fr_repeat(4,0.9fr)] lg:py-14">
        <div>
          <p className="text-lg font-semibold text-ink">Tap Rater</p>
          <p className="tr-body-sm mt-3 max-w-sm">
            {content.intro}
          </p>
          <address className="tr-body-sm mt-3 not-italic">
            <span className="font-semibold text-ink">Mailing address</span><br />
            {businessAddress.street}, {businessAddress.unit}<br />
            {businessAddress.city}, {businessAddress.region} {businessAddress.postalCode}
          </address>
          <ul className="mt-2 flex flex-wrap gap-x-5" aria-label="Tap Rater on social media">
            {socialProfiles.map(({ label, href }) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener" className="flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">{label}</a>
              </li>
            ))}
          </ul>
          <Link href="/bulk-orders" prefetch={false} className="mt-2 flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Bulk Orders</Link>
          <Link href="/google-review-link-generator" prefetch={false} className="mt-2 flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Free Google Review Link Generator</Link>
          <Link href="/guides" prefetch={false} className="mt-2 flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Business guides</Link>
          <a
            href="https://www.google.com/preferences/source?q=taprater.com"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4"
          >
            Add Tap Rater as a Preferred Source on Google
          </a>
        </div>
        {columns.map((column) => (
          <div key={column.label} className="grid content-start gap-2 text-sm text-muted">
            <p className="tr-eyebrow mb-2 text-ink">{column.label}</p>
            {column.links.map((link) => (
              <Link key={`${column.label}-${link.href}-${link.label}`} href={link.href} prefetch={false} className="min-h-8 transition hover:text-brand">
                {link.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="border-t border-line bg-white px-4 py-5 text-center text-xs text-muted">
        Copyright 2026 Tap Rater. All rights reserved.
        <div><AnalyticsPreferencesButton /></div>
      </div>
    </footer>
  );
}
