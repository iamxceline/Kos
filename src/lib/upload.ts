"use client";

import { getBrowserClient } from "@/lib/supabase/browser";

const MAX_EDGE = 2000;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/**
 * Shrinks a phone photo to at most 2000px on its longest side as a JPEG, so a
 * 6MB camera photo becomes ~400KB. Keeps handwriting perfectly legible.
 * Falls back to the original file if the browser can't decode it.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode failed");
    return blob;
  } catch {
    return file;
  }
}

/** Uploads one photo into the signed-in person's own private folder. Returns its storage path. */
export async function uploadPhoto(file: File, userId: string, bucket: "recipe-media" | "avatars" = "recipe-media") {
  const blob = await preparePhoto(file);
  const type = blob.type || file.type;
  if (!ALLOWED.includes(type)) {
    throw new Error("That file isn’t a photo Kos can use. Please choose a JPEG, PNG or HEIC photo.");
  }
  const ext = type === "image/jpeg" ? "jpg" : type.split("/")[1];
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await getBrowserClient().storage.from(bucket).upload(path, blob, {
    contentType: type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    throw new Error(
      /size|large/i.test(error.message)
        ? "That photo is too large. Please choose a smaller one."
        : "A photo didn’t upload. Please check your connection and try again.",
    );
  }
  return path;
}
