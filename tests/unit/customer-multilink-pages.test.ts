import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "@/app/account/(workspace)/page";
import AccountMultiLinkPage from "@/app/account/(workspace)/multilink/page";
import AccountStandsPage from "@/app/account/(workspace)/stands/page";
import type { CustomerPortalData, CustomerPortalStand } from "@/lib/customer-portal";

const { getCustomerPortal, getHostedPageEditorContext, manager } = vi.hoisted(() => ({
  getCustomerPortal: vi.fn(), getHostedPageEditorContext: vi.fn(), manager: vi.fn()
}));
vi.mock('@/lib/customer-stand-registry',async original=>({...await original<object>(),customerStandRegistry:async()=>[]}));
vi.mock('@/lib/customer-marketing-access',()=>({hasCustomerMarketingAccess:async()=>false}));
vi.mock('@/lib/customer-workspace-experience',()=>({getCustomerWorkspaceExperience:async()=>({configured:true,service:false,multilink:true})}));
vi.mock("@/lib/customer-auth", () => ({ requireCustomer: async () => ({ email: "owner@example.com" }) }));
vi.mock("@/components/account/account-shell", () => ({ AccountShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/lib/customer-portal", async (importOriginal) => ({ ...await importOriginal<object>(), getCustomerPortal }));
vi.mock("@/lib/hosted-page-editor", () => ({ getHostedPageEditorContext }));
vi.mock("@/components/account/customer-stands-manager", () => ({ CustomerStandsManager: (props: unknown) => { manager(props); return createElement("div"); } }));

const stand: CustomerPortalStand = {
  id: "stand-1", orderId: "order-1", orderReference: "order-1", lineItemIndex: 0,
  title: "Google Review Stand", quantity: 1, kind: "multilink", paymentStatus: "paid",
  proofStatus: "not_needed", productionStatus: "completed", shippingStatus: "delivered",
  primaryActionLabel: "Manage links", primaryActionHref: "/account/stands", multiLinkSetupPending: false
};

function portal(stands: CustomerPortalStand[]): CustomerPortalData {
  return {
    configured: true, customer: { id: "customer-1", email: "owner@example.com" },
    businesses: [], devices: [], orders: [], invoices: [], stands,
    subscriptions: ["PAGE1", "PAGE2"].map((code) => ({
      id: code, permanentCode: code, hostedPageUrl: `https://taprater.com/p/${code}`,
      status: "active", lifecycleStatus: "ACTIVE", cancelAtPeriodEnd: false, billingProfileAvailable: true
    }))
  };
}

beforeEach(() => vi.resetAllMocks());

describe("customer Multi-Link dashboard and editor mapping", () => {
  it("shows two pages, not four order lines, and no expired setup reminder", async () => {
    getCustomerPortal.mockResolvedValue(portal([
      { ...stand, hostedPageCode: "PAGE1", paymentStatus: "refunded" },
      { ...stand, id: "stand-2", hostedPageCode: "PAGE2" },
      { ...stand, id: "stand-3", paymentStatus: "expired" },
      { ...stand, id: "stand-4", paymentStatus: "expired" }
    ]));
    const html = renderToStaticMarkup(await AccountPage());
    expect(html).toContain("2 pages · 2 active");
    expect(html).not.toContain("Multi-Link setup is pending");
    expect(html).toContain('href="/account/multilink">Manage</a>');
  });

  it("retains a real paid provisioning reminder", async () => {
    getCustomerPortal.mockResolvedValue(portal([{ ...stand, multiLinkSetupPending: true }]));
    expect(renderToStaticMarkup(await AccountPage())).toContain("Multi-Link setup is pending");
  });

  it("never loads the default editor for a stand without a page code", async () => {
    const stands = [
      { ...stand, hostedPageCode: "PAGE1", paymentStatus: "refunded" },
      { ...stand, id: "expired", paymentStatus: "expired" },
      { ...stand, id: "pending", multiLinkSetupPending: true },
      { ...stand, id: "url-only", hostedPageUrl: "https://taprater.com/p/PAGE2" }
    ];
    getCustomerPortal.mockResolvedValue(portal(stands));
    const page = { id: "page-1", code: "PAGE1" };
    getHostedPageEditorContext.mockResolvedValue({ configured: true, page });
    renderToStaticMarkup(await AccountStandsPage());
    expect(getHostedPageEditorContext).toHaveBeenCalledExactlyOnceWith("owner@example.com", "PAGE1");
    expect(manager).toHaveBeenCalledWith(expect.objectContaining({ stands, hostedPages: { "stand-1": page } }));
  });

  it("loads an owned page even when its original order line is missing", async () => {
    getCustomerPortal.mockResolvedValue(portal([]));
    getHostedPageEditorContext.mockImplementation(async (_email, code) => ({configured: true, page: {code}}));
    renderToStaticMarkup(await AccountStandsPage());
    expect(getHostedPageEditorContext).toHaveBeenCalledWith("owner@example.com", "PAGE1");
    expect(getHostedPageEditorContext).toHaveBeenCalledWith("owner@example.com", "PAGE2");
    expect(manager.mock.calls[0][0].stands).toHaveLength(2);
    expect(manager.mock.calls[0][0].hostedPages["page-PAGE2"].code).toBe("PAGE2");
  });

  it.each([null, { code: "WRONG_PAGE" }])("does not attach a missing or mismatched page: %j", async (page) => {
    const stands = [{ ...stand, hostedPageCode: "PAGE1" }];
    getCustomerPortal.mockResolvedValue(portal(stands));
    getHostedPageEditorContext.mockResolvedValue({ configured: true, page });
    renderToStaticMarkup(await AccountStandsPage());
    expect(manager).toHaveBeenCalledWith(expect.objectContaining({ stands: expect.arrayContaining(stands), hostedPages: {} }));
  });
});

it('the dedicated Multi-Link page shows one licence card per page, loading only owned editors',async()=>{
 getCustomerPortal.mockResolvedValue(portal([{...stand,kind:'standard'}]));
 getHostedPageEditorContext.mockImplementation(async(_email,code)=>({configured:true,page:{code,businessName:'Biz',draft:{businessName:'Biz',headline:'Rate Your Experience',buttons:[],appearance:{}}}}));
 const html=renderToStaticMarkup(await AccountMultiLinkPage({}));
 expect(html).toContain('2 licences · 0 live');
 expect(html.match(/Multi-Link licence"/g)).toHaveLength(2);
 expect(html).toContain('Rate Your Experience');expect(html).toContain('Add your links');
 expect(getHostedPageEditorContext.mock.calls.every(([email])=>email==='owner@example.com')).toBe(true);
});

it('shows a single card when several stand units share a page',async()=>{
 getCustomerPortal.mockResolvedValue(portal([{...stand,id:'unit1',hostedPageCode:'PAGE1'},{...stand,id:'unit2',hostedPageCode:'PAGE1'}]));
 getHostedPageEditorContext.mockImplementation(async(_email,code)=>({configured:true,page:{code,businessName:'Biz',draft:{businessName:'Biz',buttons:[],appearance:{}}}}));
 const html=renderToStaticMarkup(await AccountMultiLinkPage({}));
 expect(html.match(/Multi-Link licence"/g)).toHaveLength(2);expect(html).toContain('2 stands');
 expect(getHostedPageEditorContext.mock.calls.filter(([,code])=>code==='PAGE1')).toHaveLength(1);
});
