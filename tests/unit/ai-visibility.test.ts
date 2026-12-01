import { describe, expect, it, vi } from "vitest";
import { aiQuestion, askAi, checkLocation, findMention, pickModel, recommendedNames } from "@/lib/ai-visibility";
import { summarizeAiChecks } from "@/components/account/heatmap-ai-visibility";

const answer = `Here are some of the best dog groomers in Winchester, VA:

1. **The Dog House (Grooming Gals)** – Highly rated for gentle handling.
2. **Jurassic Bark Grooming** - Known for spa packages and friendly staff.
3. [Creekside Grooming](https://creekside.example): convenient location.
4. Classy Critters (Valley Ave) – small and personal.`;
const location = { business_name: "Jurassic Bark Grooming in Winchester", address: "2229 Valley Ave, Winchester, VA 22601, USA", website_url: "https://jurassicbark.example" };
const env = { DATAFORSEO_LOGIN: "l", DATAFORSEO_PASSWORD: "p" };

describe("AI visibility", () => {
  it("asks the customer's question in their city", () => {
    expect(aiQuestion("dog groomers", "Winchester VA")).toBe("What are the best dog groomers in Winchester VA? Recommend the top local businesses as a numbered list, most recommended first, with one short reason each.");
  });

  it("reads business names from the numbered list", () => {
    expect(recommendedNames(answer)).toEqual(["The Dog House (Grooming Gals)", "Jurassic Bark Grooming", "Creekside Grooming", "Classy Critters"]);
  });

  it("finds the business and its position, and lists the others", () => {
    const r = findMention({ text: answer, sources: [], costMicroUsd: 30000 }, location);
    expect(r).toMatchObject({ mentioned: true, position: 2 });
    expect(r.businesses).toEqual(["The Dog House (Grooming Gals)", "Creekside Grooming", "Classy Critters"]);
  });

  it("doesn't count a similar-sounding competitor as the business", () => {
    const r = findMention({ text: "1. **Bark Avenue Grooming** – great\n2. **Jurassic Pet Spa** – ok", sources: [], costMicroUsd: 0 }, location);
    expect(r).toMatchObject({ mentioned: false, position: null });
  });

  it("counts the business website among the cited sources as a mention", () => {
    const r = findMention({ text: "Many options exist.", sources: [{ title: "Jurassic Bark", url: "https://jurassicbark.example/", domain: "jurassicbark.example" }], costMicroUsd: 0 }, location);
    expect(r).toMatchObject({ mentioned: true, position: null });
  });

  it("picks a model DataForSEO still offers with web search", () => {
    const m = (model_name: string, web_search_supported = true) => ({ model_name, web_search_supported });
    expect(pickModel("gemini", [m("gemini-2.5-flash"), m("gemini-3-flash")])).toBe("gemini-2.5-flash");
    expect(pickModel("gemini", [m("gemini-2.5-pro"), m("gemini-3-flash"), m("gemini-3.1-flash"), m("gemini-3.5-flash", false), m("gemini-3.1-flash-lite")])).toBe("gemini-3.1-flash");
    expect(pickModel("chatgpt", [m("gpt-4o"), m("gpt-5-mini")])).toBe("gpt-5-mini");
    expect(pickModel("gemini", [])).toBe("gemini-2.5-flash");
    // Never a large Claude model: only Haiku, newest first, ignoring date suffixes.
    expect(pickModel("claude", [m("claude-opus-5"), m("claude-sonnet-5"), m("claude-haiku-4-5-20251001"), m("claude-haiku-5")])).toBe("claude-haiku-5");
    expect(pickModel("claude", [m("claude-opus-5"), m("claude-haiku-4-5")])).toBe("claude-haiku-4-5");
    expect(pickModel("claude", [m("claude-opus-5")])).toBe("claude-haiku-4-5");
    expect(pickModel("perplexity", [m("sonar-reasoning-pro"), m("sonar-pro"), m("sonar")])).toBe("sonar");
  });

  it("calls DataForSEO with web search on and reads text, sources and cost", async () => {
    const body = { status_code: 20000, tasks: [{ status_code: 20000, cost: 0.0362, result: [{ items: [{ type: "message", sections: [{ text: answer, annotations: [{ title: "yelp.com", url: "https://vertexaisearch.cloud.google.com/x", direct_url: "https://www.yelp.com/biz/x" }, { title: "yelp.com", url: "https://www.yelp.com/biz/y" }] }] }] }] }] };
    const models = (names: string[]) => new Response(JSON.stringify({ status_code: 20000, tasks: [{ status_code: 20000, result: names.map((model_name) => ({ model_name, web_search_supported: true })) }] }));
    const fetcher = vi.fn((url: string) => Promise.resolve(url.endsWith("/models") ? models(["gemini-2.0-flash", "gemini-3-flash"]) : new Response(JSON.stringify(body))));
    const r = await askAi("gemini", "dog groomers", "Winchester VA", fetcher as never, env);
    const [url, init] = fetcher.mock.calls[1] as unknown as [string, RequestInit];
    expect(fetcher.mock.calls[0][0]).toBe("https://api.dataforseo.com/v3/ai_optimization/gemini/llm_responses/models");
    expect(url).toBe("https://api.dataforseo.com/v3/ai_optimization/gemini/llm_responses/live");
    expect(JSON.parse(String(init.body))[0]).toMatchObject({ model_name: "gemini-3-flash", web_search: true });
    expect(r.sources).toEqual([{ title: "yelp.com", url: "https://www.yelp.com/biz/x", domain: "yelp.com" }]);
    expect(r.costMicroUsd).toBe(36200);
    const chat = vi.fn((url: string) => Promise.resolve(url.endsWith("/models") ? models(["gpt-4.1-mini"]) : new Response(JSON.stringify({ status_code: 20000, tasks: [{ status_code: 20000, cost: 0.03, result: [{ items: [] }] }] }))));
    await askAi("chatgpt", "dog groomers", "Winchester VA", chat as never, env);
    expect(JSON.parse(String((chat.mock.calls[1] as unknown as [string, RequestInit])[1].body))[0]).toMatchObject({ model_name: "gpt-4.1-mini", web_search: true, web_search_country_iso_code: "US", web_search_city: "Winchester" });
  });

  it("asks Perplexity without the web search switch and Claude with it, and joins Claude's split text", async () => {
    const reply = (sections: unknown[], extra = {}) => new Response(JSON.stringify({ status_code: 20000, tasks: [{ status_code: 20000, cost: 0.01, result: [{ items: [{ type: "message", sections }], ...extra }] }] }));
    const models = (name: string) => new Response(JSON.stringify({ status_code: 20000, tasks: [{ status_code: 20000, result: [{ model_name: name, web_search_supported: true }] }] }));
    const pplx = vi.fn((url: string) => Promise.resolve(url.endsWith("/models") ? models("sonar") : reply([{ text: "1. **Jurassic Bark Grooming** – good", annotations: null }], { search_results: [{ title: "Yelp", url: "https://www.yelp.com/biz/jb" }] })));
    const p = await askAi("perplexity", "dog groomers", "Winchester VA", pplx as never, env);
    const pBody = JSON.parse(String((pplx.mock.calls[1] as unknown as [string, RequestInit])[1].body))[0];
    expect(pplx.mock.calls[1][0]).toBe("https://api.dataforseo.com/v3/ai_optimization/perplexity/llm_responses/live");
    expect(pBody).toMatchObject({ model_name: "sonar", web_search_country_iso_code: "US" });
    expect(pBody).not.toHaveProperty("web_search");
    expect(p.sources).toEqual([{ title: "Yelp", url: "https://www.yelp.com/biz/jb", domain: "yelp.com" }]);
    const claude = vi.fn((url: string) => Promise.resolve(url.endsWith("/models") ? models("claude-haiku-4-5") : reply([{ text: "I'll search for you.", annotations: null }, { text: "1. **Jurassic Bark", annotations: null }, { text: " Grooming** – good", annotations: [{ title: "bbb.org", url: "https://www.bbb.org/x" }] }])));
    const c = await askAi("claude", "dog groomers", "Winchester VA", claude as never, env);
    expect(JSON.parse(String((claude.mock.calls[1] as unknown as [string, RequestInit])[1].body))[0]).toMatchObject({ model_name: "claude-haiku-4-5", web_search: true, web_search_country_iso_code: "US", web_search_city: "Winchester" });
    expect(c.text).toBe("I'll search for you.\n\n1. **Jurassic Bark Grooming** – good");
    expect(c.sources.map((x) => x.domain)).toEqual(["bbb.org"]);
  });

  it("never pays twice for a keyword and AI in the same week", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([{ id: "b1", customer_id: "c1", ...location }])
      .mockResolvedValueOnce([{ keyword: "dog grooming" }])
      .mockResolvedValueOnce(["chatgpt", "gemini", "perplexity", "claude"].map((engine) => ({ keyword: "dog grooming", engine })));
    const fetcher = vi.fn();
    expect(await checkLocation(sql as never, "b1", { fetcher: fetcher as never, env })).toMatchObject({ checked: 0, alreadyChecked: true });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("stops at the monthly spending limit", async () => {
    const sql = vi.fn()
      .mockResolvedValueOnce([{ id: "b1", customer_id: "c1", ...location }])
      .mockResolvedValueOnce([{ keyword: "dog grooming" }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ spent: 19_990_000 }]);
    await expect(checkLocation(sql as never, "b1", { fetcher: vi.fn() as never, env })).rejects.toMatchObject({ status: 429 });
  });

  it("summarizes the latest week with a trend against the week before", () => {
    const c = (week: string, engine: "chatgpt" | "gemini", mentioned: boolean, position: number | null = null) => ({ keyword: "dog grooming", engine, week, mentioned, position, businesses: [], sources: [], answer: "" });
    const s = summarizeAiChecks([c("2026-12-07", "chatgpt", true, 2), c("2026-12-07", "gemini", false), c("2026-11-30", "chatgpt", false)], ["dog grooming", "cat grooming"]);
    expect(s.latest).toBe("2026-12-07");
    expect(s.totals.slice(0, 2)).toEqual([{ engine: "chatgpt", label: "ChatGPT", mentioned: 1, checked: 1 }, { engine: "gemini", label: "Gemini", mentioned: 0, checked: 1 }]);
    expect(s.totals.slice(2).map((t) => [t.label, t.checked])).toEqual([["Perplexity", 0], ["Claude", 0]]);
    expect(s.rows[0].cells[0]).toMatchObject({ now: { position: 2 }, before: { mentioned: false } });
  });
});
