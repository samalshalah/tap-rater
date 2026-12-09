import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { CartProvider } from "@/components/cart/cart-provider";
import { SiteShell } from "@/components/layout/site-shell";
import { AnalyticsProvider } from "@/components/analytics/analytics-provider";
import { CartAnalyticsEvents } from "@/components/analytics/ecommerce-events";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { defaultSocialImage, indexableRobots } from "@/lib/social-metadata";
import "./globals.css";
import "./prismatic.css";

export const metadata: Metadata = {
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  metadataBase: new URL(getPublicSiteUrl()),
  robots: indexableRobots,
  title: {
    default: "Tap Rater | NFC and QR Stands for Local Businesses",
    template: "%s | Tap Rater"
  },
  description:
    "Tap Rater sells custom NFC and QR tabletop stands that help customers tap or scan to open review, menu, booking, social, feedback, website, or custom links.",
  keywords: [
    "Google review stand",
    "NFC review stand",
    "review us on Google sign",
    "NFC menu stand",
    "customer feedback NFC stand"
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16 32x32 48x48 64x64" },
      { url: "/favicon.png", type: "image/png", sizes: "96x96" }
    ],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }]
  },
  openGraph: {
    title: "Tap Rater | NFC and QR Stands for Local Businesses",
    description:
      "Custom NFC and QR tabletop stands that help customers open your important link with one tap or scan.",
    siteName: "Tap Rater",
    type: "website",
    images: [defaultSocialImage]
  },
  twitter: {
    card: "summary_large_image"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  preload("/assets/plus-jakarta-sans-account.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en">
      <body>
        <AnalyticsProvider>
          <CartProvider>
            <CartAnalyticsEvents />
            <SiteShell>{children}</SiteShell>
          </CartProvider>
        </AnalyticsProvider>
      </body>
    </html>
  );
}
