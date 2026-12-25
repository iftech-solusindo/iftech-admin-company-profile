import { adminRoute } from "@/lib/api";
import { dayKey, fillDays } from "@/lib/days";
import { prisma } from "@/lib/prisma";

const DAYS = 30;

export const GET = adminRoute(async () => {
  const now = new Date();
  const since = new Date(now.getTime() - DAYS * 86_400_000);
  const recent = {
    orderBy: { updatedAt: "desc" },
    take: 6,
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  } as const;

  const [
    published,
    drafts,
    scheduled,
    projectDrafts,
    newMessages,
    software,
    government,
    projects,
    technologies,
    messages,
    recentMessages,
    messageDates,
    blogs,
    latestProjects,
  ] = await Promise.all([
    prisma.blog.count({
      where: {
        published: true,
        OR: [{ publishAt: null }, { publishAt: { lte: now } }],
      },
    }),
    prisma.blog.count({ where: { published: false } }),
    prisma.blog.count({ where: { published: true, publishAt: { gt: now } } }),
    prisma.project.count({ where: { published: false } }),
    prisma.contactMessage.count({ where: { status: "NEW" } }),
    prisma.project.count({ where: { type: "SOFTWARE" } }),
    prisma.project.count({ where: { type: "GOVERNMENT" } }),
    prisma.project.count(),
    prisma.technologyIcons.count(),
    prisma.contactMessage.count(),
    prisma.contactMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        name: true,
        subject: true,
        message: true,
        createdAt: true,
      },
    }),
    prisma.contactMessage.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.blog.findMany(recent),
    prisma.project.findMany(recent),
  ]);

  const perDay = new Map<string, number>();
  for (const { createdAt } of messageDates) {
    const day = dayKey(createdAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }

  const activities = [
    ...blogs.map((item) => ({ ...item, kind: "blog" as const })),
    ...latestProjects.map((item) => ({ ...item, kind: "project" as const })),
  ]
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 6)
    .map(({ id, title, kind, createdAt, updatedAt }) => ({
      id,
      title,
      kind,
      // The first save writes both dates a few milliseconds apart.
      isNew: updatedAt.getTime() - createdAt.getTime() < 1000,
      date: updatedAt,
    }));

  return {
    blogs: { published, drafts, scheduled },
    projects: {
      total: projects,
      drafts: projectDrafts,
      software,
      government,
    },
    technologies,
    messages: {
      total: messages,
      unread: newMessages,
      perDay: fillDays(perDay, DAYS),
      recent: recentMessages,
    },
    activities,
  };
});
