import { after } from "next/server";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, parseId, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { galleryOf, projectImages, readProject } from "@/lib/projects";
import { BUCKETS, removeFiles } from "@/lib/storage";
import { moveToTrash } from "@/lib/trash";

type Params = { id: string };

async function findProject(id: number) {
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) throw new ApiError(404, "Proyek tidak ditemukan.");
  return project;
}

export const GET = adminRoute<Params>(async ({ params }) => {
  const project = await findProject(parseId(params.id));
  return { project: { ...project, galleryImageUrls: galleryOf(project) } };
});

export const PUT = adminRoute<Params>(async ({ request, params, admin }) => {
  const existing = await findProject(parseId(params.id));
  const data = await readProject(await readJson(request), existing);
  const project = await prisma.project.update({
    where: { id: existing.id },
    data,
  });
  await logActivity(admin.username, "UPDATE", "PROJECT", project.title);
  after(() => removeFiles(BUCKETS.projects, projectImages(existing)));
  return { project };
});

export const PATCH = adminRoute<Params>(async ({ request, params, admin }) => {
  const { featured } = await readJson(request);
  if (typeof featured !== "boolean") {
    throw new ApiError(400, "Format data yang dikirim tidak valid.");
  }
  const project = await prisma.project.update({
    where: { id: parseId(params.id) },
    data: { featured },
  });
  await logActivity(admin.username, "UPDATE", "PROJECT", project.title);
  return {};
});

export const DELETE = adminRoute<Params>(async ({ params, admin }) => {
  await moveToTrash("PROJECT", parseId(params.id), admin.username);
  return {};
});
