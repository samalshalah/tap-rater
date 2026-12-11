import { describe, expect, it, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({ link: { enabled: true, customer_id: "c1", business_name: "Jurassic Bark" }, puts: [] as string[] }));
vi.mock("@/lib/google-business/live-review-core", async (original) => ({ ...await original<object>(), authorizedLink: async () => m.link }));
vi.mock("@/lib/admin-media-storage", () => ({ getProductMediaBucket: async () => ({ put: async (key: string) => { m.puts.push(key); } }) }));
vi.mock("@/lib/product-review-photo", () => ({ sanitizeReviewPhoto: (bytes: ArrayBuffer) => bytes }));
import { briefImage, uploadPhoto } from "@/lib/google-business/profile-photos";
import { fetchBriefImage, publicHttps } from "@/lib/post-brief/image-proxy";
import { pickPhoto, type LibraryPhoto, type Topic } from "@/lib/post-agent/topics";

const id = "0183c8fb-0000-4000-8000-000000000001";
const actor = { kind: "customer" as const, email: "owner@example.com" };
const scanned = { url: "https://jb.example/wp-content/bath.jpg", page: "https://jb.example/bath/", alt: "Dog after a bath" };
beforeEach(() => { m.link.enabled = true; m.puts = []; });

describe("importing website photos", () => {
  it("only photos the location's own scan found can be imported", async () => {
    const sql = vi.fn().mockResolvedValueOnce([scanned]).mockResolvedValueOnce([]);
    expect(await briefImage(id, scanned.url, sql as never)).toEqual(scanned);
    expect(sql.mock.calls[0][0].join("?")).toContain("jsonb_array_elements");
    await expect(briefImage(id, "https://elsewhere.example/x.jpg", sql as never)).rejects.toThrow(/isn't in the location's website scan/);
  });

  it("saves where the photo came from, and won't import it twice", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "photo.jpg", { type: "image/jpeg" });
    const sql = vi.fn().mockResolvedValueOnce([scanned]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await uploadPhoto(actor, id, file, "ADDITIONAL", sql as never, scanned.url)).toMatchObject({ public_url: expect.stringContaining("/api/media/profile-photo/") });
    const insert = sql.mock.calls[2];
    expect(insert[0].join("?")).toContain("source_url,source_page,label");
    expect(insert.slice(-3)).toEqual([scanned.url, scanned.page, scanned.alt]);
    expect(m.puts).toHaveLength(1);
    const twice = vi.fn().mockResolvedValueOnce([scanned]).mockResolvedValueOnce([{ id: "p1" }]);
    await expect(uploadPhoto(actor, id, file, "ADDITIONAL", twice as never, scanned.url)).rejects.toThrow(/already in the library/);
    expect(m.puts).toHaveLength(1);
    // A normal upload is unchanged.
    const plain = vi.fn().mockResolvedValueOnce([]);
    await uploadPhoto(actor, id, file, "ADDITIONAL", plain as never);
    expect(plain.mock.calls[0][0].join("?")).not.toContain("source_url");
  });

  it("fetches only real images from public https hosts, up to 8 MB", async () => {
    expect([publicHttps("https://jb.example/a.jpg"), publicHttps("http://jb.example/a.jpg"), publicHttps("https://127.0.0.1/a.jpg"), publicHttps("https://localhost/a.jpg"), publicHttps("https://[::1]/a.jpg")]).toEqual([true, false, false, false, false]);
    const sql = () => vi.fn().mockResolvedValue([scanned]);
    const ok = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/webp" } }));
    expect(await fetchBriefImage(actor, id, scanned.url, sql() as never, ok as never)).toMatchObject({ type: "image/webp" });
    const html = vi.fn().mockResolvedValue(new Response("<html>", { headers: { "content-type": "text/html" } }));
    await expect(fetchBriefImage(actor, id, scanned.url, sql() as never, html as never)).rejects.toThrow(/isn’t a photo/);
    const huge = vi.fn().mockResolvedValue(new Response("x", { headers: { "content-type": "image/jpeg", "content-length": String(9 * 1024 * 1024) } }));
    await expect(fetchBriefImage(actor, id, scanned.url, sql() as never, huge as never)).rejects.toThrow(/larger than 8 MB/);
    const internal = vi.fn().mockResolvedValue([{ ...scanned, url: "https://10.0.0.5/a.jpg" }]);
    await expect(fetchBriefImage(actor, id, "https://10.0.0.5/a.jpg", internal as never, ok as never)).rejects.toThrow(/can’t be used/);
    const down = vi.fn().mockRejectedValue(new Error("timeout"));
    await expect(fetchBriefImage(actor, id, scanned.url, sql() as never, down as never)).rejects.toThrow(/didn’t send this photo/);
  });
});

describe("photos for AI posts", () => {
  const bath: Topic = { key: "service:bath service", kind: "service", name: "Bath Service", details: "", url: "https://jb.example/bath/", price: "" };
  const photos: LibraryPhoto[] = [
    { url: "u1", label: "Studio front", page: "https://jb.example/" },
    { url: "u2", label: "Poodle haircut", page: "https://jb.example/haircuts/" },
    { url: "u3", label: "", page: "https://jb.example/bath" },
    { url: "u4", label: "Fresh bath for a lab", page: "" },
  ];

  it("prefer a photo from the topic's own page, then one that mentions the topic", () => {
    expect(pickPhoto(bath, photos, [])?.url).toBe("u3");
    expect(pickPhoto(bath, photos, ["u3"])?.url).toBe("u4");
    expect(pickPhoto({ ...bath, name: "Nail Trimming", url: "" }, photos, ["u1"])?.url).toBe("u2");
  });

  it("don't repeat a photo from the last 3 posts while others exist; none for remembrance days or an empty library", () => {
    expect(pickPhoto(bath, photos, ["u3", "u4", "u1"])?.url).toBe("u2");
    expect(pickPhoto(bath, [photos[2]], ["u3"])?.url).toBe("u3");
    expect(pickPhoto({ ...bath, kind: "holiday", mood: "honor" }, photos, [])).toBeNull();
    expect(pickPhoto(bath, [], [])).toBeNull();
  });
});

describe("the import screen", () => {
  it("keeps the Add button clickable so it can say what is missing, instead of staying grey", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { WebsitePhotoImport } = await import("@/components/account/website-photo-import");
    const html = renderToStaticMarkup(createElement(WebsitePhotoImport, { businessId: id, images: [{ ...scanned, width: 800, height: 600 }] as never, imported: [], onImported: () => {} }));
    const button = html.match(/<button[^>]*>(?:(?!<\/button>).)*Add photos to the library/)?.[0] ?? "";
    expect(button).not.toBe("");
    expect(button).not.toContain("disabled");
    expect(html).toContain("These are the business’s own photos");
  });
});

describe("choosing a post photo", () => {
  it("shows the library as thumbnails, not a list of names, and keeps a photo that's no longer in the library", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { PhotoPicker } = await import("@/components/account/google-profile-posts");
    const choices = [{ url: "https://taprater.com/api/media/profile-photo/a", label: "Grooming kennels" }];
    const html = renderToStaticMarkup(createElement(PhotoPicker, { value: "https://taprater.com/api/media/profile-photo/old", choices, onChange: () => {} }));
    expect(html).not.toContain("<select");
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html).toContain('alt="Grooming kennels"');
    expect(html).toContain('alt="Current photo"');
    expect(html).toMatch(/aria-checked="true"[^>]*title="Current photo"/);
  });
});
