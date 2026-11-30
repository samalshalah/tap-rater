import { z } from "zod";

const schedule = {
  enabled: z.boolean(),
  startsAt: z.string().datetime().nullable(),
  endsAt: z.string().datetime().nullable(),
};
const price = z.number().int().min(1).max(1000000);
export const offersSchema = z
  .object({
    enabled: z.boolean(),
    excludedProducts: z.array(z.string().regex(/^[a-z0-9-]{1,120}$/)).max(200),
    second: z.object({ ...schedule, percent: z.number().int().min(1).max(80) }),
    bundle3: z.object({
      ...schedule,
      standardCents: price.max(11700),
      brandedCents: price.max(14700),
    }),
    bundle5: z.object({
      ...schedule,
      standardCents: price.max(19500),
      brandedCents: price.max(24500),
    }),
    upgrade: z.object({
      ...schedule,
      savingCents: z.number().int().min(1).max(1000),
    }),
    shipping: z.object({
      enabled: z.boolean(),
      thresholdCents: price,
      freeCountryCodes: z.array(z.string().regex(/^[A-Z]{2}$/)).max(50).optional(),
      countryCodes: z
        .array(z.string().regex(/^[A-Z]{2}$/))
        .min(1)
        .max(50),
    }),
  })
  .superRefine((value, ctx) => {
    for (const key of ["second", "bundle3", "bundle5", "upgrade"] as const) {
      const row = value[key];
      if (row.startsAt && row.endsAt && row.startsAt >= row.endsAt)
        ctx.addIssue({
          code: "custom",
          path: [key, "endsAt"],
          message: "End must be after start.",
        });
    }
  });
export type OffersSettings = z.infer<typeof offersSchema>;
