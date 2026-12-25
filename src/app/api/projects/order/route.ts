import { adminRoute, ApiError, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const PUT = adminRoute(async ({ request }) => {
  const { ids } = await readJson(request);
  if (
    !Array.isArray(ids) ||
    ids.length > 1000 ||
    !ids.every((id) => Number.isInteger(id) && id > 0 && id < 2 ** 31)
  ) {
    throw new ApiError(400, "Urutan proyek tidak valid.");
  }
  // Plain SQL, so moving a project does not count as editing all of them.
  await prisma.$executeRaw`
    update projects p set "position" = o.position::int
    from unnest(${ids}::int[]) with ordinality as o (id, position)
    where p.id = o.id
  `;
  return {};
});
