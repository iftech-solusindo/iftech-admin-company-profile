import { Readable } from "node:stream";
import { adminRoute } from "@/lib/api";
import { backupName, createBackup } from "@/lib/backup";

export const GET = adminRoute(
  async ({ admin }) => {
    const backup = createBackup(admin.username, { full: true });
    return new Response(
      Readable.toWeb(Readable.from(backup)) as ReadableStream,
      {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${backupName()}"`,
        },
      },
    );
  },
  { superAdmin: true },
);
