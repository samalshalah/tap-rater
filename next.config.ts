import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";
import { legacyPublicAssetRewrites } from "./src/lib/legacy-public-assets";
import { retiredProductRedirects } from "./src/lib/storefront-redirects";
import { brandedStandCatalogHref } from "./src/lib/category-routes";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "connect-src 'self' https://api.stripe.com https://*.stripe.com https://*.link.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com",
  "font-src 'self' data:",
  "form-action 'self' https://*.stripe.com",
  "frame-ancestors 'none'",
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://*.stripe.com https://*.link.com https://challenges.cloudflare.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://js.stripe.com https://*.js.stripe.com https://static.cloudflareinsights.com https://www.googletagmanager.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests"
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")' },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" }
];

const privateRoutePatterns = [
  "/review/:path*",
  "/google-reviews/setup",
  "/admin/:path*",
  "/account/:path*",
  "/api/:path*",
  "/cart",
  "/checkout/:path*",
  "/activate",
  "/p/:path*",
  "/l/:path*",
  "/r/:path*",
  "/heatmap-report/:path*"
];

const nextConfig: NextConfig = {
  // Don't turn on experimental.inlineCss: on account pages (about 620 KB of CSS) Next.js
  // streamed React's data scripts into the middle of the inline <style>, so the page
  // never loaded ("Connection closed", React error 412) and sat on "Loading your workspace".
  // Next.js's default list of crawlers that get the title, description and canonical in <head>,
  // plus Googlebot: without it, slower pages such as /category/* streamed them into <body>.
  htmlLimitedBots: /Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "taprater.com",
        pathname: "/wp-content/uploads/**"
      }
    ]
  },
  async rewrites() {
    return legacyPublicAssetRewrites;
  },
  async redirects() {
    return [
      ...Object.entries(retiredProductRedirects).map(([slug, destination]) => ({
        source: `/product/${slug}`, destination, permanent: true
      })),
      { source: "/faq", destination: "/faqs", permanent: true },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/contact", destination: "/contact-us", permanent: true },
      { source: "/review-links-generator", destination: "/google-review-link-generator", permanent: true },
      { source: "/shop-by-use", destination: "/business", permanent: true },
      // Ecommerce / Online Brand is no longer offered: online-only brands have no counter for a stand.
      { source: "/solutions/ecommerce-online-brand", destination: "/business", permanent: true },
      { source: "/business/ecommerce-online-brand", destination: "/business", permanent: true },
      // Shop-by-business pages moved from /solutions to /business (Nov 2026). One hop, so search engines move the ranking.
      { source: "/solutions", destination: "/business", permanent: true },
      { source: "/solutions/:slug", destination: "/business/:slug", permanent: true },
      { source: "/custom-stands", destination: brandedStandCatalogHref, permanent: true },
      { source: "/custom-branding", destination: brandedStandCatalogHref, permanent: true },
      { source: "/product-category/:slug*", destination: "/shop", permanent: true },
      { source: "/my-account", destination: "/admin", permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders
      },
      { source: "/logo-converter/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' data:" }] },
      { source: "/checkout/recover", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      { source: "/meta-pixel", headers: [
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'unsafe-inline' https://connect.facebook.net; connect-src https://www.facebook.com https://connect.facebook.net; img-src https://www.facebook.com; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "no-referrer" }
      ] },
      ...privateRoutePatterns.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }]
      })),
      {
        source: "/account/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }]
      },
      {
        // The share link is the key to the report: never send it on to other sites, never cache it.
        source: "/heatmap-report/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }]
      },
      {
        source: "/review/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }]
      },
      {
        source: "/api/admin/orders/:id/artwork/:lineItemIndex",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox allow-downloads" }]
      },
      {
        source: "/api/account/orders/:id/artwork/:lineItemIndex",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox" }]
      }
    ];
  }
};

export default nextConfig;

// This initializer is only for `next dev`. Production builds are later wrapped by
// OpenNext, which supplies the real Worker bindings after the generated Durable
// Object exports exist.
if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev({ remoteBindings: true });
}
