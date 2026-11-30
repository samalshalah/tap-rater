// Only anonymous, unfiltered HTML catalog documents are shared. RSC navigation,
// sessions, preview requests, filters, and all transactional routes stay in Next.
export function publicDocumentCacheKey(request: Request, version: string) {
  const url = new URL(request.url);
  const publicPage = ["/", "/shop", "/business"].includes(url.pathname) || /^\/product\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname);
  if (request.method !== "GET" || !publicPage || url.search ||
      !request.headers.get("accept")?.includes("text/html") ||
      ["cookie", "authorization", "rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch", "next-url", "next-action", "range"].some(name => request.headers.has(name))) return null;
  url.searchParams.set("__public_document_version", version);
  return new Request(url, { headers: { accept: "text/html" } });
}

type DocumentCache = Pick<Cache, "match" | "put">;

export async function cachedPublicDocument(
  request: Request, version: string, cache: DocumentCache,
  render: () => Promise<Response>, waitUntil: (work: Promise<unknown>) => void,
) {
  const key = publicDocumentCacheKey(request, version);
  if (!key) return render();
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) {
    const response = new Response(hit.body, hit);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Public-Document-Cache", "HIT");
    return response;
  }
  const response = await render();
  if (response.status !== 200 || response.headers.has("set-cookie") ||
      !response.headers.get("content-type")?.includes("text/html")) return response;
  const stored = new Response(response.clone().body, response);
  // Catalog documents may lag admin edits by five minutes; checkout reads live data.
  stored.headers.set("Cache-Control", "public, max-age=300");
  stored.headers.delete("vary"); // RSC and every other Next representation bypass above.
  waitUntil(cache.put(key, stored).catch(() => undefined));
  const result = new Response(response.body, response);
  result.headers.set("X-Public-Document-Cache", "MISS");
  return result;
}
