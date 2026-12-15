import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { hasSupabaseAdminConfig } from "@/lib/db";
import { getOrdersAwaitingShipment } from "@/lib/orders";
import { buildPirateShipCsv } from "@/lib/pirate-ship";

export async function GET() {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: "Database persistence is not configured." }, { status: 503 });
  }

  try {
    const { csv, count } = buildPirateShipCsv(await getOrdersAwaitingShipment());
    const today = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tap-rater-pirate-ship-${today}.csv"`,
        "Cache-Control": "no-store",
        "X-Order-Count": String(count)
      }
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Orders could not be exported." }, { status: 500 });
  }
}
