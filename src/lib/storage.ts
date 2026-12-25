import { ApiError } from "./api";
import { detectImage, isUnsafeSvg, type ImageUpload } from "./image";
import { prisma } from "./prisma";
import {
  BACKUP_BUCKET,
  BUCKETS,
  supabaseAdmin,
  type BucketName,
} from "./supabase";
import { checkImage } from "./validation";

export { BUCKETS };

type Bucket = (typeof BUCKETS)[BucketName];

// The browser's file type is only a claim, so the content decides.
export async function readImage(
  file: FormDataEntryValue | null,
  allowSvg: boolean,
): Promise<ImageUpload> {
  if (!(file instanceof File)) throw new ApiError(400, "Pilih gambar dulu.");

  const problem = checkImage(file, allowSvg);
  if (problem) throw new ApiError(400, problem);

  const image = detectImage(Buffer.from(await file.arrayBuffer()));
  if (!image || (image.extension === "svg" && !allowSvg)) {
    throw new ApiError(400, "Isi berkas bukan gambar yang didukung.");
  }
  if (image.extension === "svg" && isUnsafeSvg(image.body)) {
    throw new ApiError(400, "SVG berisi skrip sehingga ditolak demi keamanan.");
  }
  return image;
}

/** Stores a file under its own unique name. A missing bucket is created. */
export async function storeFile(
  bucket: string,
  path: string,
  body: Buffer,
  type: string,
) {
  const upload = () =>
    supabaseAdmin.storage
      .from(bucket)
      .upload(path, body, { contentType: type, upsert: true });

  let { error } = await upload();
  if (error && /bucket not found/i.test(error.message)) {
    // This fails when a parallel request was first. The retry works then too.
    await supabaseAdmin.storage.createBucket(
      bucket,
      bucket === BACKUP_BUCKET
        ? { public: false }
        : { public: true, fileSizeLimit: 5 * 1024 * 1024 },
    );
    ({ error } = await upload());
  }
  if (error) {
    console.error(`Gagal menyimpan ${bucket}/${path}:`, error);
    throw new ApiError(
      502,
      "Berkas gagal disimpan ke Supabase Storage. Coba lagi sebentar lagi.",
    );
  }
}

export function publicUrl(bucket: Bucket, path: string): string {
  return supabaseAdmin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// Blogs store a bucket path, projects and technologies store the full URL.
export function storageUrl(bucket: Bucket, value: string | null) {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : publicUrl(bucket, value);
}

/** The path inside `bucket`, or null for an address outside of it. */
export function pathIn(bucket: Bucket, value: string): string | null {
  if (!/^https?:\/\//i.test(value)) return value;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = value.indexOf(marker);
  return index < 0
    ? null
    : decodeURIComponent(value.slice(index + marker.length));
}

/** Allows an image that this row already has, or one that was just uploaded. */
export function acceptImage(
  bucket: Bucket,
  value: unknown,
  stored: (string | null)[] = [],
): string | null {
  if (!value) return null;

  const url = String(value);
  const uploads = `${publicUrl(bucket, "uploads")}/`;
  const isUpload =
    url.startsWith(uploads) &&
    /^[\da-f-]{36}\.\w+$/.test(url.slice(uploads.length));
  if (isUpload || stored.includes(url)) return url;

  throw new ApiError(
    400,
    "Gambar tidak dikenal. Pilih ulang gambarnya, lalu simpan lagi.",
  );
}

/**
 * Deletes the files that no row mentions any more, whatever the caller thinks.
 * Never throws: the change that made them useless is already saved.
 */
export async function removeFiles(bucket: Bucket, values: (string | null)[]) {
  const paths = values.flatMap(
    (value) => (value && pathIn(bucket, value)) || [],
  );
  if (paths.length === 0) return;

  try {
    // Rows hold a path or a URL, so both spellings of a name count as used.
    const unused = await prisma.$queryRaw<{ path: string }[]>`
      with used as (
        select t::text as content from blogs t
        union all select t::text from projects t
        union all select t::text from technologiesicons t
        union all select t::text from trash_items t
      )
      select distinct f.path
      from unnest(${paths}::text[], ${paths.map(encodeURI)}::text[])
        as f(path, url)
      where not exists (
        select 1 from used
        where position(f.path in content) > 0 or position(f.url in content) > 0
      )
    `;
    if (unused.length === 0) return;

    const { error } = await supabaseAdmin.storage
      .from(bucket)
      .remove(unused.map(({ path }) => path));
    if (error) throw error;
  } catch (error) {
    console.error(`Gagal menghapus berkas di ${bucket}:`, error);
  }
}
