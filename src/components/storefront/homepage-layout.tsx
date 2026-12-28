import { type OffersSettings } from "@/lib/offers";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { MigratedProduct } from "@/data/migrated-products";
import { lockedBusinessUses, type BusinessUse } from "@/lib/catalog-architecture";
import { FaqList } from "@/components/storefront/faq-list";
import { SectionHeader } from "@/components/storefront/section";
import { homepageFaqs } from "@/data/homepage-faqs";
import { HomepageBrowseCard } from "@/components/storefront/homepage-browse-card";
import { ProductCard } from "@/components/product/product-card";
import { getProductPurchaseOptions, isHostedPurchaseOptionEnabled } from "@/lib/purchase-options";
import { formatPrice } from "@/lib/format-price";
import { hostedMultiLinkServiceAddon } from "@/lib/service-addons";
import { type HomepageThemeContent, defaultHomepageContent } from "@/lib/website-content";
import { oneTimePricePoint } from "@/lib/website-content-defaults";
import { businessHeroAlt } from "@/lib/business-use-summary";
import styles from "./homepage-layout.module.css";
import { PrismaticWave } from "@/components/prismatic/motion";
import { BusinessShowcase, type BusinessScene } from "./business-showcase";

const compactPrice = (cents: number) => formatPrice(cents).replace(/\.00$/, "");

// Curated merchandising order, not a live sales ranking.
const popularStandSlugs = [
  "google-review-stand", "yelp-review-stand", "facebook-review-stand", "instagram-follow-stand",
  "tiktok-follow-stand", "tripadvisor-review-stand", "rate-your-experience-stand", "ubereats-review-stand",
  "cargurus-review-stand", "zocdoc-review-stand"
];

// The saved showcase holds five businesses; these complete the row of live business pages.
const moreBusinesses = [
  { slug: "home-services", title: "Home services" },
  { slug: "legal", title: "Law firms" },
  { slug: "real-estate", title: "Real estate" },
  { slug: "retail-local-business", title: "Retail" }
].map((item) => ({ ...item, body: "", image: { src: "", alt: "" } }));

