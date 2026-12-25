import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { readTechnology } from "@/lib/technologies";

export const GET = adminRoute(async () => ({
  technologies: await prisma.technologyIcons.findMany({
    orderBy: { name: "asc" },
  }),
}));

export const POST = adminRoute(async ({ request, admin }) => {
  const data = await readTechnology(await readJson(request));
  const technology = await prisma.technologyIcons.create({ data });
  await logActivity(admin.username, "CREATE", "TECHNOLOGY", technology.name);
  return NextResponse.json({ success: true, technology }, { status: 201 });
});
