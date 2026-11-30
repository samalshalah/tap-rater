import { z } from "zod";
import { contactFormSchema } from "./validators";

export const bulkOrderRequestSchema = z.object({
  name: contactFormSchema.shape.name,
  email: contactFormSchema.shape.email,
  business: z.string().trim().min(2).max(160),
  product: z.enum(["Custom NFC Stands", "Multi-Link", "Google Reviews Management", "Help me choose"]),
  quantity: z.coerce.number().int().min(1).max(100000),
  locations: z.coerce.number().int().min(1).max(10000),
  phone: z.string().trim().max(40).default(""),
  notes: z.string().trim().max(1000).default("")
}).transform(value => ({
  name: value.name,
  email: value.email,
  message: ["BULK ORDER REQUEST", `Business: ${value.business}`, `Product: ${value.product}`, `Quantity: ${value.quantity}`, `Locations: ${value.locations}`, `Phone: ${value.phone || "Not provided"}`, "", value.notes || "No additional requirements."].join("\n")
}));
