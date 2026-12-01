import { describe, expect, it, vi } from "vitest";
import { bingPresence, breadcrumbHost, breadcrumbUrl, cityOf, cityState, matchListings, nameMatches, phoneDigits, scanListings, scannableDirectories, searchGoogle, unwrapLink, keyDirectorySites } from "@/lib/listing-scan";

const bingo = { business_name: "Bingo Tires & Auto Services", address: "1330 Old Bridge Rd, Woodbridge, VA 22192, USA", phone: "+1 703-555-0142" };

describe("listing scanner matching", () => {
  it("reads phones, city and state, and loose name matches", () => {
    expect(phoneDigits("+1 (703) 555-0142")).toBe("7035550142");
    expect(phoneDigits("555-0142")).toBe("");
    expect(cityState(bingo.address)).toBe("Woodbridge VA");
    expect(cityState("Somewhere")).toBe("");
    expect(cityOf(bingo.address)).toBe("Woodbridge");
    expect(nameMatches("Bingo Tires & Auto Services", "Bingo Tires and Auto - Woodbridge, VA")).toBe(true);
    expect(nameMatches("Bingo Tires & Auto Services", "Jiffy Lube Multicare Woodbridge")).toBe(false);
  });

  it("keeps one result per directory, only when it is clearly this business", () => {
    const found = matchListings([
      { url: "https://www.yelp.com/biz/bingo-tires-woodbridge", title: "Bingo Tires & Auto Services - Woodbridge, VA - Yelp", description: "Call (703) 555-0142" },
      { url: "https://www.yelp.com/biz/bingo-tires-other", title: "Bingo Tires & Auto Services", description: "second Yelp hit is ignored" },
      { url: "https://www.yellowpages.com/woodbridge-va/mip/bingo-tires", title: "Bingo Tires & Auto Services - Woodbridge, VA", description: "Phone: 703-555-9999" },
      { url: "https://www.mapquest.com/us/virginia/bingo-norfolk", title: "Bingo Tires & Auto Services - Norfolk, VA", description: "another location of the same brand" },
      { url: "https://www.bbb.org/us/va/woodbridge/profile/jiffy-lube", title: "Jiffy Lube Multicare", description: "(703) 555-7777" },
      { url: "https://example.com/bingo-tires", title: "Bingo Tires & Auto Services", description: "not a known directory" },
    ], bingo);
    expect(found.map((f) => [f.directory, f.status])).toEqual([["Yelp", "listed"], ["YP.com", "needs_update"]]);
    const yp = found.find((f) => f.status === "needs_update")!;
    expect(yp.phone).toBe("(703) 555-9999");
    expect(yp.note).toContain("(703) 555-0142");
  });
});

describe("listing scanner with opaque Google links", () => {
  const opaque = "https://www.google.com/goto?url=CAESABCDEF123";
  it("reads the site from the breadcrumb, the website name, or the end of the title", () => {
    expect(breadcrumbHost("https://www.yelp.com › biz › bingo-tires")).toBe("yelp.com");
    expect(breadcrumbHost("www.mapquest.com › us › virginia")).toBe("mapquest.com");
    const found = matchListings([
      { url: opaque, title: "Bingo Tires & Auto Services - Woodbridge", description: "", site: "yelp.com", crumb: "https://www.yelp.com › biz › bingo-tires-woodbridge" },
      { url: opaque, title: "Bingo Tires & Auto Services", description: "(703) 555-0142", siteName: "Facebook" },
      { url: opaque, title: "Bingo Tires & Auto Services in Woodbridge, VA - MapQuest", description: "" },
      { url: opaque, title: "Bingo Tires & Auto Services - Norfolk", description: "" },
    ], bingo);
    expect(found.map((f) => f.directory)).toEqual(["Yelp", "Facebook", "MapQuest"]);
    // The saved link is the real page from the breadcrumb, not Google's opaque redirect.
    expect(found[0].url).toBe("https://www.yelp.com/biz/bingo-tires-woodbridge");
    expect(found[1].url).toBe("");
  });
});

describe("listing scanner real links", () => {
  it("builds the real page address from the breadcrumb, or just the site when shortened", () => {
    expect(breadcrumbUrl("https://www.yelp.com › biz › bingo-tires")).toBe("https://www.yelp.com/biz/bingo-tires");
    expect(breadcrumbUrl("https://www.mapquest.com › ... › bingo")).toBe("https://www.mapquest.com");
    expect(breadcrumbUrl("")).toBe("");
  });
});

describe("listing scanner domains", () => {
  it("unwraps Google redirect links to the real page", () => {
    expect(unwrapLink("https://www.google.com/goto?url=https%3A%2F%2Fwww.yelp.com%2Fbiz%2Fbingo&sa=U")).toBe("https://www.yelp.com/biz/bingo");
    expect(unwrapLink("https://www.google.com/url?q=https://www.facebook.com/bingotires&sa=U")).toBe("https://www.facebook.com/bingotires");
    expect(unwrapLink("https://www.google.com/goto?sa=U")).toBe("https://www.google.com/goto?sa=U");
    expect(unwrapLink("https://www.yelp.com/biz/bingo")).toBe("https://www.yelp.com/biz/bingo");
  });

  it("finds directories behind wrapped links when the reported domain is google.com", async () => {
    const env = { DATAFORSEO_LOGIN: "login", DATAFORSEO_PASSWORD: "secret" };
    const fetcher = vi.fn().mockResolvedValue(Response.json({ status_code: 20000, tasks: [{ status_code: 20000, cost: 0.01, result: [{ items: [{ type: "organic", domain: "google.com", url: "https://www.google.com/goto?url=https%3A%2F%2Fwww.yelp.com%2Fbiz%2Fbingo", title: "Bingo Tires & Auto Services - Woodbridge - Yelp", description: "" }] }] }] }));
    const { items } = await searchGoogle("x", fetcher as never, env);
    expect(matchListings(items, bingo).map((f) => [f.directory, f.url])).toEqual([["Yelp", "https://www.yelp.com/biz/bingo"]]);
  });

  it("uses the result's own domain when the link goes through Google", () => {
    const found = matchListings([{ url: "https://www.google.com/url?q=https://www.yelp.com/biz/bingo", domain: "www.yelp.com", title: "Bingo Tires & Auto Services - Woodbridge - Yelp", description: "" }], bingo);
    expect(found.map((f) => f.directory)).toEqual(["Yelp"]);
  });
});

