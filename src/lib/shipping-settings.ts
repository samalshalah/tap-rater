import { publicDataCache, websiteCacheTag, invalidatePublicData } from "./public-data-cache";
import { unstable_noStore as noStore } from "next/cache";
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/db";
import { resolveCheckoutShippingRule } from "@/lib/shipping-rules";
import { shippingSettingsSchema, type ShippingSettingsInput } from "@/lib/validators";

export type { ShippingSettingsInput };

export type ShippingSettingsDbClient = {
  from: (table: string) => any;
};

export function getDefaultShippingSettings(): ShippingSettingsInput {
  return {
    shippingMode: "flat",
    // freeShippingMinStands is left out so it means the default of 3 (see shipping-rules.ts).
    flatShippingAmountCents: 699,
    allowedCountryCodes: ["US"],
    handlingTimeText: "",
    supportedRegionsText: "United States",
    defaultCarrierNotes: "",
    customerFacingShippingNote: "$6.99 flat shipping on US orders. Free shipping on 3+ stands."
  };
}

export async function getShippingSettings(): Promise<ShippingSettingsInput> {
  noStore();

  if (!hasSupabaseAdminConfig()) {
    return getDefaultShippingSettings();
  }

  return getShippingSettingsWithClient(getSupabaseAdmin() as ShippingSettingsDbClient);
}

export async function getShippingSettingsWithClient(client: ShippingSettingsDbClient): Promise<ShippingSettingsInput> {
  try {
    const { data, error } = await client
      .from("site_content")
      .select("payload")
      .eq("key", "shipping_settings")
      .maybeSingle();

    if (error) {
      return getDefaultShippingSettings();
    }

    const parsed = shippingSettingsSchema.safeParse(data?.payload ?? {});
    return parsed.success ? parsed.data : getDefaultShippingSettings();
  } catch {
    return getDefaultShippingSettings();
  }
}

export async function saveShippingSettings(client: ShippingSettingsDbClient, input: ShippingSettingsInput) {
  const parsed = shippingSettingsSchema.parse(input);
  const payload: ShippingSettingsInput = {
    shippingMode: parsed.shippingMode,
    flatShippingAmountCents: parsed.flatShippingAmountCents,
    ...(parsed.freeShippingMinStands !== undefined ? { freeShippingMinStands: parsed.freeShippingMinStands } : {}),
    allowedCountryCodes: parsed.allowedCountryCodes,
    handlingTimeText: parsed.handlingTimeText,
    supportedRegionsText: parsed.supportedRegionsText,
    defaultCarrierNotes: parsed.defaultCarrierNotes,
    customerFacingShippingNote: parsed.customerFacingShippingNote
  };
  const { error } = await client.from("site_content").upsert({
    key: "shipping_settings",
    type: "section",
    status: "published",
    payload,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw new Error(error.message);
  }
  invalidatePublicData(websiteCacheTag);
}

export function getCheckoutShippingAmountCents(settings: ShippingSettingsInput, subtotalCents = 0, standQuantity = 0) {
  return resolveCheckoutShippingRule(subtotalCents, settings, standQuantity).amountCents;
}

export function getCheckoutShippingMode(settings: ShippingSettingsInput, subtotalCents = 0, standQuantity = 0): "manual" | "free" | "flat" {
  return resolveCheckoutShippingRule(subtotalCents, settings, standQuantity).mode;
}

// Public display cache only; checkout keeps using the fresh read above.
export const getPublicShippingSettings = publicDataCache(getShippingSettings, "public-shipping-v1", websiteCacheTag);
