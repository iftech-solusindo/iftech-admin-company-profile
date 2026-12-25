import { adminRoute, ApiError, readJson } from "@/lib/api";
import { RESTORABLE, restorePageViews, restoreRows } from "@/lib/restore";
import type { Row } from "@/lib/trash";

const MAX_ROWS = 200;

export const POST = adminRoute(
  async ({ request, admin }) => {
    const { table, rows, overwrite } = await readJson(request);
    const invalid = new ApiError(400, "Isi cadangan tidak valid.");
    if (
      !Array.isArray(rows) ||
      rows.length > MAX_ROWS ||
      !rows.every((row) => row && typeof row === "object")
    ) {
      throw invalid;
    }

    if (table === "page_views") {
      return { added: await restorePageViews(rows as Row[]) };
    }
    if (
      !RESTORABLE.includes(String(table)) ||
      !rows.every((row) => Number.isInteger(row.id) && row.id > 0)
    ) {
      throw invalid;
    }
    return restoreRows(
      String(table),
      rows as Row[],
      overwrite === true,
      admin.username,
    );
  },
  { superAdmin: true },
);
