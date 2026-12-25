import { adminRoute, ApiError, readJson } from "@/lib/api";
import { detectImage, isUnsafeSvg } from "@/lib/image";
import { prisma } from "@/lib/prisma";
import { BUCKETS, storeFile } from "@/lib/storage";

const MAX_BYTES = 5 * 1024 * 1024;

/** Splits "Iftech-blogs/contents/a.txt" and refuses anything unexpected. */
function parseFile(file: string) {
  const bucket = Object.values(BUCKETS).find((name) =>
    file.startsWith(`${name}/`),
  );
  const path = bucket && file.slice(bucket.length + 1);
  if (!path || file.length > 500 || /\.\.|\/\/|[\u0000-\u001f\\]/.test(path)) {
    throw new ApiError(400, "Nama berkas di cadangan tidak valid.");
  }
  return { bucket, path };
}

async function findMissing(files: string[]) {
  const rows = await prisma.$queryRaw<{ file: string }[]>`
    select f as "file" from unnest(${files}::text[]) as f
    where not exists (
      select 1 from storage.objects where bucket_id || '/' || name = f
    )
  `;
  return rows.map((row) => row.file);
}

/** Tells which files of a backup no longer exist. */
export const POST = adminRoute(
  async ({ request }) => {
    const { files } = await readJson(request);
    if (!Array.isArray(files) || files.length > 20_000) {
      throw new ApiError(400, "Isi cadangan tidak valid.");
    }
    files.forEach((file) => parseFile(String(file)));
    return { missing: await findMissing(files.map(String)) };
  },
  { superAdmin: true },
);

/** Puts one missing file back. A file that exists is left alone. */
export const PUT = adminRoute(
  async ({ request }) => {
    const file = new URL(request.url).searchParams.get("file") ?? "";
    const { bucket, path } = parseFile(file);
    const body = Buffer.from(await request.arrayBuffer());
    if (body.length === 0 || body.length > MAX_BYTES) {
      throw new ApiError(400, `Ukuran berkas ${path} tidak valid.`);
    }

    let type = "text/plain; charset=utf-8";
    if (!path.endsWith(".txt")) {
      const image = detectImage(body);
      if (!image || (image.extension === "svg" && isUnsafeSvg(body))) {
        throw new ApiError(400, `Isi berkas ${path} bukan gambar yang aman.`);
      }
      type = image.type;
    }

    const [missing] = await findMissing([file]);
    if (missing) await storeFile(bucket, path, body, type);
    return {};
  },
  { superAdmin: true },
);
