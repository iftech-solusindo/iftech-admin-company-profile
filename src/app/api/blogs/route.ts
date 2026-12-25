import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, readJson } from "@/lib/api";
import { readBlog, saveBlog } from "@/lib/blogs";
import { prisma } from "@/lib/prisma";
import { BUCKETS, storageUrl } from "@/lib/storage";

export const GET = adminRoute(async () => {
  const blogs = await prisma.blog.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      imageUrl: true,
      published: true,
      publishAt: true,
      updatedAt: true,
    },
  });
  return {
    blogs: blogs.map((blog) => ({
      ...blog,
      imageUrl: storageUrl(BUCKETS.blogs, blog.imageUrl),
    })),
  };
});

export const POST = adminRoute(async ({ request, admin }) => {
  const input = await readBlog(await readJson(request));
  const blog = await saveBlog(input, (data) => prisma.blog.create({ data }));
  await logActivity(admin.username, "CREATE", "BLOG", blog.title);
  return NextResponse.json({ success: true, blog }, { status: 201 });
});
