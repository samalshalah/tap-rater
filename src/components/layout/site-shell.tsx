"use client";

import { CheckoutFooter } from "@/components/layout/checkout-footer";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { usePathname } from "next/navigation";
import { PrismaticMotionProvider } from "@/components/prismatic/motion";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith("/admin")) {
    return <div className="tr-prismatic-admin min-h-screen bg-soft">{children}</div>;
  }

  if (pathname.startsWith("/admin") || (pathname.startsWith("/account") && !["/account/login", "/account/activate", "/account/forgot-password", "/account/reset-password"].includes(pathname))) {
    return <div className={`min-h-screen bg-soft ${pathname.startsWith("/account") ? "tr-prismatic-account" : ""}`}>{children}</div>;
  }

  if(pathname==='/google-reviews/setup')return children;
  // Shared heat map reports are for the owner's clients: the report alone, without the shop's header and footer.
  if(pathname.startsWith('/heatmap-report/'))return <div className="min-h-screen bg-soft">{children}</div>;

  const purchasing = pathname === "/cart" || pathname.startsWith("/checkout");
  const mobileTabs = !purchasing && !pathname.startsWith("/p/");
  return (
    <PrismaticMotionProvider><div className={`tr-public-shell min-h-screen ${!pathname.startsWith("/p/") ? "tr-prismatic-storefront" : ""} ${pathname.startsWith("/account") ? "tr-prismatic-account" : ""} ${mobileTabs ? "tr-with-mobile-tabs" : ""} ${pathname.startsWith("/product/") ? "tr-product-route" : ""}`}>
      <Header />
      <main className={pathname === "/" ? "tr-homepage" : undefined}>{children}</main>
      {purchasing ? <CheckoutFooter /> : <Footer />}
      {mobileTabs ? <MobileTabBar /> : null}
    </div></PrismaticMotionProvider>
  );
}
