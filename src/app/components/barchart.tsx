"use client";

import { useState } from "react";
import { formatDate, formatNumber } from "@/lib/format";

/** One bar per day. `unit` names what is counted, for example "pesan". */
export default function BarChart({
  days,
  unit,
  empty,
}: {
  days: { date: string; count: number }[];
  unit: string;
  empty: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...days.map((day) => day.count));
  // Keeps a day with a count of one from looking like a peak.
  const max = Math.max(highest, 4);

  if (highest === 0) {
    return <p className="px-4 pb-5 text-sm text-body sm:px-5">{empty}</p>;
  }

  return (
    <figure className="px-4 pb-5 sm:px-5">
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div
          aria-hidden="true"
          className="flex h-36 flex-col justify-between text-right text-xs tabular-nums text-body"
        >
          <span>{formatNumber(max)}</span>
          <span>0</span>
        </div>

        <div
          aria-hidden="true"
          onPointerLeave={() => setActive(null)}
          className="flex h-36 border-b border-t border-b-body/40 border-t-line"
        >
          {days.map((day, index) => (
            <div
              key={day.date}
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
              className="relative flex flex-1 items-end justify-center px-px"
            >
              {day.count > 0 && (
                <div
                  className={`grow-y w-full max-w-3 rounded-t-[4px] transition-colors duration-150 ${
                    active === index ? "bg-accent" : "bg-brand"
                  }`}
                  style={{
                    height: `${(day.count / max) * 100}%`,
                    animationDelay: `${index * 12}ms`,
                  }}
                />
              )}
              {active === index && (
                <div
                  className={`pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg ${
                    index < days.length / 2 ? "left-full" : "right-full"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    {formatNumber(day.count)} {unit}
                  </span>
                  <span className="text-body">{formatDate(day.date)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div
          aria-hidden="true"
          className="col-start-2 mt-2 flex justify-between text-xs text-body"
        >
          <span>{formatDate(days[0].date)}</span>
          <span>Hari ini</span>
        </div>
      </div>

      <figcaption className="sr-only">
        Jumlah {unit} per hari:{" "}
        {days
          .filter((day) => day.count > 0)
          .map((day) => `${formatDate(day.date)}, ${day.count} ${unit}`)
          .join("; ")}
        .
      </figcaption>
    </figure>
  );
}
