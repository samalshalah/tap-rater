import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ cache: new Map<string, unknown>(), reads: [] as string[], fail: false, title: "Original", invalidate: vi.fn() }));
vi.mock("next/cache", () => ({
  unstable_noStore: vi.fn(),
  unstable_cache: (read: () => Promise<unknown>, keys: string[]) => async () => {
    const key = keys.join(":");
    if (!state.cache.has(key)) state.cache.set(key, await read());
    return state.cache.get(key);
  },
  revalidateTag: (...args: unknown[]) => { state.invalidate(...args); state.cache.clear(); },
}));
const client = vi.hoisted(() => ({ from: (table: string) => ({
  select: () => ({ order: async () => {
    state.reads.push(table);
    return state.fail ? {data:null,error:{message:"unavailable"}} : {data:table === "product_business_uses" ? [] : [{slug:"restaurant-food",title:state.title,is_active:true,sort_order:1}],error:null};
  } }),
  upsert: async (row: {title:string}) => { state.title=row.title; return {error:null}; },
  delete: () => ({eq: async () => ({error:null})}),
}) }));
vi.mock("@/lib/db", () => ({hasSupabaseAdminConfig: () => true, getSupabaseAdmin: () => client}));
import { getPublicBusinessUses, getAdminBusinessUses, saveBusinessUseContent } from "@/lib/admin-business-uses";
import { getPublicStandTypes, saveStandTypeContent } from "@/lib/admin-stand-types";
import { catalogCacheTag } from "@/lib/public-data-cache";
beforeEach(() => { vi.stubEnv("PUBLIC_DATA_CACHE_ENABLED","true"); state.cache.clear(); state.reads=[]; state.title="Original"; state.fail=false; state.invalidate.mockClear(); });
afterEach(() => vi.unstubAllEnvs());
describe("public business and category cache", () => {
  it("reuses public business reads, keeps admin reads fresh, and invalidates saved changes", async () => {
    await getPublicBusinessUses(); await getPublicBusinessUses();
    expect(state.reads).toHaveLength(2);
    await getAdminBusinessUses(); expect(state.reads).toHaveLength(4);
    await saveBusinessUseContent(client, {slug:"restaurant-food",title:"Updated",description:"",shortDescription:"",longContent:"",sortOrder:1,isActive:true,productSlugs:[]});
    expect(state.invalidate).toHaveBeenCalledWith(catalogCacheTag,{expire:0});
    expect((await getPublicBusinessUses())[0].title).toBe("Updated");
    expect(state.reads).toHaveLength(6);
  });
  it("invalidates category edits and does not cache failed database reads as empty lists", async () => {
    state.fail=true; await expect(getPublicStandTypes()).rejects.toThrow("could not be loaded");
    await expect(getPublicBusinessUses()).rejects.toThrow("could not be loaded");
    expect(state.cache.size).toBe(0);
    state.fail=false; await getPublicStandTypes(); const count=state.reads.length;
    await getPublicStandTypes(); expect(state.reads).toHaveLength(count);
    await saveStandTypeContent(client,{slug:"review-stands",title:"Updated category",description:"",shortDescription:"",longContent:"",buyerIntent:"",sortOrder:1,isActive:true});
    expect((await getPublicStandTypes())[0].title).toBe("Updated category");
  });
});
