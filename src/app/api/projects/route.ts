import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { PROJECT_ORDER, readProject } from "@/lib/projects";

export const GET = adminRoute(async () => ({
  projects: await prisma.project.findMany({
    orderBy: PROJECT_ORDER,
    select: {
      id: true,
      title: true,
      slug: true,
      client: true,
      year: true,
      type: true,
      category: true,
      imageUrl: true,
      published: true,
      featured: true,
      updatedAt: true,
    },
  }),
}));

export const POST = adminRoute(async ({ request, admin }) => {
  const data = await readProject(await readJson(request));
  const project = await prisma.project.create({ data });
  await logActivity(admin.username, "CREATE", "PROJECT", project.title);
  return NextResponse.json({ success: true, project }, { status: 201 });
});
