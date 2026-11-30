import { hostedPageButtonLimit } from "@/lib/hosted-page-editor-shared";
import { getActiveProducts, getProductBySlug } from "@/lib/client-products";
import {
  getProductPurchaseOptions,
  getPurchaseOption,
  isHostedPurchaseOptionEnabled,
  standardDirectOption,
  type PurchaseOption,
  type PurchaseOptionId
} from "@/lib/purchase-options";

export type CartProductSnapshot = {
  title: string;
  sku: string;
  baseSku?: string;
  finalSku?: string;
  shortDescription: string;
};

export const cartStorageKey = "taprater:cart";
export const maxCartItemQuantity = 99;

export type CartMultiLinkButton = {
  id: string;
  type: string;
  label: string;
  url: string;
  enabled: boolean;
  position: number;
};

export type CartItem = {
  productId: string;
  optionId?: PurchaseOptionId;
  quantity: number;
  productSnapshot?: CartProductSnapshot;
  setup?: {
    proofReceiptId?: string;
    hostedReservationId?: string;
    rendererVersion?: string;
    baseTemplateContentHash?: string;
    logoContentHash?: string;
    productSlug?: string;
    optionCode?: PurchaseOptionId;
    baseSku?: string;
    finalSku?: string;
    purchaseOptionLabel?: string;
    sizeCode?: string;
    sizeLabel?: string;
    colorCode?: string;
    colorLabel?: string;
    destinationUrl?: string;
    destinationType?: string;
    serviceMode?: "DIRECT" | "HOSTED";
    serviceAddon?: string;
    monthlyPriceCents?: number;
    multiLinkButtons?: CartMultiLinkButton[];
    multiLinkLinksSkipped?: boolean;
    multiLinkTextSet?: boolean;
    multiLinkTitle?: string;
    multiLinkDescription?: string;
    /** false = hide the business name on the Multi-Link page (shown by default). */
    multiLinkShowBusinessName?: boolean;
    platformSlug?: string;
    googlePlaceId?: string;
    googlePlaceName?: string;
    businessName?: string;
    headline?: string;
    cta?: string;
    logoFileName?: string;
    logoMediaUrl?: string;
    logoStorageKey?: string;
    originalLogoMediaUrl?: string;
    originalLogoStorageKey?: string;
    designAssistanceRequested?: boolean;
    logoBackgroundMode?: string;
    logoFitMode?: string;
    logoOffsetXPercent?: number;
    logoOffsetYPercent?: number;
    generatedQrValue?: string;
    qrTargetUrl?: string;
    nfcTargetUrl?: string;
    frontTemplateUrl?: string;
    centerAssetUrl?: string;
    ctaText?: string;
    fontSizePercent?: number;
    logoSizePercent?: number;
    showBusinessNameOnProof?: boolean;
    proofApprovalSnapshot?: Record<string, unknown>;
    proofApprovedAt?: string;
    proofPreviewData?: Record<string, unknown>;
    hasQr?: boolean;
    nfcOnly?: boolean;
    priceCents?: number;
    designNotes?: string;
    proofApproved?: boolean;
    manualCollectionAcknowledged?: boolean;
  };
};

export type CartRow = {
  item: CartItem;
  product: CartProductSnapshot;
  option: NonNullable<ReturnType<typeof getPurchaseOption>>;
  unitPriceCents: number;
  lineSubtotalCents: number;
};

function isPositiveQuantity(quantity: unknown): quantity is number {
  return typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0;
}

/** Any number of stands, including several stands opening one Multi-Link page (billed per page). */
export function getCartItemQuantityLimit(_item: Pick<CartItem, "optionId" | "setup">) {
  return maxCartItemQuantity;
}

function clampCartQuantity(quantity: number, maximum = maxCartItemQuantity) {
  return Math.min(maximum, Math.max(1, quantity));
}

