import { api, RequestError } from "./request";
import type { BucketName } from "./supabase";

/** `file` is set for a new image, and `url` for one that is stored. */
export interface PickedImage {
  file: File | null;
  url: string | null;
}

// Saving again after an error reuses the images that already arrived.
const uploads = new WeakMap<File, Promise<string>>();

function uploadImage(bucket: BucketName, file: File): Promise<string> {
  const known = uploads.get(file);
  if (known) return known;

  const body = new FormData();
  body.append("bucket", bucket);
  body.append("image", file);
  const upload = api<{ url: string }>("/api/uploads", {
    method: "POST",
    body,
  }).then(({ url }) => url);
  uploads.set(file, upload);
  upload.catch(() => uploads.delete(file));
  return upload;
}

/**
 * Uploads the new images and returns the address of every image, in order.
 * `report` gets a line of progress to show on the save button.
 */
export async function uploadImages(
  bucket: BucketName,
  images: PickedImage[],
  report: (progress: string) => void = () => {},
): Promise<(string | null)[]> {
  const total = images.filter((image) => image.file).length;
  let done = 0;
  const show = () => report(`Mengunggah gambar, ${done} dari ${total}…`);
  if (total > 0) show();

  const urls = await Promise.all(
    images.map(async ({ file, url }) => {
      if (!file) return url;
      const uploaded = await uploadImage(bucket, file);
      done += 1;
      show();
      return uploaded;
    }),
  );
  report("");
  return urls;
}

const articleFiles = new Map<string, File>();

/** Shows a picked image in the editor. It is uploaded with the article. */
export function addArticleImage(file: File): string {
  const url = URL.createObjectURL(file);
  articleFiles.set(url, file);
  return url;
}

/** Uploads the images in an article and returns its text with their address. */
export async function uploadArticleImages(
  html: string,
  report: (progress: string) => void,
): Promise<string> {
  const previews = [
    ...new Set(
      [...html.matchAll(/<img[^>]+src="(blob:[^"]+)"/gi)].map(([, src]) => src),
    ),
  ];
  const images = previews.map((url) => {
    const file = articleFiles.get(url);
    if (file) return { file, url };
    throw new RequestError(
      0,
      "Ada gambar di artikel yang tidak bisa diunggah. Hapus gambar itu, lalu sisipkan lagi.",
    );
  });

  const urls = await uploadImages("blogs", images, report);
  return previews.reduce(
    (text, preview, index) => text.replaceAll(preview, urls[index]!),
    html,
  );
}
