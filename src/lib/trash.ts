import type { Prisma } from "../generated/prisma/client";
import { logActivity, type Kind } from "./activity";
import { ApiError } from "./api";
import { removeArticleFiles } from "./blogs";
import { prisma } from "./prisma";
import { BUCKETS, removeFiles } from "./storage";

export const TRASH_DAYS = 30;

export type TrashKind = Exclude<Kind, "ADMIN">;
export type Row = Record<string, unknown>;

interface Table {
  findUnique(args: { where: { id: number } }): Promise<Row | null>;
  delete(args: { where: { id: number } }): Promise<Row>;
  create(args: { data: Row }): Promise<Row>;
}

const tables = {
  BLOG: "blog",
  PROJECT: "project",
  TECHNOLOGY: "technologyIcons",
  MESSAGE: "contactMessage",
} as const;

const missing: Record<TrashKind, string> = {
  BLOG: "Artikel tidak ditemukan.",
  PROJECT: "Proyek tidak ditemukan.",
  TECHNOLOGY: "Teknologi tidak ditemukan.",
  MESSAGE: "Pesan tidak ditemukan.",
};

// The four tables share these calls, but Prisma types each one separately.
function table(client: Prisma.TransactionClient, kind: TrashKind) {
  return client[tables[kind]] as unknown as Table;
}

/** Expired items are hidden at once and removed by the daily maintenance. */
export function trashCutoff() {
  return new Date(Date.now() - TRASH_DAYS * 86_400_000);
}

/** Moves the row to the trash table. Its files stay until it is purged. */
export async function moveToTrash(
  kind: TrashKind,
  id: number,
  username: string,
) {
  const title = await prisma.$transaction(async (tx) => {
    const row = await table(tx, kind).findUnique({ where: { id } });
    if (!row) throw new ApiError(404, missing[kind]);

    const title = String(row.title ?? row.name);
    await tx.trashItem.create({
      data: {
        kind,
        title,
        data: JSON.parse(JSON.stringify(row)),
        deletedBy: username,
      },
    });
    await table(tx, kind).delete({ where: { id } });
    return title;
  });
  await logActivity(username, "TRASH", kind, title);
}

export async function restoreFromTrash(id: number, username: string) {
  const item = await prisma.$transaction(async (tx) => {
    const item = await tx.trashItem.findUnique({ where: { id } });
    if (!item) {
      throw new ApiError(404, "Data sudah tidak ada di tempat sampah.");
    }

    const kind = item.kind as TrashKind;
    // An empty JSON column cannot be written back as a plain null.
    const row = Object.fromEntries(
      Object.entries(item.data as Row).filter(([, value]) => value !== null),
    );
    await tx.trashItem.delete({ where: { id } });
    try {
      await table(tx, kind).create({ data: row });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
      throw new ApiError(
        409,
        kind === "TECHNOLOGY"
          ? "Nama ini sudah dipakai teknologi lain. Ubah namanya dulu, lalu pulihkan."
          : "Slug-nya sudah dipakai data lain. Ubah slug itu dulu, lalu pulihkan.",
      );
    }
    return item;
  });
  await logActivity(username, "RESTORE", item.kind as Kind, item.title);
}

export async function removeItemFiles(item: { kind: string; data: unknown }) {
  const data = item.data as Record<string, string | null>;
  if (item.kind === "BLOG") {
    await removeArticleFiles(data);
  } else if (item.kind === "PROJECT") {
    await removeFiles(BUCKETS.projects, [
      data.imageUrl,
      data.projectDetailsImageUrl,
      data.ourResponsibilityImageUrl,
      data.galleryImageUrl,
      ...((data.galleryImageUrls ?? []) as unknown as string[]),
    ]);
  } else if (item.kind === "TECHNOLOGY") {
    await removeFiles(BUCKETS.technologies, [data.iconUrl]);
  }
}

export async function purgeExpired() {
  const expired = await prisma.trashItem.findMany({
    where: { deletedAt: { lt: trashCutoff() } },
  });
  for (const item of expired) {
    const { count } = await prisma.trashItem.deleteMany({
      where: { id: item.id },
    });
    if (count > 0) await removeItemFiles(item);
  }
}
