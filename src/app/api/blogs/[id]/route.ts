import { after } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, parseId, readJson } from "@/lib/api";
import {
  readArticle,
  readBlog,
  removeArticleFiles,
  saveBlog,
} from "@/lib/blogs";
import { prisma } from "@/lib/prisma";
import { BUCKETS, storageUrl } from "@/lib/storage";
import { moveToTrash } from "@/lib/trash";

type Params = { id: string };

async function findBlog(id: number) {
  const blog = await prisma.blog.findUnique({ where: { id } });
  if (!blog) throw new ApiError(404, "Artikel tidak ditemukan.");
  return blog;
}

export const GET = adminRoute<Params>(async ({ params }) => {
  const blog = await findBlog(parseId(params.id));
  const content = await readArticle(blog.contentUrl);
  return {
    blog: {
      ...blog,
      content: content ?? "",
      // The form warns, so an empty editor is not mistaken for the article.
      contentMissing: content === null,
      imageUrl: storageUrl(BUCKETS.blogs, blog.imageUrl),
    },
  };
});

export const PUT = adminRoute<Params>(async ({ request, params, admin }) => {
  const existing = await findBlog(parseId(params.id));
  const input = await readBlog(await readJson(request), existing);
  const blog = await saveBlog(input, (data) =>
    prisma.blog.update({ where: { id: existing.id }, data }),
  );
  await logActivity(admin.username, "UPDATE", "BLOG", blog.title);
  after(() => removeArticleFiles(existing, input.content));
  return { blog };
});

export const DELETE = adminRoute<Params>(async ({ params, admin }) => {
  await moveToTrash("BLOG", parseId(params.id), admin.username);
  return {};
});
