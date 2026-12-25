import type { TechnologyIcons } from "../generated/prisma/client";
import { ApiError, assertValid } from "./api";
import { prisma } from "./prisma";
import { acceptImage, BUCKETS } from "./storage";
import { validateTechnology } from "./validation";

export async function readTechnology(
  body: Record<string, unknown>,
  existing?: TechnologyIcons,
) {
  const name = String(body.name ?? "").trim();
  assertValid(validateTechnology({ name }));

  const iconUrl = acceptImage(BUCKETS.technologies, body.iconUrl, [
    existing?.iconUrl ?? null,
  ]);
  if (!iconUrl) assertValid({ icon: "Ikon wajib dipilih." });

  const owner = await prisma.technologyIcons.findUnique({ where: { name } });
  if (owner && owner.id !== existing?.id) {
    const message = "Teknologi dengan nama ini sudah ada.";
    throw new ApiError(409, message, { name: message });
  }
  return { name, iconUrl };
}
