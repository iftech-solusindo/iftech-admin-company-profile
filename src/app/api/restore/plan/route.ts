import { adminRoute, ApiError, readJson } from "@/lib/api";
import { findMissingIds, RESTORABLE } from "@/lib/restore";

/** Tells which rows of a backup no longer exist. */
export const POST = adminRoute(
  async ({ request }) => {
    const { ids } = await readJson(request);
    const missing: Record<string, number[]> = {};
    for (const table of RESTORABLE) {
      const wanted = (ids as Record<string, unknown> | null)?.[table] ?? [];
      if (
        !Array.isArray(wanted) ||
        !wanted.every((id) => Number.isInteger(id) && id > 0 && id < 2 ** 31)
      ) {
        throw new ApiError(400, "Isi cadangan tidak valid.");
      }
      missing[table] = await findMissingIds(table, wanted);
    }
    return { missing };
  },
  { superAdmin: true },
);