export function normalizeCartItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const activeProductIds = new Set(getActiveProducts().map((product) => product.slug));
  const productById = new Map(getActiveProducts().map((product) => [product.slug, product]));
  const normalized = new Map<string, CartItem>();

  for (const entry of value) {
    const productId = typeof entry?.productId === "string" ? entry.productId : "";
    const quantity = entry?.quantity;
    const product = productById.get(productId);
    const productSnapshot = normalizeProductSnapshot(entry?.productSnapshot);

    if (!productId || !isPositiveQuantity(quantity) || (!activeProductIds.has(productId) && !productSnapshot)) {
      continue;
    }

    // Do not silently convert a saved standard cart into a more expensive custom order.
    const requestedId = entry?.optionId ?? entry?.setup?.optionCode;
    if (requestedId !== "branded_qr_direct") continue;
    const requestedOption = typeof entry?.optionId === "string" ? getPurchaseOption(entry.optionId) : undefined;
    const productOptions = product ? getProductPurchaseOptions(product) : [];
    if (product && productOptions.length === 0) {
      continue;
    }
    if (requestedOption && !isCartOptionAccepted(requestedOption, productOptions, Boolean(product))) {
      continue;
    }

    const option = requestedOption ?? productOptions[0] ?? standardDirectOption;
    if (option.id === "hosted_multilink" && !isHostedPurchaseOptionEnabled()) {
      continue;
    }
    const setup = normalizeSetup({ ...entry?.setup, optionCode: option.id });
    const key = getCartItemKey({ productId, optionId: option.id, setup });
    const existing = normalized.get(key);
    const snapshot = productSnapshot ?? (product ? productToSnapshot(product) : undefined);
    if (!snapshot) {
      continue;
    }

    normalized.set(key, {
      productId,
      optionId: option.id,
      quantity: clampCartQuantity((existing?.quantity ?? 0) + quantity, getCartItemQuantityLimit({ optionId: option.id, setup })),
      productSnapshot: snapshot,
      setup
    });
  }

  return Array.from(normalized.values());
}

export function parseStoredCart(value: string | null): CartItem[] {
  if (!value) {
    return [];
  }

  try {
    return normalizeCartItems(JSON.parse(value));
  } catch {
    return [];
  }
}

export function mergeCartItem(items: CartItem[], item: CartItem): CartItem[] {
  return normalizeCartItems([...items, item]);
}

export function updateCartQuantity(items: CartItem[], productId: string, delta: number): CartItem[] {
  return normalizeCartItems(
    items.map((item) =>
      getCartItemKey(item) === productId ? { ...item, quantity: clampCartQuantity(item.quantity + delta) } : item
    )
  );
}

export function removeCartItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((item) => getCartItemKey(item) !== productId);
}

export function getCartRows(items: CartItem[]): CartRow[] {
  return normalizeCartItems(items).flatMap((item) => {
    const product = getProductBySlug(item.productId);
    const option = (item.optionId ? getPurchaseOption(item.optionId) : undefined) ?? standardDirectOption;

    if (!product) {
      const productSnapshot = item.productSnapshot;
      if (!productSnapshot) {
        return [];
      }

      return [
        {
          item,
          product: productSnapshot,
          option,
          unitPriceCents: option.priceCents,
          lineSubtotalCents: option.priceCents * item.quantity
        }
      ];
    }

    const unitPriceCents = option.priceCents;

    return [
      {
        item,
        // Show the name the shopper saw on the product page (the live catalog title saved when it was added).
        product: { ...productToSnapshot(product), ...(item.productSnapshot?.title ? { title: item.productSnapshot.title } : {}) },
        option,
        unitPriceCents,
        lineSubtotalCents: unitPriceCents * item.quantity
      }
    ];
  });
}

function productToSnapshot(product: NonNullable<ReturnType<typeof getProductBySlug>>): CartProductSnapshot {
  return {
    title: product.title,
    sku: product.sku,
    baseSku: product.sku,
    shortDescription: product.shortDescription
  };
}

function normalizeProductSnapshot(value: unknown): CartProductSnapshot | undefined {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const title = readString(row.title);
  const sku = readString(row.sku);
  const shortDescription = readString(row.shortDescription);

  return title && sku && shortDescription
    ? {
        title,
        sku,
        baseSku: readString(row.baseSku),
        finalSku: readString(row.finalSku),
        shortDescription
      }
    : undefined;
}

