import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { migratedProducts } from "@/data/migrated-products";
import { getBusinessUsePageCopy } from "@/lib/business-use-content";
import { getProductPageHighlights } from "@/lib/product-page-content";
import { defaultHomepageContent } from "@/lib/website-content";
import { getDefaultShippingSettings } from "@/lib/shipping-settings";
import { ProductPhysicalDetailsEditor } from "@/components/admin/product-physical-details-editor";
import { ProductCard } from "@/components/product/product-card";
import { customOnlyPublicContent } from "@/lib/custom-only-public-content";

const mocks = vi.hoisted(() => ({ shipping: vi.fn() }));
vi.mock("@/lib/shipping-settings", async original => ({ ...await original<typeof import("@/lib/shipping-settings")>(), getShippingSettings: mocks.shipping }));
import ShippingPage from "@/app/shipping/page";

beforeEach(() => {
  mocks.shipping.mockResolvedValue(getDefaultShippingSettings());
});

describe("content phase 2", () => {
  it("links homepage custom-branding CTAs to eligible catalog products", () => {
    expect(defaultHomepageContent.customBranding.cta.href).toBe("/shop?design=branded");
    expect(defaultHomepageContent.hero.secondaryCta?.href).toBe("/shop?design=branded");
    expect(customOnlyPublicContent({ label: "Customize Yours", href: "https://taprater.com/custom-stands" }))
      .toEqual({ label: "Customize Yours", href: "/shop?design=branded" });
  });

  it.each([
    { description: "Restaurant stands", longContent: "Restaurant stands" },
    { description: "Fallback", shortDescription: " Restaurant stands ", longContent: "RESTAURANT   stands" },
    { description: "Restaurant stands", longContent: "Restaurant\nstands" }
  ])("does not render a repeated solution intro: %j", input => {
    expect(getBusinessUsePageCopy(input).body).toBe("");
  });

  it("removes only a matching leading paragraph, retaining distinct long-form content", () => {
    const input = { description: "Restaurant stands", longContent: "Restaurant stands\r\n\r\nMenus and booking.\n\nMore details." };
    expect(getBusinessUsePageCopy(input)).toEqual({ intro: "Restaurant stands", body: "Menus and booking.\n\nMore details." });
    expect(input.longContent).toContain("Restaurant stands");
    expect(getBusinessUsePageCopy({ description: "Our stands", longContent: "Our stands work indoors." }).body).toBe("Our stands work indoors.");
  });

  it.each([
    ["menu", "menu URL"], ["booking", "booking URL"], ["social", "social profile"],
    ["website", "website link"], ["feedback", "feedback form"]
  ])("uses action-specific product prompts for %s", (destinationType, target) => {
    const product = { ...migratedProducts[0], primaryPlatformSlug: "custom-url", destinationType,
      keyFeatures: undefined, requiresLandingPage: false, productKind: "normal_direct" as const, serviceMode: "basic_redirect" as const };
    const prompt = getProductPageHighlights(product).find(item => item.title === "Simple customer prompt")!;
    expect(prompt.body).toContain(target);
    expect(prompt.body).not.toContain("share their experience");
    const saved = { ...product, keyFeatures: [{ title: "Our prompt", body: "A clear physical prompt helps staff invite customers to share their experience at the right moment." }] };
    expect(getProductPageHighlights(saved)[0].body).toBe(prompt.body);
  });

  it("shows the owner-approved preparation and transit estimates separately from costs", async () => {
    const html = renderToStaticMarkup(await ShippingPage());
    expect(html).toContain("Shipping costs");
    expect(html).toContain("Stand preparation");
    expect(html).not.toContain("Branded preparation");
    expect(html).not.toContain("Shipping timelines");
    expect(html).toContain("Preparation time</h2>");
    expect(html).toContain("prepared in 1 business day");
    expect(html).toContain("3–5 business days after dispatch");
    expect(html).toContain("4–6 business days including preparation");
  });

  it("displays merchant-approved preparation notes, preserving separate lines", async () => {
    mocks.shipping.mockResolvedValue({ ...getDefaultShippingSettings(), handlingTimeText: "Standard: owner-approved estimate.\nBranded: owner-approved estimate." });
    const html = renderToStaticMarkup(await ShippingPage());
    expect(html).toContain("Preparation time</h2>");
    expect(html).toContain("Standard: owner-approved estimate.");
    expect(html).toContain("Branded: owner-approved estimate.");
    expect(html).toContain("whitespace-pre-line");
  });

  it("shows branded option pricing without changing regular catalog prices", () => {
    const product = migratedProducts.find(item => item.slug === "google-review-stand")!;
    const branded = renderToStaticMarkup(createElement(ProductCard, { product, design: "branded" }));
    expect(branded).toContain("$39 · One-time");
    expect(branded).not.toContain(">$39</p>");
    expect(renderToStaticMarkup(createElement(ProductCard, { product }))).toContain("$39 · One-time");
  });
});

describe("admin physical details editor", () => {
  const onChange = vi.fn();
  it("edits existing specs and contents with bounded, labeled fields", () => {
    const html = renderToStaticMarkup(createElement(ProductPhysicalDetailsEditor, {
      specifications: [{ label: "Material", value: "Acrylic" }], includedItems: [{ label: "1 stand", appliesTo: "all" }],
      onSpecificationsChange: onChange, onIncludedItemsChange: onChange
    }));
    expect(html).toContain('aria-label="Specification 1 name"');
    expect(html).toContain('value="Acrylic"');
    expect(html).toContain('maxLength="300"');
    expect(html).toContain('pattern=".*\\S.*"');
    expect(html).toContain('aria-label="Remove specification 1"');
    expect(html).toContain('aria-label="Remove included item 1"');
    expect(html).toContain('value="branded"');
    expect(html).toContain("Branded + QR only");
  });

  it("leaves unconfirmed details empty instead of pre-filling suggested facts", () => {
    const html = renderToStaticMarkup(createElement(ProductPhysicalDetailsEditor, {
      specifications: [], includedItems: [], onSpecificationsChange: onChange, onIncludedItemsChange: onChange
    }));
    expect(html).toContain("No specifications added.");
    expect(html).toContain("No package contents added.");
    expect(html).not.toContain("A4");
    expect(html).not.toContain("Acrylic");
  });

  it("caps additions at the backend's 40-item limit", () => {
    const html = renderToStaticMarkup(createElement(ProductPhysicalDetailsEditor, {
      specifications: Array.from({ length: 40 }, (_, i) => ({ label: `Specification ${i}`, value: "Value" })),
      includedItems: Array.from({ length: 40 }, (_, i) => ({ label: `Item ${i}`, appliesTo: "all" as const })),
      onSpecificationsChange: onChange, onIncludedItemsChange: onChange
    }));
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});
