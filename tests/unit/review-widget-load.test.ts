import { afterEach, describe, expect, it, vi } from "vitest";
import { loadWidget, prefetchWidget } from "@/components/account/review-widget-load";

const ok = (body: unknown) => ({ ok: true, json: async () => body });

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("website widget loading", () => {
  it("reuses the early request once, then asks again", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(ok({ key: "first" })).mockResolvedValueOnce(ok({ key: "second" }));
    vi.stubGlobal("fetch", fetch);
    prefetchWidget("b1");
    prefetchWidget("b1");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await loadWidget("b1", false)).toEqual({ key: "first" });
    expect(await loadWidget("b1", false)).toEqual({ key: "second" });
    expect(fetch.mock.calls[0][0]).toBe("/api/account/reviews/widget?businessId=b1");
  });

  it("gives up on a stalled request instead of loading forever", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))))));
    const result = loadWidget("b2", true);
    const settled = expect(result).rejects.toThrow("taking too long");
    await vi.advanceTimersByTimeAsync(10000);
    await settled;
  });
});
