import { beforeEach, describe, expect, it, vi } from "vitest";

const saveProductContent = vi.fn();
const getProductsForIntegrityCheck = vi.fn();

vi.mock("@/lib/admin-auth", () => ({ requireAdminApi: async () => null }));
vi.mock("@/lib/db", () => ({ hasSupabaseAdminConfig: () => true, getSupabaseAdmin: () => ({}) }));
vi.mock("@/lib/public-data-cache", () => ({ invalidatePublicData: vi.fn(), catalogCacheTag: "catalog" }));
vi.mock("@/lib/cms-repository", () => ({ saveProductContent, deleteProductContentBySlugs: vi.fn(), updateProductContentStatus: vi.fn() }));
vi.mock("@/lib/admin-product-csv-loader", () => ({ getProductsForIntegrityCheck }));

const { POST } = await import("@/app/api/admin/products/route");

const google = { slug: "google-review-stand", sku: "TR-GOOGLE-REV-ST", primaryPlatformSlug: "google", images: [{ src: "/product-galleries/google-custom/tap-rater-custom-google-review-stand-01.webp", alt: "Google stand" }], assetSet: {} };
const body = (images: Array<{ src: string; alt: string }>) => ({
  slug: "yelp-review-stand", title: "Custom Yelp Review Stand with Your Logo & QR Code", seoTitle: "Custom Yelp Review Stand – NFC & QR Code",
  sku: "TR-YELP-STAND", categorySlug: "reviews", primaryPlatformSlug: "yelp", status: "active", isActive: true,
  basePriceCents: 4900, stockStatus: "instock", images
});
const post = (data: unknown) => POST(new Request("http://localhost/api/admin/products", { method: "POST", body: JSON.stringify(data) }));

describe("admin product save", () => {
  beforeEach(() => {
    saveProductContent.mockReset();
    getProductsForIntegrityCheck.mockReset().mockResolvedValue([google]);
  });

  it("refuses to save the Google stand's photo on the Yelp stand and writes nothing", async () => {
    const response = await post(body([{ src: google.images[0].src, alt: "Yelp stand" }]));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/belongs to "google-review-stand"/);
    expect(saveProductContent).not.toHaveBeenCalled();
  });

  it("saves a product with its own photos", async () => {
    const response = await post(body([{ src: "/product-galleries/custom-v3/yelp-review-stand/01-white-background-angled.webp", alt: "Custom Yelp Review Stand" }]));
    expect(response.status).toBe(200);
    expect(saveProductContent).toHaveBeenCalledOnce();
  });

  it("does not save when the catalog cannot be read for the checks", async () => {
    getProductsForIntegrityCheck.mockRejectedValue(new Error("db down"));
    const response = await post(body([{ src: "/product-galleries/custom-v3/yelp-review-stand/01.webp", alt: "Yelp" }]));
    expect(response.status).toBe(503);
    expect(saveProductContent).not.toHaveBeenCalled();
  });
});
