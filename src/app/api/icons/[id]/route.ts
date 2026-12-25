import { after } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, parseId, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { BUCKETS, removeFiles } from "@/lib/storage";
import { readTechnology } from "@/lib/technologies";
import { moveToTrash } from "@/lib/trash";

type Params = { id: string };

export const PUT = adminRoute<Params>(async ({ request, params, admin }) => {
  const id = parseId(params.id);
  const existing = await prisma.technologyIcons.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Teknologi tidak ditemukan.");

  const data = await readTechnology(await readJson(request), existing);
  const technology = await prisma.technologyIcons.update({
    where: { id },
    data,
  });
  await logActivity(admin.username, "UPDATE", "TECHNOLOGY", technology.name);
  after(() => removeFiles(BUCKETS.technologies, [existing.iconUrl]));
  return { technology };
});

export const DELETE = adminRoute<Params>(async ({ params, admin }) => {
  await moveToTrash("TECHNOLOGY", parseId(params.id), admin.username);
  return {};
});
