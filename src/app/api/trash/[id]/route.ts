import { after } from "next/server";
import { logActivity, type Kind } from "@/lib/activity";
import { adminRoute, parseId } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { removeItemFiles, restoreFromTrash } from "@/lib/trash";

type Params = { id: string };

export const POST = adminRoute<Params>(async ({ params, admin }) => {
  await restoreFromTrash(parseId(params.id), admin.username);
  return {};
});

export const DELETE = adminRoute<Params>(
  async ({ params, admin }) => {
    const item = await prisma.trashItem.delete({
      where: { id: parseId(params.id) },
    });
    await logActivity(admin.username, "DELETE", item.kind as Kind, item.title);
    after(() => removeItemFiles(item));
    return {};
  },
  { superAdmin: true },
);
