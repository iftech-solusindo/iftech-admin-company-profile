const dayOf = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });

/** The date in Jakarta as YYYY-MM-DD. */
export function dayKey(date: Date | number): string {
  return dayOf.format(date);
}

/** One entry per day up to today, with 0 for days that have no data. */
export function fillDays(counts: Map<string, number>, days: number) {
  return Array.from({ length: days }, (_, index) => {
    const date = dayKey(Date.now() - (days - 1 - index) * 86_400_000);
    return { date, count: counts.get(date) ?? 0 };
  });
}
