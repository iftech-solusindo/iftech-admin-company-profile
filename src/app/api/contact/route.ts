import { adminRoute } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = adminRoute(async () => ({
  contactMessages: await prisma.contactMessage.findMany({
    orderBy: { createdAt: "desc" },
  }),
}));
