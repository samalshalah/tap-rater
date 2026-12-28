import { ResponsiveUpload } from "@/components/storefront/responsive-upload";
import Link from "next/link";
import { shortProductTitle } from "@/lib/branded-product-title";
import customProductGalleries from "@/data/custom-product-galleries.json";
import type { MigratedProduct } from "@/data/migrated-products";
import { getPlainDestinationName } from "@/lib/product-destination-copy";
import { getReviewDestination } from "@/lib/product-page-content";
import { getCanonicalProductSlug } from "@/lib/product-slug-aliases";
import { formatPrice, getCategoryBySlug } from "@/lib/products";
import { getLowestPurchasePriceCents, getProductPurchaseOptions } from "@/lib/purchase-options";
import { getProductVisual, type StorefrontVisual } from "@/lib/storefront-visuals";

const replacementThumbnails: Partial<Record<string, StorefrontVisual>> = {
  "book-your-next-visit-stand": customProductGalleries["connect-with-us-stand"][0],
  "view-our-menu-stand": customProductGalleries["menu-and-order-stand"][0]
};

export function ProductCard({ product, design, linkType, nameAs: Name = "p" }: { product: MigratedProduct; design?: "branded"; linkType?: string; nameAs?: "p" | "h3" }) {
  const image = replacementThumbnails[getCanonicalProductSlug(product.slug)] ?? getProductVisual(product);
  const category = getCategoryBySlug(product.categorySlug);
  const purchaseLabel = getPurchaseLabel(product, design);
  const destination = getReviewDestination(product);
  const outcome = `Tap or scan to open your ${linkType ?? getPlainDestinationName(product)}.`;

  return (
    <Link
      href={`/product/${product.slug}`}
      prefetch={false}
      className="tr-product-card tr-hover-card group flex h-full min-w-0 flex-col overflow-hidden rounded-lg p-2.5 sm:p-3.5"
    >
      <div className="relative aspect-square w-full shrink-0 bg-white">
        <ResponsiveUpload
          src={image.src}
          alt={image.alt.replace(/TripAdvisor/g, "Tripadvisor")}
          className="object-contain object-center p-1 mix-blend-multiply transition duration-300 group-hover:scale-[1.025]"
          sizes="(min-width: 1280px) 260px, (min-width: 1024px) 30vw, calc(50vw - 48px)"
        />
      </div>
      <div className="flex flex-1 flex-col pt-2 [overflow-wrap:anywhere]">
        <p className="text-xs font-semibold text-accent">{category?.title ?? destination}</p>
        <Name className="mb-2 mt-1.5 text-sm font-semibold leading-5 text-ink sm:text-base">{shortProductTitle(product.title)}</Name>
        <p className="mb-3 text-xs leading-5 text-muted">{outcome}</p>
        <p className="mt-auto text-sm font-normal text-ink">{purchaseLabel}</p>
      </div>
    </Link>
  );
}

function getPurchaseLabel(product: MigratedProduct, design?: "branded") {
  const options = getProductPurchaseOptions(product);
  if (options.length === 0) {
    return "Unavailable";
  }

  if (design === "branded") {
    const option = options.find((item) => item.id === "branded_qr_direct");
    return option ? `${formatCompactPrice(option.priceCents)} · One-time` : "Custom unavailable";
  }

  if (product.checkoutMode === "request_quote") {
    return "Request quote";
  }

  if (product.checkoutMode === "contact_sales") {
    return "Contact sales";
  }

  if (product.checkoutMode === "subscription") {
    return "Subscription setup";
  }

  return `${formatCompactPrice(getLowestPurchasePriceCents(product))} · One-time`;
}

function formatCompactPrice(cents: number) {
  return formatPrice(cents).replace(".00", "");
}
