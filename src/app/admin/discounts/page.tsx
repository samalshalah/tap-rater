import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = { title: "Discounts" };
export default async function DiscountsPage() { await requireAdmin(); redirect("/admin/offers"); }
