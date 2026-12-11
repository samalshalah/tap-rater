/** Google photo categories shown to customers (Google's own names as keys). Safe for browser code. */
export const photoCategories = { ADDITIONAL: "General", EXTERIOR: "Exterior", INTERIOR: "Interior", PRODUCT: "Product", AT_WORK: "At work", TEAMS: "Team", FOOD_AND_DRINK: "Food & drink", MENU: "Menu", COVER: "Cover photo", LOGO: "Logo" } as const;
export type PhotoCategory = keyof typeof photoCategories;
export type ProfilePhoto = { id: string; public_url: string; category: PhotoCategory; status: "saved" | "queued" | "publishing" | "published" | "failed"; error: string | null; created_at: string; label?: string };
