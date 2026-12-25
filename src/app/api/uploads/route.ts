import { NextResponse } from "next/server";
import { adminRoute, ApiError, readForm } from "@/lib/api";
import { BUCKETS, publicUrl, readImage, storeFile } from "@/lib/storage";
import type { BucketName } from "@/lib/supabase";

/**
 * Takes one image per request, because some hosts refuse large requests. The
 * form is saved afterwards with the returned address.
 */
export const POST = adminRoute(async ({ request }) => {
  const form = await readForm(request);
  const name = String(form.get("bucket"));
  if (!Object.hasOwn(BUCKETS, name)) {
    throw new ApiError(400, "Tujuan unggahan tidak dikenal.");
  }

  const bucket = BUCKETS[name as BucketName];
  const image = await readImage(form.get("image"), name === "technologies");
  const path = `uploads/${crypto.randomUUID()}.${image.extension}`;
  await storeFile(bucket, path, image.body, image.type);
  return NextResponse.json(
    { success: true, url: publicUrl(bucket, path) },
    { status: 201 },
  );
});