export function getCartItemKey(item: Pick<CartItem, "productId" | "optionId" | "setup">): string {
  const setup = item.setup ?? {};
  return [
    item.productId,
    item.optionId ?? standardDirectOption.id,
    setup.baseSku ?? "",
    setup.finalSku ?? "",
    setup.purchaseOptionLabel ?? "",
    setup.sizeCode ?? "",
    setup.colorCode ?? "",
    setup.destinationUrl ?? "",
    setup.destinationType ?? "",
    setup.serviceMode ?? "",
    setup.serviceAddon ?? "",
    setup.monthlyPriceCents === undefined ? "" : String(setup.monthlyPriceCents),
    JSON.stringify(setup.multiLinkButtons ?? []),
    setup.multiLinkLinksSkipped === true ? "multilink_skipped" : "",
    setup.multiLinkTextSet === true ? `multilink_text:${setup.multiLinkTitle ?? ""}|${setup.multiLinkDescription ?? ""}` : "",
    setup.multiLinkShowBusinessName === false ? "multilink_hide_name" : "",
    setup.platformSlug ?? "",
    setup.googlePlaceId ?? "",
    setup.businessName ?? "",
    setup.headline ?? "",
    setup.cta ?? "",
    setup.designNotes ?? "",
    setup.logoFileName ?? "",
    setup.logoMediaUrl ?? "",
    setup.logoStorageKey ?? "",
    setup.originalLogoMediaUrl ?? "",
    setup.originalLogoStorageKey ?? "",
    setup.designAssistanceRequested === true ? "design_assistance" : "",
    setup.logoBackgroundMode ?? "",
    setup.logoFitMode ?? "",
    setup.logoOffsetXPercent === undefined ? "" : String(setup.logoOffsetXPercent),
    setup.logoOffsetYPercent === undefined ? "" : String(setup.logoOffsetYPercent),
    setup.generatedQrValue ?? "",
    setup.qrTargetUrl ?? "",
    setup.nfcTargetUrl ?? "",
    setup.frontTemplateUrl ?? "",
    setup.centerAssetUrl ?? "",
    setup.ctaText ?? "",
    setup.fontSizePercent === undefined ? "" : String(setup.fontSizePercent),
    setup.logoSizePercent === undefined ? "" : String(setup.logoSizePercent),
    setup.showBusinessNameOnProof === false ? "hide_business_name" : "",
    setup.rendererVersion ?? "",
    setup.baseTemplateContentHash ?? "",
    setup.logoContentHash ?? "",
    setup.hostedReservationId ?? ""
  ].join("|");
}

function isCartOptionAccepted(option: PurchaseOption, productOptions: PurchaseOption[], hasCatalogProduct: boolean) {
  if (option.id !== "branded_qr_direct") {
    return false;
  }

  if (hasCatalogProduct) {
    return productOptions.some((item) => item.id === option.id);
  }

  return true;
}

