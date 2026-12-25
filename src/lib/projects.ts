import type { Prisma, Project } from "../generated/prisma/client";
import { ApiError, assertValid } from "./api";
import { prisma } from "./prisma";
import { acceptImage, BUCKETS } from "./storage";
import { MAX_GALLERY_IMAGES, validateProject } from "./validation";

/** The public site lists projects in the same order. */
export const PROJECT_ORDER: Prisma.ProjectOrderByWithRelationInput[] = [
  { featured: "desc" },
  { position: "asc" },
  { createdAt: "desc" },
];

/** Older versions of this panel only filled the single gallery column. */
export function galleryOf(project: Project): string[] {
  if (project.galleryImageUrls.length > 0) return project.galleryImageUrls;
  return project.galleryImageUrl ? [project.galleryImageUrl] : [];
}

export function projectImages(project: Project): (string | null)[] {
  return [
    project.imageUrl,
    project.projectDetailsImageUrl,
    project.ourResponsibilityImageUrl,
    ...galleryOf(project),
  ];
}

export async function readProject(
  body: Record<string, unknown>,
  existing?: Project,
) {
  const read = (name: string) => String(body[name] ?? "").trim();
  const list = (name: string) => {
    const value = body[name];
    if (!Array.isArray(value)) {
      throw new ApiError(400, "Format data yang dikirim tidak valid.");
    }
    return value.map((item) => String(item).trim()).filter(Boolean);
  };

  const values = {
    title: read("title"),
    slug: read("slug"),
    client: read("client"),
    year: read("year"),
    type: read("type"),
    clientLocation: read("clientLocation"),
    link: read("link"),
    category: read("category"),
    projectDetails: read("projectDetails"),
    ourResponsibility: read("ourResponsibility"),
    devices: list("devices"),
    responsibilities: list("responsibilities"),
    technologies: list("technologies"),
  };
  assertValid(validateProject(values));

  const stored = existing ? projectImages(existing) : [];
  const image = (value: unknown) =>
    acceptImage(BUCKETS.projects, value, stored);
  const gallery = list("galleryImageUrls").flatMap((url) => image(url) ?? []);
  if (gallery.length > MAX_GALLERY_IMAGES) {
    const message = `Galeri maksimal ${MAX_GALLERY_IMAGES} gambar.`;
    throw new ApiError(400, message, { gallery: message });
  }

  const owner = await prisma.project.findUnique({
    where: { slug: values.slug },
  });
  if (owner && owner.id !== existing?.id) {
    const message = "Slug sudah dipakai proyek lain.";
    throw new ApiError(409, message, { slug: message });
  }

  return {
    title: values.title,
    slug: values.slug,
    client: values.client || null,
    year: values.year ? Number(values.year) : null,
    type: values.type,
    clientLocation: values.clientLocation || null,
    link: values.link || null,
    category: values.category || null,
    projectDetails: values.projectDetails || null,
    ourResponsibility: values.ourResponsibility || null,
    devices: values.devices,
    responsibilities: values.responsibilities,
    technologies: values.technologies.map((name) => ({ name })),
    published: body.published === true,
    imageUrl: image(body.imageUrl),
    projectDetailsImageUrl: image(body.projectDetailsImageUrl),
    ourResponsibilityImageUrl: image(body.ourResponsibilityImageUrl),
    galleryImageUrl: gallery[0] ?? null,
    galleryImageUrls: gallery,
  };
}
