import { adminRoute } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 50;

export const GET = adminRoute(
  async ({ request }) => {
    const search = new URL(request.url).searchParams;
    const page = Math.max(1, Math.trunc(Number(search.get("page"))) || 1);
    const [entries, total] = await Promise.all([
      prisma.activityLog.findMany({
        orderBy: { id: "desc" },
        skip: (Math.min(page, 100_000) - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.activityLog.count(),
    ]);
    return { entries, total, pages: Math.ceil(total / PAGE_SIZE) };
  },
  { superAdmin: true },
);