export function HomepageLayout({ content, products, businessUses = [] }: { offers?: OffersSettings; content: HomepageThemeContent; products: MigratedProduct[]; businessUses?: BusinessUse[] }) {
  const { showcase } = content;
  const popularStands = popularStandSlugs.flatMap((slug) => {
    const product = products.find((item) => item.slug === slug && item.isActive);
    return product ? [product] : [];
  });
  const heroCaption = showcase.heroCaption.trim().toLowerCase() === "ai-edited product illustration" ? "" : showcase.heroCaption;
  // Replace the two legacy hero compositions with the approved transparent stand.
  // Future custom CMS image overrides still render normally.
  const legacyHeroImages = [defaultHomepageContent.hero.image.src, "/uploads/products/taprater-text-stands/rate-your-experience/rate-your-experience-custom-angled.png"];
  const heroImage = legacyHeroImages.includes(content.hero.image.src)
    ? { src: "/assets/custom-google-hero-cutout.webp", alt: "Custom Google Review stand with your logo, NFC and QR code" }
    : content.hero.image;
  const legacyHero = ["Tap Rater NFC Business Stands.", "Turn Every Tap Into Action.", "Connect customers. Manage reviews."].includes(content.hero.headline);
  const customPrices = products.filter((product) => product.isActive).flatMap((product) =>
    getProductPurchaseOptions(product).filter((option) => option.id === "branded_qr_direct").map((option) => option.priceCents)
  );
  const proofPoints = content.hero.proofPoints.map((point) => point === oneTimePricePoint && customPrices.length
    ? `${compactPrice(Math.min(...customPrices))} one-time, no monthly fee` : point);
  const businessScenes = [...showcase.scenes, ...moreBusinesses.filter((item) => !showcase.scenes.some((scene) => scene.slug === item.slug))];
  const showFaqs = content.faqs.items.some((item) => item.enabled && item.area === "global");
  const actions = content.actions.items.filter((item) => item.enabled).sort((a, b) => a.order - b.order);

  return <div className={styles.home}>
    {content.hero.enabled ? <section className={styles.hero} aria-labelledby="home-title" data-home-section="hero">
      <PrismaticWave />
      <div className={styles.heroMedia}>
        <img src={heroImage.src === "/assets/custom-google-hero-cutout.webp" ? "/assets/custom-google-hero-cutout-w768.webp" : heroImage.src}
          srcSet={heroImage.src === "/assets/custom-google-hero-cutout.webp" ? "/assets/custom-google-hero-cutout-w480.webp 480w, /assets/custom-google-hero-cutout-w640.webp 640w, /assets/custom-google-hero-cutout-w768.webp 768w, /assets/custom-google-hero-cutout-w1024.webp 1024w" : undefined}
          sizes="(max-width: 767px) 300px, 49vw" alt={heroImage.alt} width={700} height={700} fetchPriority="high" className={styles.heroImage} />
        {heroCaption ? <p className={styles.heroCaption}>{heroCaption}</p> : null}
      </div>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>{legacyHero ? "Tap Rater for your business" : content.hero.eyebrow}</p>
          <h1 id="home-title" className={styles.heroHeadline}>{legacyHero ? "Custom NFC & QR Stands for Reviews & More." : content.hero.headline}</h1>
          <p className={styles.heroBody}>{legacyHero ? "Customers tap or scan to open your review, booking or menu page. Every stand is printed with your logo and QR code." : content.hero.body}</p>
          <div className={styles.ctas}>
            <Link className="tr-button-primary" href="/product/google-review-stand">Shop Google Review Stands<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className={styles.textLink} href="/shop">Shop All Stands<ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <ul className={styles.heroProof}>{proofPoints.map((point) => <li key={point}><Check size={15} aria-hidden="true" />{point}</li>)}</ul>
        </div>
      </div>
    </section> : null}

    {popularStands.length ? <section className={styles.section} id="popular-stands" aria-labelledby="home-popular-stands" data-home-section="popular-stands">
      <div className={styles.container}>
        <Heading id="home-popular-stands" eyebrow="Custom NFC Stands" title="NFC stands for popular platforms." href="/shop" link="Shop all stands" />
        <div className={`${styles.cards} ${styles.popularStands}`}>
          {popularStands.map((product) => <ProductCard key={product.slug} product={product} design="branded" />)}
        </div>
      </div>
    </section> : null}

    {content.hero.enabled ? <section className={`${styles.section} ${styles.productSpotlight}`} id="products" aria-labelledby="home-products" data-home-section="product-lines">
      <div className={styles.container}>
        <Heading id="home-products" eyebrow="Our products" title="Three ways to support your business." />
        <div className={styles.productLines}>
          {[
            { image: "custom-nfc-platforms", alt: "Custom Google, Yelp and Facebook NFC stands with red logo and QR placeholders", title: "Custom NFC Stands", body: "Your logo. One tap to reviews, bookings or your website.", price: customPrices.length ? compactPrice(Math.min(...customPrices)) : null, billing: "one-time per stand", note: "No monthly fee for a stand with one link.", href: "/shop", cta: "Explore Stands" },
            ...(isHostedPurchaseOptionEnabled() ? [{ image: "multi-link", alt: "Rate Your Experience stand beside an automotive Multi-Link landing page", title: "Multi-Link", body: `Up to ${hostedMultiLinkServiceAddon.maxLinks} editable links. One page for your business.`, price: formatPrice(hostedMultiLinkServiceAddon.monthlyPriceCents), billing: "/month per page", note: "Compatible stand sold separately.", href: "/multi-link", cta: "Explore Multi-Link" }] : []),
            { image: "google-reviews", alt: "Tap Rater Google Reviews Performance dashboard on a tablet, showing example data", title: "Google Reviews Management", body: "Review insights and replies: 4–5★ posted for you, 1–3★ drafted for your approval.", price: "$29", billing: "/location per month", note: "", href: "/google-reviews", cta: "Explore Reviews" }
          ].map((product) => <article className={styles.productLine} key={product.title}>
            <div className={styles.productVisual}>
              <img src={`/product-families/${product.image}-w960.webp`} srcSet={`/product-families/${product.image}-w480.webp 480w, /product-families/${product.image}-w640.webp 640w, /product-families/${product.image}-w960.webp 960w`} sizes="(max-width: 900px) calc(100vw - 96px), 380px" alt={product.alt} width={960} height={960} loading="lazy" decoding="async" />
            </div>
            <h3>{product.title}</h3>
            <p className={styles.body}>{product.body}</p>
            <div className={styles.productLineFooter}>
              {product.price ? <p className={styles.productLinePrice}><strong>{product.price}</strong> <span>{product.billing}</span></p> : null}
              {product.note ? <p className={styles.productLineNote}>{product.note}</p> : null}
              <Link className={`tr-button-primary ${styles.productButton}`} href={product.href}>{product.cta}<ArrowRight size={17} aria-hidden="true" /></Link>
              {product.image === "multi-link" ? <Link className={styles.textLink} href="/multi-link/demo">See a live demo<ArrowRight size={16} aria-hidden="true" /></Link> : null}
            </div>
          </article>)}
        </div>
      </div>
    </section> : null}

    {content.featuredUses.enabled && showcase.scenes.length ? <section className={`${styles.section} ${styles.soft}`} id="shop-by-use" aria-labelledby="home-business" data-home-section="business">
      <div className={styles.container}>
        <Heading id="home-business" eyebrow={content.featuredUses.eyebrow} title="NFC stands by business type." href="/business" link="Shop by business" />
        <BusinessShowcase scenes={businessScenes.flatMap((scene): BusinessScene[] => {
          const businessUse = businessUses.find((item) => item.slug === scene.slug);
          if (businessUse && !businessUse.isActive) return [];
          const fallback = lockedBusinessUses.find((item) => item.slug === scene.slug);
          const src = businessUse?.bannerImageUrl || businessUse?.imageUrl || scene.image.src || fallback?.imageUrl;
          if (!src) return [];
          return [{ slug: scene.slug, title: scene.title, body: scene.body,
            image: { src, alt: src === scene.image.src ? scene.image.alt : businessHeroAlt(src, scene.title) } }];
        })} />
      </div>
    </section> : null}

    {content.actions.enabled && actions.length ? <section id="custom-nfc-stands" className={styles.section} aria-labelledby="home-actions" data-home-section="actions">
      <div className={styles.container}>
        <Heading id="home-actions" eyebrow="Custom NFC Stand Designs" title="What would you like customers to do?" href="/shop" link="View all stands" />
        <p className={styles.standSummary}>Your logo, NFC and QR included. Approve the preview before payment.</p>
        <div className={styles.actionGrid} data-home-category-cards>
          {actions.map((item) => <HomepageBrowseCard key={item.href} href={item.href} title={item.title} description={item.description} image={item.image} variant="type" />)}
        </div>
        <div className={styles.bulkPrompt}><div><h3>Ordering for a team or several locations?</h3><p>Tell us what you need. We’ll help you plan your bulk order.</p></div><Link href="/bulk-orders" className="tr-button-outline">Bulk Orders<ArrowRight size={17} aria-hidden="true" /></Link></div>
      </div>
    </section> : null}

    {showFaqs || content.finalCta.enabled ? <section className={`${styles.section} ${styles.soft}`} aria-labelledby={showFaqs ? "home-faqs" : "home-final"} data-home-section="questions">
      <div className={styles.container}>
        {showFaqs ? (
          <div id="home-faqs" className={styles.faqSection}>
            <SectionHeader align="left" title="Frequently asked questions about NFC stands" />
            <FaqList faqs={homepageFaqs} className="mt-7 grid max-w-4xl gap-3" />
            <div className="mt-4 flex flex-wrap gap-x-6">
              {[["/faqs", "More FAQs"], ["/how-it-works", "How it works"], ["/guides", "Business guides"]].map(([href, label]) => <Link key={href} className={styles.textLink} href={href}>{label}<ArrowRight size={16} aria-hidden="true" /></Link>)}
            </div>
          </div>
        ) : null}
        {content.finalCta.enabled ? <div className={styles.final}>
          <h2 id="home-final">Find the right product for your business.</h2>
          <div className={styles.ctas}><Link className="tr-button-primary" href="/shop">Shop All Stands<ArrowRight size={17} aria-hidden="true" /></Link><Link className={styles.textLink} href="/bulk-orders">Request a bulk order<ArrowRight size={16} aria-hidden="true" /></Link></div>
        </div> : null}
      </div>
    </section> : null}
  </div>;
}

function Heading({ id, eyebrow, title, href, link }: { id: string; eyebrow: string; title: string; href?: string; link?: string }) {
  return <div className={styles.heading}><div><p className={styles.eyebrow}>{eyebrow}</p><h2 id={id}>{title}</h2></div>{href && link ? <Link href={href} className={styles.textLink}>{link}<ArrowRight size={16} aria-hidden="true" /></Link> : null}</div>;
}
