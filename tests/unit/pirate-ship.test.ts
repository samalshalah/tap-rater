import { describe, expect, it, vi } from "vitest";
import { getOrdersAwaitingShipment, updateOrderFulfillmentWithClient, type OrdersDbClient } from "@/lib/orders";
import { formatOrderReference } from "@/lib/order-reference";
import { buildPirateShipCsv, buildPirateShipRows, buildTrackingUrl, countPhysicalStands, pirateShipCsvHeaders } from "@/lib/pirate-ship";
import type { OrderRecord } from "@/lib/order-types";
import { PaymentMemoryDb } from "../helpers/payment-memory-db";

const stand = (overrides: Record<string, unknown> = {}) => ({
  productId: "google-review-stand", optionId: "branded_qr_direct", title: "Google Review Stand", sku: "GRS", quantity: 1,
  unitAmountCents: 3900, lineSubtotalCents: 3900, setup: { destinationUrl: "https://g.page/example/review", businessName: "Main Street Dental" },
  ...overrides
});

function order(overrides: Partial<OrderRecord> & Record<string, unknown> = {}): OrderRecord {
  return {
    id: "order-1",
    stripe_checkout_session_id: "cs_test_one",
    status: "paid",
    payment_status: "paid",
    email: "buyer@example.com",
    customer_name: "Dana Buyer",
    subtotal_cents: 3900,
    total_cents: 4598,
    currency: "usd",
    line_items_json: [stand()],
    shipping_address_json: {
      name: "Dana Buyer",
      phone: "+1 (555) 010-0101",
      address: { line1: "100 Main St", line2: "Suite 2", city: "Richmond", state: "VA", postal_code: "23220", country: "us" }
    },
    shipping_amount_cents: 699,
    production_status: "completed",
    shipping_status: "ready_to_ship",
    shipped_at: null,
    internal_notes: "",
    admin_fulfillment_notes: "",
    created_at: "2026-12-14T10:00:00.000Z",
    ...overrides
  } as OrderRecord;
}

describe("Pirate Ship export", () => {
  it("writes one row per order with the address split into Pirate Ship's columns", () => {
    const [row] = buildPirateShipRows([order()]);
    expect(row).toEqual({
      Order: formatOrderReference("cs_test_one"),
      Name: "Dana Buyer",
      Company: "Main Street Dental",
      Address: "100 Main St",
      "Address 2": "Suite 2",
      City: "Richmond",
      State: "VA",
      Zipcode: "23220",
      Country: "US",
      Phone: "5550100101",
      Stands: "1",
      Items: "1 x Google Review Stand",
      Ordered: "2026-12-14",
      Production: "completed"
    });
  });

  it("leaves out the customer email so Pirate Ship doesn't send a second tracking email", () => {
    const { csv } = buildPirateShipCsv([order()]);
    expect(csv.split("\r\n")[0]).toBe(pirateShipCsvHeaders.join(","));
    expect(csv).not.toContain("buyer@example.com");
  });

  it("only includes paid or complimentary orders that still need shipping, oldest first", () => {
    const rows = buildPirateShipRows([
      order({ id: "newer", stripe_checkout_session_id: "cs_newer", created_at: "2026-12-15T09:00:00.000Z" }),
      order({ id: "older", stripe_checkout_session_id: "cs_older", created_at: "2026-12-13T09:00:00.000Z" }),
      order({ id: "comp", stripe_checkout_session_id: "cs_comp", payment_status: "complimentary", created_at: "2026-12-14T12:00:00.000Z" }),
      order({ id: "shipped", stripe_checkout_session_id: "cs_shipped", shipping_status: "shipped", shipped_at: "2026-12-14T00:00:00.000Z" }),
      order({ id: "unpaid", stripe_checkout_session_id: "cs_unpaid", status: "pending_payment", payment_status: "unpaid" }),
      order({ id: "refunded", stripe_checkout_session_id: "cs_refunded", payment_status: "refunded" }),
      order({ id: "etsy", stripe_checkout_session_id: "cs_etsy", payment_status: "complimentary", customer_details_json: { complimentary_order_type: "Etsy" } }),
      order({ id: "no-address", stripe_checkout_session_id: "cs_no_address", shipping_address_json: null }),
      order({ id: "hosted-only", stripe_checkout_session_id: "cs_hosted", line_items_json: [stand({ optionId: "hosted_multilink", title: "Multi-Link hosting" })] })
    ]);
    expect(rows.map((row) => row.Order)).toEqual(["cs_older", "cs_comp", "cs_newer"].map(formatOrderReference));
  });

  it("counts stands across products and leaves hosting out of the stand count", () => {
    const multi = order({ line_items_json: [stand({ quantity: 2 }), stand({ title: "Yelp Review Stand" }), stand({ optionId: "hosted_multilink", title: "Multi-Link hosting" })] });
    expect(countPhysicalStands(multi)).toBe(3);
    expect(buildPirateShipRows([multi])[0]).toMatchObject({ Stands: "3", Items: "2 x Google Review Stand; 1 x Yelp Review Stand" });
  });

  it("quotes commas and quotes, and stops customer text from running as a spreadsheet formula", () => {
    const { csv } = buildPirateShipCsv([order({
      shipping_address_json: { name: "=HYPERLINK(\"x\")", address: { line1: "1 Oak, Apt \"B\"", city: "Austin", state: "TX", postal_code: "78701", country: "US" } }
    })]);
    const row = csv.split("\r\n")[1];
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
    expect(row).toContain(`"1 Oak, Apt ""B"""`);
  });

  it("uses the customer name and leaves Company blank when the stand has no separate business name", () => {
    const [row] = buildPirateShipRows([order({
      customer_name: "Sam Owner",
      line_items_json: [stand({ setup: { destinationUrl: "https://g.page/x/review" } })],
      shipping_address_json: { address: { line1: "5 Elm St", city: "Reno", state: "NV", postal_code: "89501", country: "US" } }
    })]);
    expect(row).toMatchObject({ Name: "Sam Owner", Company: "", Phone: "" });
  });

  it("loads orders that have not shipped yet from the database", async () => {
    const rows = [
      order({ id: "a", shipping_status: "not_shipped", created_at: "2026-12-14T00:00:00.000Z" }),
      order({ id: "b", shipping_status: "shipped", created_at: "2026-12-13T00:00:00.000Z" }),
      order({ id: "c", shipping_status: "ready_to_ship", created_at: "2026-12-12T00:00:00.000Z" })
    ];
    const loaded = await getOrdersAwaitingShipment(new PaymentMemoryDb({ orders: rows as unknown as Record<string, unknown>[] }) as unknown as OrdersDbClient);
    expect(loaded.map((row) => row.id).sort()).toEqual(["a", "c"]);
  });
});

