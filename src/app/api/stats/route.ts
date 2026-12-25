import { adminRoute } from "@/lib/api";
import { dayKey, fillDays } from "@/lib/days";
import { prisma } from "@/lib/prisma";

const DAYS = 30;
const PAGES: Record<string, string> = {
  "/": "Beranda",
  "/about-us": "Tentang Kami",
  "/solutions": "Solusi",
  "/projects": "Daftar Proyek",
  "/blogs": "Daftar Blog",
  "/contactus": "Kontak",
};

export const GET = adminRoute(async () => {
  const since = new Date(dayKey(Date.now() - (DAYS - 1) * 86_400_000));
  const [daily, paths, blogs, projects] = await Promise.all([
    prisma.pageView.groupBy({
      by: ["day"],
      where: { day: { gte: since } },
      _sum: { count: true },
    }),
    prisma.pageView.groupBy({
      by: ["path"],
      where: { day: { gte: since } },
      _sum: { count: true },
    }),
    prisma.blog.findMany({ select: { slug: true, title: true } }),
    prisma.project.findMany({ select: { slug: true, title: true } }),
  ]);

  const titles = new Map([
    ...Object.entries(PAGES),
    ...blogs.map((item): [string, string] => [
      `/blogs/${item.slug}`,
      item.title,
    ]),
    ...projects.map((item): [string, string] => [
      `/projects/${item.slug}`,
      item.title,
    ]),
  ]);
  const perDay = new Map(
    daily.map((row) => [
      row.day.toISOString().slice(0, 10),
      row._sum.count ?? 0,
    ]),
  );
  const days = fillDays(perDay, DAYS);
  const sum = (items: { count: number }[]) =>
    items.reduce((total, item) => total + item.count, 0);

  return {
    days,
    today: days[DAYS - 1].count,
    week: sum(days.slice(-7)),
    month: sum(days),
    pages: paths
      .map(({ path, _sum }) => ({
        path,
        title: titles.get(path) ?? path,
        count: _sum.count ?? 0,
      }))
      .sort((a, b) => b.count - a.count),
  };
});
