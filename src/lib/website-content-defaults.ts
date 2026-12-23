import type { HeaderNavigationContent, FooterContent, FaqContent, HomepageThemeContent } from "./website-content";
import { multiLinkDemoImage } from "@/lib/marketing-images";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";
import { formatPrice } from "@/lib/products";
import { brandedStandCatalogHref } from "@/lib/category-routes";
import { cafeHeroImage, defaultHomepageShowcase, googleCustomImage } from "@/lib/homepage-showcase";

export const defaultHeaderNavigation: HeaderNavigationContent = {
  items: [
    { label: "Home", href: "/", order: 5, enabled: true },
    { label: "Shop", href: "/shop", order: 10, enabled: true },
    { label: "Shop by Type", href: "/shop#stand-categories", order: 15, enabled: true },
    { label: "By Use", href: "/business", order: 20, enabled: true },
    { label: "How It Works", href: "/how-it-works", order: 30, enabled: true },
    { label: "Multi-Link", href: "/multi-link", order: 40, enabled: true },
    { label: "Bulk Orders", href: "/bulk-orders", order: 50, enabled: true },
    { label: "Resources", href: "/support", order: 60, enabled: true },
    { label: "Contact Us", href: "/contact-us", order: 70, enabled: true }
  ]
};

export const defaultFooterContent: FooterContent = {
  intro: "NFC tabletop stands for reviews, menus, booking, social media, feedback, and custom business links. Every stand includes your logo, NFC and a printed QR code.",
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

export const defaultFaqContent: FaqContent = {
  items: [
    {
      question: "What can a Tap Rater stand open?",
      answer: "A custom Direct stand opens one customer-provided destination URL by NFC tap or printed QR. That can be a review page, menu, booking page, survey, social profile, website, or custom URL. Your logo and QR code are included.",
      area: "global",
      order: 10,
      enabled: true
    },
    {
      question: "Do custom Direct stands require an account or subscription?",
      answer: "No. Custom Direct sends NFC taps and QR scans directly to your provided URL and does not require a Tap Rater account, hosted redirect, activation, or subscription.",
      area: "global",
      order: 20,
      enabled: true
    },
    {
      question: "Can I add my logo or business name?",
      answer: "Every stand includes your logo and a QR code made from your link, and you can add a short line, like your business name, a welcome or a quote. Approve the artwork preview before payment. Final print artwork is generated after payment.",
      area: "global",
      order: 30,
      enabled: true
    },
    {
      question: "Where should I place the stand?",
      answer: "Place it where customers finish a useful interaction: checkout, front desk, pickup counter, table service, reception, or service desk.",
      area: "global",
      order: 40,
      enabled: true
    },
    {
      question: "Will it work with my customer's phone?",
      answer: "NFC tapping requires a compatible phone with NFC available. Hold the phone's NFC area near the stand and open the link notification. Antenna position and settings vary by phone. Branded stands also include a printed QR code. The destination may require its own app or sign-in.",
      area: "global", order: 50, enabled: true
    },
    {
      question: "How much is shipping?",
      answer: "U.S. shipping is $6.99 per order, and free on orders of 3 or more stands. Any available international shipping rates and applicable tax are shown at checkout before payment. See our shipping page for current preparation and delivery estimates; contact us before ordering for a deadline.",
      area: "global", order: 60, enabled: true
    },
    {
      question: "How is my stand set up?",
      answer: "Add the destination URL when you order. Tap Rater prepares the stand for that link. Direct stands do not need a Tap Rater account or activation. Optional Multi-Link includes account setup so you can manage your hosted page after payment.",
      area: "global", order: 70, enabled: true
    }
  ]
};

/** The homepage swaps in the current stand price for this line. */
export const oneTimePricePoint = "One-time price, no monthly fee";

export const defaultHomepageContent: HomepageThemeContent = {
  showcase: defaultHomepageShowcase,
  hero: {
    enabled: true,
    eyebrow: "NFC Business Stands",
    headline: "Tap Rater NFC Business Stands.",
    body: "Put reviews, menus, bookings, and social follows one tap away. Your logo on a large 6.5 × 4.25-inch acrylic stand, printed in the USA, with free U.S. shipping on 3+ stands.",
    primaryCta: { label: "Shop Stands", href: "/shop" },
    secondaryCta: { label: "Customize Yours", href: brandedStandCatalogHref },
    proofPoints: [oneTimePricePoint, "Approve your design before you pay"],
    image: { src: cafeHeroImage, alt: "Custom Google Review stand with a business logo and QR code on a countertop" }
  },
  actions: {
    enabled: true,
    eyebrow: "Shop by action",
    headline: "What would you like customers to do?",
    items: [
      {
        title: "Leave a review",
        description: "Open your review page.",
        href: "/category/reviews",
        image: { src: googleCustomImage, alt: "Google Review stand" },
        order: 10,
        enabled: true
      },
      {
        title: "View a menu",
        description: "Share your menu or ordering link.",
        href: "/category/menu",
        image: { src: "/uploads/products/taprater-text-stands/menu-and-order/menu-and-order-custom-angled.png", alt: "Menu and Order stand" },
        order: 20,
        enabled: true
      },
      {
        title: "Book an appointment",
        description: "Connect to your booking page.",
        href: "/category/appointments",
        image: { src: "/uploads/products/taprater-text-stands/connect-with-us/connect-with-us-custom-angled.png", alt: "Connect With Us stand for a booking link" },
        order: 30,
        enabled: true
      },
      {
        title: "Follow on social",
        description: "Make your social profile easy to find.",
        href: "/category/social-media",
        image: { src: "/uploads/products/taprater-text-stands/follow-us-on-social-media/follow-us-on-social-media-custom-angled.png", alt: "Follow Us on Social Media stand" },
        order: 40,
        enabled: true
      },
      {
        title: "Share feedback",
        description: "Hear about the customer experience.",
        href: "/category/feedback",
        image: { src: "/uploads/products/taprater-text-stands/rate-your-experience/rate-your-experience-custom-angled.png", alt: "Rate Your Experience stand" },
        order: 50,
        enabled: true
      }
    ]
  },
  featuredUses: {
    enabled: true,
    eyebrow: "In your business",
    headline: "At the moments that matter.",
    businessUseSlugs: defaultHomepageShowcase.scenes.map((scene) => scene.slug)
  },
  multilink: {
    enabled: true,
    eyebrow: "Optional Multi-Link",
    headline: `One stand. Up to ${hostedMultiLinkServiceAddon.maxLinks} links.`,
    body: `Add an editable hosted page to a compatible stand for ${formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents)}/month per page, plus the physical stand price. Every stand includes NFC and printed QR.`,
    cta: { label: "Explore Multi-Link", href: "/multi-link" },
    image: multiLinkDemoImage,
    bullets: ["Reviews", "Appointments", "Menu", "Social Media", "Website", "Contact"]
  },
  howItWorks: {
    enabled: true,
    eyebrow: "The customer experience",
    headline: "One tap opens your link.",
    steps: [
      { title: "Hold your phone near the stand", description: "Bring an NFC-compatible phone close to the contactless area.", icon: "shop", order: 10 },
      { title: "Open the notification", description: "Tap the link notification on your phone to open the destination.", icon: "link", order: 20 },
      { title: "Choose your next action", description: "Read the menu, book, follow, or write a review. Nothing is submitted automatically.", icon: "truck", order: 30 }
    ]
  },
  customBranding: {
    enabled: true,
    eyebrow: "Custom Branding",
    headline: "Made for your business",
    body: "Add your logo and a QR code made from your link, plus an optional line like your business name, a welcome or a quote. Approve the artwork preview before payment. Final print artwork is generated after payment.",
    cta: { label: "Shop Branded Stands", href: brandedStandCatalogHref },
    image: { src: "/uploads/products/branded-demo-river-cafe-stand.png", alt: "Finished River Cafe branded Tap Rater stand demo with logo and QR code" },
    bullets: ["Your logo", "Your business", "Your destination", "Approve preview before payment"]
  },
  finalCta: {
    enabled: true,
    eyebrow: "Ready when you are",
    headline: "Find the stand for your business.",
    primaryCta: { label: "Shop Stands", href: "/shop" },
    secondaryCta: { label: "Custom or bulk orders? Let's talk", href: "/contact-us" }
  },
  faqs: defaultFaqContent
};
