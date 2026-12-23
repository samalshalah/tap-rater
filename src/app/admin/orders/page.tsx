import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { isEtsyOrder } from "@/lib/complimentary-order-types";
import { Download, Plus } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminOrdersWorkspace, type AdminOrdersWorkspaceOrder } from "@/components/admin/admin-orders-workspace";
import { AdminExternalButton, AdminLinkButton } from "@/components/admin/admin-ui";
import { isPirateShipReady } from "@/lib/pirate-ship";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getAdminOrders,
  getOrderLineItemProductionSummary,
  type OrderRecord
} from "@/lib/orders";
import { formatPrice } from "@/lib/products";

export const metadata = { title: "Orders" };

type AdminOrdersPageProps = {
  searchParams?: Promise<{ filter?: string }>;
};

export default async function AdminOrdersPage({ searchParams }: AdminOrdersPageProps) {
  await requireAdmin();
  const params = await searchParams;
  const { configured, orders } = await getAdminOrders();
  const toShipCount = orders.filter(isPirateShipReady).length;
  const workspaceOrders = orders.filter((order) => Boolean(order.id)).map(toWorkspaceOrder);

  return (
    <AdminShell>
      <section className="tr-admin-section">
        <AdminPageHeader
          title={params?.filter === "production" ? "Production queue" : "Orders"}
          section={params?.filter === "production" ? "Operations" : "Commerce"}
          description="Paid and complimentary stand orders, from payment through production, shipping and delivery."
          actions={<>
            <AdminExternalButton href="/api/admin/orders/pirate-ship-export" variant="outline" disabled={toShipCount === 0} title="Paid orders that have not shipped, as a spreadsheet for Pirate Ship. Etsy orders are left out.">
              <Download size={14} aria-hidden="true" />Pirate Ship CSV ({toShipCount})
            </AdminExternalButton>
            <AdminLinkButton href="/admin/orders/new" variant="primary"><Plus size={14} aria-hidden="true" />Create complimentary order</AdminLinkButton>
          </>}
        />

        <AdminOrdersWorkspace configured={configured} orders={workspaceOrders} initialFilter={params?.filter} />
      </section>
    </AdminShell>
  );
}

function toWorkspaceOrder(order: OrderRecord): AdminOrdersWorkspaceOrder {
  const summaries = order.line_items_json.map(getOrderLineItemProductionSummary);
  const hasWarnings = summaries.some((summary) => summary.warnings.length > 0 || summary.productionArtwork?.status === "generation_failed");
  const hasBranded = summaries.some((summary) => summary.fulfillmentKind === "branded");
  const hasStandard = summaries.some((summary) => summary.fulfillmentKind === "standard");
  const hasHosted = summaries.some((summary) => summary.fulfillmentKind === "hosted");

  return {
    id: order.id ?? "",
    shippedAt: order.shipped_at,
    hasArtworkFailure: summaries.some((summary) => summary.productionArtwork?.status === "generation_failed"),
    hasProductionWarnings: hasWarnings,
    checkoutSessionId: order.stripe_checkout_session_id,
    customerName: order.customer_name ?? "Customer",
    email: order.email ?? "",
    items: order.line_items_json.map((item, index) => {
      const summary = getOrderLineItemProductionSummary(item);
      return {
        key: `${item.productId}-${item.optionId ?? "base"}-${index}`,
        title: item.title,
        quantity: item.quantity,
        sku: item.sku,
        optionLabel: summary.optionLabel,
        statusLabel: summary.statusLabel,
        statusTone: summary.statusTone
      };
    }),
    total: formatPrice(order.total_cents),
    status: order.status,
    isEtsy: isEtsyOrder(order),
    paymentStatus: order.payment_status ?? "",
    productionStatus: order.production_status,
    shippingStatus: order.shipping_status,
    shippingMethod: order.shipping_method ?? "",
    shippingCarrier: order.shipping_carrier ?? "",
    trackingNumber: order.tracking_number ?? "",
    trackingUrl: order.tracking_url ?? "",
    internalNotes: order.internal_notes,
    adminFulfillmentNotes: order.admin_fulfillment_notes,
    createdAt: order.created_at ? new Date(order.created_at).toLocaleString() : "-",
    fulfillmentBadges: [
      { label: formatPaymentBadge(order), tone: order.status === "paid" ? "ready" : "warning" },
      ...(hasStandard ? [{ label: "Standard Direct", tone: "neutral" as const }] : []),
      ...(hasBranded ? [{ label: hasWarnings ? "Needs production data" : "Branded + QR ready", tone: hasWarnings ? "warning" as const : "ready" as const }] : []),
      ...(hasHosted ? [{ label: "Hosted setup", tone: "warning" as const }] : []),
      ...(!hasWarnings && order.status === "paid" ? [{ label: "Production ready", tone: "ready" as const }] : [])
    ]
  };
}

function formatPaymentBadge(order: OrderRecord) {
  if (isEtsyOrder(order)) return "Etsy";
  if (order.payment_status === "complimentary") return "Complimentary — no payment due";
  if (order.payment_status === "manual_unpaid") return "Submitted - payment pending review";
  if (order.status === "paid" || order.payment_status === "paid") return "Paid";
  return "Unfinished checkout";
}

