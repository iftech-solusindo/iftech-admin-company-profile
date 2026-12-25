import { IMAGE_TYPES } from "./validation";

const MAX_SIDE = 1920;

/** Shrinks a photo to WEBP in the browser. Keeps the original if that is smaller. */
export async function compressImage(file: File): Promise<File> {
  if (!IMAGE_TYPES.includes(file.type)) return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.82),
  );
  // Browsers without WEBP encoding return a PNG here.
  if (blob?.type !== "image/webp" || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", {
    type: blob.type,
  });
}
