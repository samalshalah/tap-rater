import type { MigratedProduct } from "@/data/migrated-products";
import type { OffersSettings } from "@/lib/offers";
import { singleStandPrice } from "@/lib/offers";
import { correctKnownPurchaseCopy, getProductPurchaseOptions } from "@/lib/purchase-options";
import { generateProductVariantSku, getConfiguredUnitPriceCents, getDefaultProductColor, getDefaultPurchasableProductSize } from "@/lib/product-model";
import { isPublicLaunchStorefrontProduct } from "@/lib/product-repository";
import { getPublicSiteUrl } from "@/lib/public-site-url";
import { merchantProductId } from "@/lib/merchant-product-id";
import { brandedProductTitle } from "@/lib/branded-product-title";
import { getProductPhotoUrls } from "@/lib/product-gallery";
import { isListedProductSlug } from "@/lib/storefront-redirects";

function xml(value: string) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

const tag = (name: string, value: string) => `<g:${name}>${xml(value)}</g:${name}>`;

/** A complete, public-only snapshot. No customer artwork or order data belongs here. */
export function buildMerchantFeed(products: MigratedProduct[], offers: OffersSettings, now = Date.now()) {
  const origin = getPublicSiteUrl();
  const absolute = (path: string) => new URL(path, origin).toString();
  const ids = new Set<string>();
  // Same products as the sitemap: retired and renamed slugs redirect elsewhere, so they are not listed.
  const items = products.filter((product) => isPublicLaunchStorefrontProduct(product) && isListedProductSlug(product.slug)).flatMap((product) => {
    const selection = {
      sizeCode: getDefaultPurchasableProductSize(product)?.code,
      colorCode: getDefaultProductColor(product)?.code,
    };
    return getProductPurchaseOptions(product).flatMap((option) => {
      const basePrice = getConfiguredUnitPriceCents(product, option, selection);
      if (option.requiresSubscription || basePrice === null || !Number.isFinite(basePrice) || basePrice <= 0) return [];
      const branded = option.id === "branded_qr_direct";
      // Only the custom design is sold, and its photos are the page's photos.
      const [image, ...additionalImages] = getProductPhotoUrls(product, 11).map(absolute);
      if (!image) {
        console.warn(`Merchant feed: ${product.slug} has no product photo, so it is left out until one is added.`);
        return [];
      }
      const sku = generateProductVariantSku(product, { ...selection, purchaseOptionId: option.id });
      // Preserve IDs already discovered by Google's ProductGroup crawler.
      const id = merchantProductId(product, option.id);
      if (id.length > 50 || ids.has(id)) throw new Error("Invalid or duplicate merchant product ID");
      ids.add(id);
      const price = singleStandPrice(product.slug, option.id, basePrice, offers, now);
      if (!Number.isFinite(price) || price <= 0) throw new Error("Invalid merchant price");
      const fields = [
        tag("id", id),
        tag("title", (product.catalogManaged ? product.title : brandedProductTitle(product.title)).slice(0, 150)),
        tag("description", product.catalogManaged ? product.description.slice(0, 5000) : `${correctKnownPurchaseCopy(product.shortDescription)} ${option.summary}`.trim().slice(0, 5000)),
        tag("link", absolute(`/product/${product.slug}?design=branded`)),
        tag("image_link", image),
        ...additionalImages.map((src) => tag("additional_image_link", src)),
        tag("availability", "in_stock"),
        tag("condition", "new"),
        tag("price", `${(basePrice / 100).toFixed(2)} USD`),
        ...(price < basePrice ? [tag("sale_price", `${(price / 100).toFixed(2)} USD`)] : []),
        tag("brand", "Tap Rater"),
        tag("mpn", sku),
        tag("product_type", "Business Supplies > NFC Countertop Stands"),
        ...(branded ? [tag("return_policy_label", "custom-branded")] : []),
      ];
      // Design customization is not a supported item_group_id variant attribute.
      return [`<item>\n${fields.join("\n")}\n</item>`];
    });
  });
  if (!items.length) throw new Error("Merchant catalog is empty; retain Google's last successful snapshot");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>\n<title>Tap Rater products</title><link>${xml(origin)}</link><description>Tap Rater custom NFC and QR stands</description>\n${items.join("\n")}\n</channel></rss>`;
}