describe("tracking links", () => {
  it.each([
    ["USPS", "9400 1000 0000 0000 0000 00", "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000"],
    ["usps ground advantage", "9400100000000000000000", "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000"],
    ["UPS", "1z999aa10123456784", "https://www.ups.com/track?tracknum=1Z999AA10123456784"],
    ["", "1Z999AA10123456784", "https://www.ups.com/track?tracknum=1Z999AA10123456784"],
    ["", "9400100000000000000000", "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000"],
    ["", "LZ123456789US", "https://tools.usps.com/go/TrackConfirmAction?tLabels=LZ123456789US"],
    ["FedEx", "123456789012", ""],
    ["", "TRACK123", ""],
    ["USPS", "", ""],
    ["USPS", "not a number!", ""]
  ])("%s %s", (carrier, number, expected) => {
    expect(buildTrackingUrl(carrier, number)).toBe(expected);
  });

  it("fills the link when an order is saved with a USPS number and no link, and the shipping email uses it", async () => {
    const rows: Record<string, unknown>[] = [{ ...order({ id: "order-123", production_status: "completed", shipping_status: "ready_to_ship", line_items_json: [stand({ optionId: "standard_direct", setup: { destinationUrl: "https://g.page/example/review" } })] }), shipping_method: "", shipping_carrier: "", tracking_number: "", tracking_url: "" }];
    const sendShippingNotificationEmailFn = vi.fn().mockResolvedValue({ sent: true });
    const result = await updateOrderFulfillmentWithClient(new PaymentMemoryDb({ orders: rows }) as unknown as OrdersDbClient, "order-123", {
      productionStatus: "completed", shippingStatus: "ready_to_ship", shippingMethod: "Ground Advantage", shippingCarrier: "USPS",
      trackingNumber: "9400100000000000000000", trackingUrl: "", internalNotes: "", adminFulfillmentNotes: "", markShipped: true
    }, { now: () => "2026-12-15T12:00:00.000Z", sendShippingNotificationEmailFn });

    const url = "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000";
    expect(result).toEqual({ ok: true, shippingEmail: { sent: true } });
    expect(rows[0]).toMatchObject({ shipping_status: "shipped", tracking_url: url });
    expect(sendShippingNotificationEmailFn.mock.calls[0][0].order.tracking_url).toBe(url);
  });

  it("keeps a link the admin typed", async () => {
    const rows: Record<string, unknown>[] = [{ ...order({ id: "order-123", line_items_json: [stand({ optionId: "standard_direct", setup: { destinationUrl: "https://g.page/example/review" } })] }), shipping_method: "", shipping_carrier: "", tracking_number: "", tracking_url: "" }];
    await updateOrderFulfillmentWithClient(new PaymentMemoryDb({ orders: rows }) as unknown as OrdersDbClient, "order-123", {
      productionStatus: "completed", shippingStatus: "ready_to_ship", shippingMethod: "", shippingCarrier: "USPS",
      trackingNumber: "9400100000000000000000", trackingUrl: "https://example.com/t/1", internalNotes: "", adminFulfillmentNotes: "", markShipped: false
    });
    expect(rows[0].tracking_url).toBe("https://example.com/t/1");
  });
});
