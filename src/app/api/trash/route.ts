import { adminRoute } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { TRASH_DAYS, trashCutoff } from "@/lib/trash";

export const GET = adminRoute(async ({ admin }) => {
  const items = await prisma.trashItem.findMany({
    where: { deletedAt: { gte: trashCutoff() } },
    orderBy: { id: "desc" },
    omit: { data: true },
  });
  return {
    items: items.map((item) => ({
      ...item,
      expiresAt: new Date(item.deletedAt.getTime() + TRASH_DAYS * 86_400_000),
    })),
    canDelete: admin.role === "SUPER_ADMIN",
  };
});
