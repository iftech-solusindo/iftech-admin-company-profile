import type { Blog, Prisma } from "../generated/prisma/client";
import { ApiError, assertValid } from "./api";
import { prisma } from "./prisma";
import {
  acceptImage,
  BUCKETS,
  pathIn,
  removeFiles,
  storageUrl,
  storeFile,
} from "./storage";
import { supabaseAdmin } from "./supabase";
import { validateBlog } from "./validation";

const bucket = BUCKETS.blogs;

/** The article text, or null when its file no longer exists. */
export async function readArticle(path: string | null): Promise<string | null> {
  if (!path) return "";

  const { data, error } = await supabaseAdmin.storage
    .from(bucket)
    .download(path);
  if (data) return data.text();

  const [file] = await prisma.$queryRaw<unknown[]>`
    select 1 from storage.objects where bucket_id = ${bucket} and name = ${path}
  `;
  if (!file) return null;

  console.error("Gagal mengambil isi artikel:", error);
  throw new ApiError(
    502,
    "Isi artikel gagal diambil dari Supabase Storage. Coba lagi sebentar lagi.",
  );
}

/** Storage paths of the images inside an article. */
function articleImages(html: string): string[] {
  return [...html.matchAll(/<img[^>]+src="(https?:[^"]+)"/gi)].flatMap(
    ([, src]) => pathIn(bucket, src) ?? [],
  );
}

export async function readBlog(body: Record<string, unknown>, existing?: Blog) {
  const read = (name: string) => String(body[name] ?? "").trim();
  const values = {
    title: read("title"),
    slug: read("slug"),
    excerpt: read("excerpt"),
    content: read("content"),
    publishAt: read("publishAt"),
  };
  assertValid(validateBlog(values));
  if (/<img[^>]+src="(?!https?:)/i.test(values.content)) {
    throw new ApiError(
      400,
      "Ada gambar di artikel yang belum terunggah. Hapus gambar itu, lalu sisipkan lagi.",
    );
  }

  const stored = storageUrl(bucket, existing?.imageUrl ?? null);
  const image = acceptImage(bucket, body.imageUrl, [stored]);

  const owner = await prisma.blog.findUnique({ where: { slug: values.slug } });
  if (owner && owner.id !== existing?.id) {
    const message = "Slug sudah dipakai artikel lain.";
    throw new ApiError(409, message, { slug: message });
  }

  return {
    content: values.content,
    data: {
      title: values.title,
      slug: values.slug,
      excerpt: values.excerpt || null,
      published: body.published === true,
      publishAt: values.publishAt ? new Date(values.publishAt) : null,
      imageUrl:
        image === stored
          ? (existing?.imageUrl ?? null)
          : image && pathIn(bucket, image),
    },
  };
}

/** Stores the text file first, then the row that points to it. */
export async function saveBlog(
  { content, data }: Awaited<ReturnType<typeof readBlog>>,
  write: (data: Prisma.BlogUncheckedCreateInput) => Promise<Blog>,
): Promise<Blog> {
  const contentUrl = `contents/${Date.now()}-${data.slug}.txt`;
  await storeFile(
    bucket,
    contentUrl,
    Buffer.from(content, "utf8"),
    "text/plain; charset=utf-8",
  );
  try {
    return await write({ ...data, contentUrl });
  } catch (error) {
    await removeFiles(bucket, [contentUrl]);
    throw error;
  }
}

/**
 * Removes the files of an article that was replaced or deleted. Images inside
 * the text stay when `newHtml` or any other article still shows them.
 */
export async function removeArticleFiles(
  old: { contentUrl?: string | null; imageUrl?: string | null },
  newHtml = "",
) {
  try {
    const html = (await readArticle(old.contentUrl ?? null)) ?? "";
    let images = articleImages(html).filter((path) => !newHtml.includes(path));
    await removeFiles(bucket, [old.contentUrl ?? null, old.imageUrl ?? null]);
    if (images.length === 0) return;

    const others = await prisma.$queryRaw<{ path: string }[]>`
      select "contentUrl" as "path" from blogs where "contentUrl" is not null
      union
      select data->>'contentUrl' from trash_items
      where kind = 'BLOG' and data->>'contentUrl' is not null
    `;
    for (const { path } of others) {
      const text = (await readArticle(path)) ?? "";
      images = images.filter((image) => !text.includes(image));
    }
    await removeFiles(bucket, images);
  } catch (error) {
    // Nothing is deleted when one article could not be checked.
    console.error("Gagal membersihkan berkas artikel:", error);
  }
}
