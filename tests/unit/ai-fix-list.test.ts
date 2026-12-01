import { describe, expect, it } from "vitest";
import { buildAiFixes, isRivalSite } from "@/lib/ai-fix-list";
import { directoryForDomain } from "@/lib/directory-domains";

const src = (domain: string) => ({ domain, url: `https://${domain}/x` });
const checks = [
  { engine: "gemini", keyword: "dog grooming", businesses: ["Ridgeside K9 Grooming", "Paws-N-All Mobile Grooming Salon"], sources: [src("ridgesidek9grooming.com"), src("winchester.hometownguru.com"), src("paws-n-all.com"), src("yelp.com")] },
  { engine: "gemini", keyword: "pet grooming", businesses: ["Posh Pets Boutique"], sources: [src("winchester.hometownguru.com"), src("facebook.com")] },
  { engine: "chatgpt", keyword: "dog groomer", businesses: ["Sweet Pea Groomery, LLC"], sources: [src("jurassicbarkgrooming.us"), src("vetlookup.org"), src("bbb.org")] },
];
const listings = [{ directory: "Facebook", status: "listed", url: "https://facebook.com/jb" }, { directory: "BBB", status: "needs_update", url: "https://bbb.org/jb" }, { directory: "Yelp", status: "missing", url: "" }];

describe("AI fix list", () => {
  it("knows directory and rival websites", () => {
    expect(directoryForDomain("www.yelp.com")).toBe("yelp");
    expect(directoryForDomain("m.facebook.com")).toBe("facebook");
    expect(directoryForDomain("hometownguru.com")).toBeUndefined();
    expect(isRivalSite("ridgesidek9grooming.com", ["Ridgeside K9 Grooming"])).toBe(true);
    expect(isRivalSite("paws-n-all.com", ["Paws-N-All Mobile Grooming Salon"])).toBe(true);
    expect(isRivalSite("winchester.hometownguru.com", ["Ridgeside K9 Grooming"])).toBe(false);
  });

  it("turns cited sites into actions, fixes first", () => {
    const fixes = buildAiFixes(checks, listings, "https://jurassicbarkgrooming.us");
    expect(fixes.map((f) => [f.state, f.title])).toEqual([
      ["fix", "Fix your BBB listing"],
      ["todo", "Get mentioned on winchester.hometownguru.com"],
      ["todo", "Get listed on Yelp"],
      ["todo", "Get mentioned on vetlookup.org"],
      ["ok", "Make your website easy for AI to read"],
      ["ok", "Keep your Facebook listing up to date"],
    ]);
    expect(fixes[1].detail).toBe("Gemini uses this site for 2 keywords. Ask to be added, or claim your page if it has one.");
    expect(fixes[4].detail).toContain("ridgesidek9grooming.com, paws-n-all.com");
    expect(fixes[4].detail).toContain("Your website is cited for 1 keyword too.");
  });

  it("is empty when the AIs cited nothing", () => {
    expect(buildAiFixes([], [], "")).toEqual([]);
  });
});