describe("listing scan run", () => {
  const ok = (items: object[], cost = 0.002) => Response.json({ status_code: 20000, tasks: [{ status_code: 20000, cost, result: [{ items }] }] });
  const env = { DATAFORSEO_LOGIN: "login", DATAFORSEO_PASSWORD: "secret" };

  it("searches Google through DataForSEO and keeps organic results only", async () => {
    const fetcher = vi.fn().mockResolvedValue(ok([{ type: "organic", url: "https://www.yelp.com/biz/x", title: "X", description: "" }, { type: "local_pack", url: "https://maps.google.com", title: "pack" }]));
    const result = await searchGoogle('"(703) 555-0142"', fetcher as never, env);
    expect(result.items).toHaveLength(1);
    expect(result.costMicroUsd).toBe(2000);
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toContain("/serp/google/organic/live/advanced");
    expect(JSON.parse(init.body)[0]).toMatchObject({ keyword: '"(703) 555-0142"', location_code: 2840, depth: 50 });
    await expect(searchGoogle("x", fetcher as never, {})).rejects.toThrow(/isn't configured/);
    const slow = vi.fn().mockRejectedValue(Object.assign(new Error("timed out"), { name: "TimeoutError" }));
    await expect(searchGoogle("x", slow as never, env)).rejects.toThrow(/slow right now/);
  });

  it("refuses a second scan within a day and never touches other customers' locations", async () => {
    const sql = vi.fn().mockResolvedValueOnce([]);
    await expect(scanListings({ kind: "customer", email: "owner@example.com" }, "b1", sql as never, vi.fn() as never, env)).rejects.toThrow(/unavailable/);
    const again = vi.fn().mockResolvedValueOnce([{ id: "b1", customer_id: "c1", ...bingo }]).mockResolvedValueOnce([{ created_at: new Date().toISOString() }]);
    await expect(scanListings({ kind: "customer", email: "owner@example.com" }, "b1", again as never, vi.fn() as never, env)).rejects.toThrow(/last day/);
  });

  it("finds the business website in Bing results", () => {
    const items = [{ url: "https://www.yelp.com/biz/bingo", title: "Bingo Tires & Auto Services - Yelp", description: "" }, { url: "https://www.bingotires.com/", title: "Home", description: "" }];
    expect(bingPresence(items, "bingotires.com", "Bingo Tires & Auto Services")).toEqual({ websitePosition: 2, mentions: 1, results: 2 });
    expect(bingPresence(items, null, "Other Shop")).toEqual({ websitePosition: null, mentions: 0, results: 2 });
  });

  it("saves findings without overwriting manual checks, and records the scan", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([{ id: "b1", customer_id: "c1", ...bingo }])
      .mockResolvedValueOnce([])
      .mockResolvedValue([{ created_at: "2026-11-28T22:00:00Z" }]);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(ok([{ type: "organic", url: "https://www.yelp.com/biz/bingo", title: "Bingo Tires & Auto Services - Yelp", description: "(703) 555-0142" }]))
      .mockImplementation(async () => ok([]));
    const result = await scanListings({ kind: "customer", email: "owner@example.com" }, "b1", sql as never, fetcher as never, env);
    expect(fetcher).toHaveBeenCalledTimes(3 + keyDirectorySites.length);
    const bingCall = fetcher.mock.calls.at(-1)!;
    expect(bingCall[0]).toBe("https://api.dataforseo.com/v3/serp/bing/organic/live/advanced");
    expect(JSON.parse(bingCall[1].body)[0]).toMatchObject({ keyword: "Bingo Tires & Auto Services Woodbridge VA", depth: 30 });
    expect(result.bing).toEqual({ websitePosition: null, mentions: 0, results: 0 });
    expect(JSON.parse(fetcher.mock.calls[1][1].body)[0].keyword).toBe('"Bingo Tires & Auto Services" Woodbridge VA');
    expect(result).toMatchObject({ found: 1, needsUpdate: 0, costMicroUsd: 2000 * (3 + keyDirectorySites.length), checked: scannableDirectories.length });
    const siteSearch = JSON.parse(fetcher.mock.calls[2][1].body)[0];
    expect(siteSearch).toMatchObject({ keyword: 'site:yelp.com "Bingo Tires & Auto Services" Woodbridge VA', depth: 10 });
    expect(result.notFound).toHaveLength(scannableDirectories.length - 1);
    const upsert = sql.mock.calls[2][0].join("?");
    expect(upsert).toContain("ON CONFLICT (business_id,directory)");
    expect(upsert).toContain("found_by_scan_at IS NOT NULL OR local_directory_listings.status='not_checked'");
    const reset = sql.mock.calls[3];
    expect(reset[0].join("?")).toContain("SET status='not_checked'");
    expect(reset[0].join("?")).toContain("found_by_scan_at IS NOT NULL");
    expect(reset.slice(1)).toContainEqual(["Yelp"]);
    expect(sql.mock.calls[4][0].join("?")).toContain("INSERT INTO local_listing_scans");
  });
});