function normalizeSetup(value: unknown): CartItem["setup"] {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    proofReceiptId: readString(row.proofReceiptId),
    hostedReservationId: readString(row.hostedReservationId),
    rendererVersion: readString(row.rendererVersion),
    baseTemplateContentHash: readString(row.baseTemplateContentHash),
    logoContentHash: readString(row.logoContentHash),
    productSlug: readString(row.productSlug),
    optionCode: readPurchaseOptionId(row.optionCode),
    baseSku: readString(row.baseSku),
    finalSku: readString(row.finalSku),
    purchaseOptionLabel: readString(row.purchaseOptionLabel),
    sizeCode: readString(row.sizeCode),
    sizeLabel: readString(row.sizeLabel),
    colorCode: readString(row.colorCode),
    colorLabel: readString(row.colorLabel),
    destinationUrl: readString(row.destinationUrl),
    destinationType: readString(row.destinationType),
    serviceMode: row.serviceMode === "DIRECT" || row.serviceMode === "HOSTED" ? row.serviceMode : undefined,
    serviceAddon: readString(row.serviceAddon),
    monthlyPriceCents: typeof row.monthlyPriceCents === "number" && Number.isInteger(row.monthlyPriceCents) ? row.monthlyPriceCents : undefined,
    multiLinkButtons: readMultiLinkButtons(row.multiLinkButtons),
    multiLinkLinksSkipped: row.multiLinkLinksSkipped === true,
    multiLinkTextSet: row.multiLinkTextSet === true ? true : undefined,
    multiLinkTitle: readString(row.multiLinkTitle),
    multiLinkDescription: readString(row.multiLinkDescription),
    multiLinkShowBusinessName: row.multiLinkShowBusinessName === false ? false : undefined,
    platformSlug: readString(row.platformSlug),
    googlePlaceId: readString(row.googlePlaceId),
    googlePlaceName: readString(row.googlePlaceName),
    businessName: readString(row.businessName),
    headline: readString(row.headline),
    cta: readString(row.cta),
    logoFileName: readString(row.logoFileName),
    logoMediaUrl: readString(row.logoMediaUrl),
    logoStorageKey: readString(row.logoStorageKey),
    originalLogoMediaUrl: readString(row.originalLogoMediaUrl),
    originalLogoStorageKey: readString(row.originalLogoStorageKey),
    designAssistanceRequested: row.designAssistanceRequested === true,
    logoBackgroundMode: readString(row.logoBackgroundMode),
    logoFitMode: readString(row.logoFitMode),
    logoOffsetXPercent: readInteger(row.logoOffsetXPercent),
    logoOffsetYPercent: readInteger(row.logoOffsetYPercent),
    generatedQrValue: row.optionCode === "standard_direct" ? undefined : readString(row.generatedQrValue),
    qrTargetUrl: row.optionCode === "standard_direct" ? undefined : readString(row.qrTargetUrl),
    nfcTargetUrl: readString(row.nfcTargetUrl),
    frontTemplateUrl: readString(row.frontTemplateUrl),
    centerAssetUrl: readString(row.centerAssetUrl),
    ctaText: readString(row.ctaText),
    fontSizePercent: readInteger(row.fontSizePercent),
    logoSizePercent: readInteger(row.logoSizePercent),
    showBusinessNameOnProof: typeof row.showBusinessNameOnProof === "boolean" ? row.showBusinessNameOnProof : undefined,
    proofApprovalSnapshot: readRecord(row.proofApprovalSnapshot),
    proofApprovedAt: readString(row.proofApprovedAt),
    proofPreviewData: readRecord(row.proofPreviewData),
    hasQr: row.optionCode === "standard_direct" ? false : typeof row.hasQr === "boolean" ? row.hasQr : undefined,
    nfcOnly: row.optionCode === "standard_direct" ? true : typeof row.nfcOnly === "boolean" ? row.nfcOnly : undefined,
    priceCents: typeof row.priceCents === "number" && Number.isInteger(row.priceCents) ? row.priceCents : undefined,
    designNotes: readString(row.designNotes),
    proofApproved: row.proofApproved === true,
    manualCollectionAcknowledged: row.manualCollectionAcknowledged === true
  };
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readInteger(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}

function readRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function readMultiLinkButtons(value: unknown): CartMultiLinkButton[] | undefined {
  if (!Array.isArray(value)) return undefined;

  const buttons = value.flatMap((item, index): CartMultiLinkButton[] => {
    const row = readRecord(item);
    if (!row) return [];
    const id = readString(row.id);
    const type = readString(row.type);
    const label = readString(row.label);
    const url = readString(row.url);
    const position = readInteger(row.position) ?? index;
    if (!id || !type || !label || !url) return [];

    return [
      {
        id,
        type,
        label,
        url,
        enabled: row.enabled !== false,
        position
      }
    ];
  });

  return buttons.length ? buttons.slice(0, hostedPageButtonLimit).map((button, index) => ({ ...button, position: index })) : undefined;
}

function readPurchaseOptionId(value: unknown): PurchaseOptionId | undefined {
  return value === "standard_direct" || value === "branded_qr_direct" || value === "hosted_multilink" ? value : undefined;
}

export function calculateCartTotalCents(items: CartItem[]): number {
  return getCartRows(items).reduce((sum, row) => sum + row.lineSubtotalCents, 0);
}
