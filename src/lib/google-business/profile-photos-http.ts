import { NextResponse } from "next/server";
import { z } from "zod";
import { businessOptimizationEnabled, optimizationPausedMessage } from "@/lib/business-optimization-feature";
import { requireCustomerApi } from "../customer-auth";
import { customerFeaturePreview } from "../feature-preview";
import { LiveReviewError } from "./live-review-core";
import { listPhotos, mutatePhoto, photoAction, uploadPhoto } from "./profile-photos";

const noStore = { "Cache-Control": "no-store" };

/** Customer photo uploads for Google Profile. Paused for everyone except feature_preview accounts. */
export async function handleProfilePhotos(request: Request) {
  const auth = await requireCustomerApi(); if (auth.response) return auth.response;
  const actor = { kind: "customer" as const, email: auth.session.email };
  if (!businessOptimizationEnabled && !await customerFeaturePreview(actor.email)) return NextResponse.json({ error: optimizationPausedMessage, code: "OPTIMIZATION_PAUSED" }, { status: 410, headers: noStore });
  try {
    if (request.method === "GET") {
      const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("businessId"));
      if (!id.success) return NextResponse.json({ error: "Choose a location." }, { status: 400 });
      return NextResponse.json(await listPhotos(actor, id.data), { headers: noStore });
    }
    if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    if ((request.headers.get("content-type") || "").startsWith("multipart/form-data")) {
      if (Number(request.headers.get("content-length") || 0) > 6 * 1024 * 1024) return NextResponse.json({ error: "Photos can be up to 4 MB." }, { status: 413 });
      const form = await request.formData(), file = form.get("photo"), businessId = z.string().uuid().safeParse(form.get("businessId"));
      if (!(file instanceof File) || !businessId.success) return NextResponse.json({ error: "Choose a photo and a location." }, { status: 400 });
      return NextResponse.json(await uploadPhoto(actor, businessId.data, file, String(form.get("category") || "ADDITIONAL")), { headers: noStore });
    }
    const input = photoAction.safeParse(await request.json().catch(() => null));
    if (!input.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    return NextResponse.json(await mutatePhoto(actor, input.data), { headers: noStore });
  } catch (error) {
    return NextResponse.json({ error: error instanceof LiveReviewError ? error.message : "Photos are unavailable. Please try again." }, { status: error instanceof LiveReviewError ? error.status : 503, headers: noStore });
  }
}
