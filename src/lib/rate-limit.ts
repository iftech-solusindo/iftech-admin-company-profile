import { prisma } from "./prisma";

/**
 * Counts one attempt for `key` and returns the minutes left when it is over
 * the limit, or 0. Counting first keeps parallel requests within the limit.
 */
export async function countAttempt(key: string, max: number): Promise<number> {
  await prisma.$executeRaw`delete from login_attempts where "resetAt" <= now()`;
  const [entry] = await prisma.$queryRaw<{ count: number; minutes: number }[]>`
    insert into login_attempts as a ("key", "count", "resetAt")
    values (${key}, 1, now() + interval '15 minutes')
    on conflict ("key") do update set "count" = a."count" + 1
    returning a."count",
      ceil(extract(epoch from a."resetAt" - now()) / 60)::int as "minutes"
  `;
  return entry.count > max ? Math.max(entry.minutes, 1) : 0;
}

/** Takes back one counted attempt that turned out to be correct. */
export async function refundAttempt(key: string) {
  await prisma.$executeRaw`
    update login_attempts set "count" = "count" - 1
    where "key" = ${key} and "count" > 0
  `;
}

export async function clearAttempts(key: string) {
  await prisma.loginAttempt.deleteMany({ where: { key } });
}
