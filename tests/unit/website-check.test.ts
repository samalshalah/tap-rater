import { describe, expect, it } from "vitest";
import { analyzeWebsite, blockedCrawlers, safeSiteUrl, schemaObjects } from "@/lib/website-check";

const location = { business_name: "Jurassic Bark Grooming", address: "2229 Valley Ave, Winchester, VA 22601, USA", phone: "(540) 555-0142" };
const good = `<html><head><title>Jurassic Bark Grooming | Dog Groomer in Winchester, VA</title>
<meta name="viewport" content="width=device-width"><meta name="description" content="Dog grooming in Winchester.">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite","name":"x"},{"@type":["LocalBusiness","PetGrooming"],"name":"Jurassic Bark Grooming","telephone":"+1 540-555-0142","address":{"@type":"PostalAddress","addressLocality":"Winchester"},"openingHoursSpecification":[{"dayOfWeek":"Monday","opens":"09:00"}]}]}</script>
</head><body><h1>Jurassic Bark Grooming</h1><p>Call 540.555.0142 · Winchester, VA</p></body></html>`;

describe("website check", () => {
  it("passes a site with name, phone, city, schema, hours and a phone layout", () => {
    const r = analyzeWebsite({ url: "https://jb.example/", finalUrl: "https://jb.example/", status: 200, html: good, robots: "User-agent: *\nDisallow: /admin" }, location);
    expect(r.findings.filter((f) => f.state !== "pass")).toEqual([]);
    expect(r.score).toBe(100);
  });

  it("explains what's missing on a bare page", () => {
    const r = analyzeWebsite({ url: "http://jb.example/", finalUrl: "http://jb.example/", status: 200, html: "<html><body>Welcome</body></html>", robots: "User-agent: PerplexityBot\nDisallow: /" }, location);
    const state = Object.fromEntries(r.findings.map((f) => [f.id, f.state]));
    expect(state).toMatchObject({ opens: "warn", name: "fail", phone: "fail", city: "fail", schema: "fail", hours: "warn", mobile: "fail", title: "warn", crawlers: "fail" });
    expect(r.findings.find((f) => f.id === "crawlers")?.detail).toBe("robots.txt blocks PerplexityBot, which AI assistants use to read pages when answering, so they can't use your site.");
    expect(r.score).toBeLessThan(30);
  });

  it("only warns when just the AI training bots are blocked", () => {
    const r = analyzeWebsite({ url: "https://jb.example/", finalUrl: "https://jb.example/", status: 200, html: good, robots: "User-agent: GPTBot\nDisallow: /\nUser-agent: Google-Extended\nDisallow: /" }, location);
    const crawlers = r.findings.find((f) => f.id === "crawlers")!;
    expect(crawlers.state).toBe("warn");
    expect(crawlers.detail).toContain("AI training bots (GPTBot, Google-Extended)");
  });

  it("reads which AI crawlers robots.txt blocks", () => {
    expect(blockedCrawlers("User-agent: *\nDisallow: /")).toHaveLength(10);
    expect(blockedCrawlers("User-agent: *\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /")).not.toContain("GPTBot");
    expect(blockedCrawlers("User-agent: ClaudeBot\nUser-agent: PerplexityBot\nDisallow: /\n")).toEqual(["PerplexityBot", "ClaudeBot"]);
    expect(blockedCrawlers("User-agent: *\nDisallow: /private\n")).toEqual([]);
  });

  it("reads JSON-LD, ignoring broken blocks", () => {
    expect(schemaObjects(good).map((o) => o["@type"])).toEqual(["WebSite", ["LocalBusiness", "PetGrooming"]]);
    expect(schemaObjects('<script type="application/ld+json">{oops</script>')).toEqual([]);
  });

  it("only checks public web addresses", () => {
    expect(safeSiteUrl("jurassicbarkgrooming.us")?.toString()).toBe("https://jurassicbarkgrooming.us/");
    for (const bad of ["http://localhost", "http://127.0.0.1", "http://10.0.0.1/x", "ftp://a.com", "https://user:pw@a.com", "http://printer.local", "https://a.com:8080", "http://[::1]/"]) expect(safeSiteUrl(bad)).toBeNull();
  });
});
