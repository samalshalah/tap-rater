import { invalidatePublicData, catalogCacheTag } from "@/lib/public-data-cache";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/db";
import { deleteProductContentBySlugs, saveProductContent, updateProductContentStatus, type CmsDbClient } from "@/lib/cms-repository";
import { adminProductDeleteSchema, adminProductStatusUpdateSchema, productContentSchema } from "@/lib/validators";
import type { ProductCsvClient } from "@/lib/admin-product-csv";
import { getProductsForIntegrityCheck } from "@/lib/admin-product-csv-loader";
import { productIntegrityProblems } from "@/lib/product-integrity";

export async function POST(request: Request) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  const parsed = productContentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Product content is invalid." }, { status: 400 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: "Database persistence is not configured yet. Product edits cannot be saved." }, { status: 503 });
  }

  let problems: string[];
  try {
    problems = productIntegrityProblems(parsed.data, await getProductsForIntegrityCheck(getSupabaseAdmin() as unknown as ProductCsvClient));
  } catch {
    return NextResponse.json({ error: "Product could not be checked against the catalog. Try again." }, { status: 503 });
  }
  if (problems.length) {
    return NextResponse.json({ error: problems.join(" "), problems }, { status: 400 });
  }

  try {
    await saveProductContent(getSupabaseAdmin() as CmsDbClient, parsed.data);
    invalidatePublicData(catalogCacheTag);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Product content could not be saved." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  const parsed = adminProductDeleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Product delete request is invalid." }, { status: 400 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: "Database persistence is not configured yet. Products cannot be deleted." }, { status: 503 });
  }

  try {
    const deletedSlugs = await deleteProductContentBySlugs(getSupabaseAdmin() as CmsDbClient, parsed.data.slugs);
    invalidatePublicData(catalogCacheTag);
    return NextResponse.json({ ok: true, deletedSlugs });
  } catch {
    return NextResponse.json({ error: "Products could not be deleted." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;

  const parsed = adminProductStatusUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Product status update is invalid." }, { status: 400 });
  }

  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ error: "Database persistence is not configured yet. Product status cannot be saved." }, { status: 503 });
  }

  try {
    await updateProductContentStatus(getSupabaseAdmin() as CmsDbClient, parsed.data);
    invalidatePublicData(catalogCacheTag);
    return NextResponse.json({ ok: true, status: parsed.data.status, isActive: parsed.data.status === "active" });
  } catch {
    return NextResponse.json({ error: "Product status could not be saved." }, { status: 500 });
  }
}
