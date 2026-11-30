import { describe, expect, it, vi } from "vitest";
import { cachedPublicDocument, publicDocumentCacheKey } from "@/lib/public-document-cache";

const request = (path = "/shop", headers = {}) => new Request(`https://taprater.com${path}`, { headers: { accept: "text/html", ...headers } });
describe("anonymous catalog document cache", () => {
  it.each(["/", "/shop", "/business", "/product/google-review-stand", "/product/yelp-review-stand"])("isolates the public document %s by path and release", path => {
    expect(new URL(publicDocumentCacheKey(request(path), "release-2")!.url).pathname).toBe(path);
  });
  it.each(["/product/google-review-stand?addon=multilink", "/product/google-review-stand?setup=review", "/product/google-review-stand/private", "/product/google%2freview", "/?preview=true"])("does not cache personalized or nested product path %s", path => {
    expect(publicDocumentCacheKey(request(path), "v1")).toBeNull();
  });
  it.each(["/cart", "/checkout", "/account", "/api/site", "/shop?q=yelp", "/business/healthcare", "/shop?__public_document_version=other"])("does not share %s", path => {
    expect(publicDocumentCacheKey(request(path), "v1")).toBeNull();
  });
  it.each(["cookie", "authorization", "rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-url", "next-action", "range"])("bypasses %s requests", header => {
    expect(publicDocumentCacheKey(request("/shop", { [header]: "value" }), "v1")).toBeNull();
  });
  it("separates releases and rejects non-HTML / mutations", () => {
    expect(publicDocumentCacheKey(request(), "v1")?.url).not.toBe(publicDocumentCacheKey(request(), "v2")?.url);
    expect(publicDocumentCacheKey(request("/shop", { accept: "text/x-component" }), "v1")).toBeNull();
    expect(publicDocumentCacheKey(new Request(request(), { method: "POST" }), "v1")).toBeNull();
  });
  it("reuses rendered HTML without caching it in the browser", async () => {
    const entries = new Map<string, Response>();
    const cache = { match: vi.fn(async (key: RequestInfo | URL) => entries.get((key as Request).url)?.clone()), put: vi.fn(async (key: RequestInfo | URL, value: Response) => { entries.set((key as Request).url, value); }) };
    const work: Promise<unknown>[] = [];
    const render = vi.fn(async () => new Response("<h1>Shop</h1>", { headers: { "content-type": "text/html", "cache-control": "private, no-store", "content-security-policy": "default-src 'self'", vary: "RSC" } }));
    await cachedPublicDocument(request(), "v1", cache, render, task => work.push(task));
    await Promise.all(work);
    const response = await cachedPublicDocument(request(), "v1", cache, render, task => work.push(task));
    expect(render).toHaveBeenCalledTimes(1);
    expect(await response.text()).toBe("<h1>Shop</h1>");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-security-policy")).toBe("default-src 'self'");
    expect(response.headers.get("x-public-document-cache")).toBe("HIT");
    expect([...entries.values()][0].headers.get("cache-control")).toBe("public, max-age=300");
  });
  it.each([
    new Response("error", { status: 500 }),
    new Response("session", { headers: { "content-type": "text/html", "set-cookie": "session=private" } }),
    new Response("rsc", { headers: { "content-type": "text/x-component" } }),
  ])("does not cache errors, sessions, or non-HTML", async response => {
    const cache = { match: vi.fn(async () => undefined), put: vi.fn() };
    await cachedPublicDocument(request(), "v1", cache, async () => response, () => {});
    expect(cache.put).not.toHaveBeenCalled();
  });
  it("serves an aging page immediately and refreshes it in the background", async () => {
    const hit = new Response("old", { headers: { "content-type": "text/html", "X-Public-Document-Stored-At": String(Date.now() - 61_000) } });
    const cache = { match: vi.fn(async () => hit), put: vi.fn(async (_key: RequestInfo | URL, _response: Response) => {}) };
    const work: Promise<unknown>[] = [];
    let finish!: (response: Response) => void;
    const response = await cachedPublicDocument(request(), "v1", cache, () => new Promise(resolve => { finish = resolve; }), task => work.push(task));
    expect(await response.text()).toBe("old");
    expect(cache.put).not.toHaveBeenCalled();
    finish(new Response("fresh", { headers: { "content-type": "text/html" } }));
    await Promise.all(work);
    expect(await cache.put.mock.calls[0][1].text()).toBe("fresh");
  });
});
