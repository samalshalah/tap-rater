import { isEtsyOrder } from "@/lib/complimentary-order-types";
import { canRunOrderProductionActions } from "@/lib/order-fulfillment-rules";
import { getOrderLineItemProductionSummary } from "@/lib/order-model";
import { formatOrderReference } from "@/lib/order-reference";
import type { OrderRecord } from "@/lib/order-types";

// Pirate Ship has no API. Orders go to it as a spreadsheet: Ship > Import Spreadsheet.
// Pirate Ship lets you name columns freely and asks you to match them on the first upload,
// then remembers the match. Keep these headers stable so the saved match keeps working.
export const pirateShipCsvHeaders = [
  "Order",
  "Name",
  "Company",
  "Address",
  "Address 2",
  "City",
  "State",
  "Zipcode",
  "Country",
  "Phone",
  "Stands",
  "Items",
  "Ordered",
  "Production"
] as const;

export type PirateShipRow = Record<(typeof pirateShipCsvHeaders)[number], string>;

// Customer email is left out on purpose: if Pirate Ship has it, Pirate Ship sends its own
// tracking email, and the customer already gets ours when the order is marked shipped.

export function buildPirateShipRows(orders: OrderRecord[]): PirateShipRow[] {
  return orders
    .filter(isPirateShipReady)
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""))
    .map(toPirateShipRow);
}

export function buildPirateShipCsv(orders: OrderRecord[]) {
  const rows = buildPirateShipRows(orders);
  const lines = [pirateShipCsvHeaders.join(","), ...rows.map((row) => pirateShipCsvHeaders.map((header) => csvCell(row[header])).join(","))];
  return { csv: `${lines.join("\r\n")}\r\n`, count: rows.length };
}

/** Paid or complimentary, not shipped, not an Etsy order, has a street address and at least one physical stand. */
export function isPirateShipReady(order: OrderRecord) {
  if (!canRunOrderProductionActions(order) || isEtsyOrder(order)) return false;
  const address = readShippingAddress(order);
  return Boolean(address.line1 && address.city && address.postalCode) && countPhysicalStands(order) > 0;
}

export function countPhysicalStands(order: Pick<OrderRecord, "line_items_json">) {
  return order.line_items_json.reduce((total, item) => {
    if (getOrderLineItemProductionSummary(item).fulfillmentKind === "hosted") return total;
    return total + (Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0);
  }, 0);
}

function toPirateShipRow(order: OrderRecord): PirateShipRow {
  const address = readShippingAddress(order);
  const standItems = order.line_items_json.filter((item) => getOrderLineItemProductionSummary(item).fulfillmentKind !== "hosted");
  const businessName = standItems.map((item) => getOrderLineItemProductionSummary(item).businessName?.trim()).find(Boolean) ?? "";
  return {
    Order: formatOrderReference(order.stripe_checkout_session_id || order.id),
    Name: address.name || order.customer_name?.trim() || "",
    Company: businessName && businessName !== address.name ? businessName : "",
    Address: address.line1,
    "Address 2": address.line2,
    City: address.city,
    State: address.state,
    Zipcode: address.postalCode,
    Country: address.country || "US",
    Phone: address.phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""),
    Stands: String(countPhysicalStands(order)),
    Items: standItems.map((item) => `${item.quantity} x ${item.title}`).join("; "),
    Ordered: order.created_at ? order.created_at.slice(0, 10) : "",
    Production: order.production_status.replaceAll("_", " ")
  };
}

function readShippingAddress(order: OrderRecord) {
  const shipping = record(order.shipping_address_json);
  const nested = record(shipping.address);
  const address = Object.keys(nested).length ? nested : shipping;
  return {
    name: text(shipping.name),
    phone: text(shipping.phone),
    line1: text(address.line1),
    line2: text(address.line2),
    city: text(address.city),
    state: text(address.state),
    postalCode: text(address.postal_code ?? address.postalCode),
    country: text(address.country).toUpperCase()
  };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function csvCell(value: string) {
  // Stop a spreadsheet from treating customer text as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * The public tracking page for a USPS or UPS number (the carriers Pirate Ship sells).
 * Uses the carrier typed on the order, or the number's shape when no carrier is given.
 * Returns "" when it can't tell, so the order keeps no link rather than a wrong one.
 */
export function buildTrackingUrl(carrier: string | null | undefined, trackingNumber: string | null | undefined) {
  const number = (trackingNumber ?? "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9]{8,40}$/.test(number)) return "";
  const name = (carrier ?? "").trim().toLowerCase();
  const isUps = /\bups\b/.test(name) || (!name && /^1Z[A-Z0-9]{16}$/.test(number));
  const isUsps = /\busps\b|postal/.test(name) || (!name && /^(9\d{19,21}|[A-Z]{2}\d{9}US)$/.test(number));
  if (isUps) return `https://www.ups.com/track?tracknum=${number}`;
  if (isUsps) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${number}`;
  return "";
}
