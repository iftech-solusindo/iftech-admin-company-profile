import { adminRoute } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const GET = adminRoute(async () => {
  const start = performance.now();
  await prisma.$queryRaw`select 1`;
  const latency = Math.round(performance.now() - start);
  const newMessages = await prisma.contactMessage.count({
    where: { status: "NEW" },
  });
  return { latency, newMessages };
});
