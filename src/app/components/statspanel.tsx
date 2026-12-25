"use client";

import { useState } from "react";
import { ChartColumn } from "lucide-react";
import { formatNumber } from "@/lib/format";
import BarChart from "./barchart";
import {
  Empty,
  Filters,
  LoadError,
  PageHeader,
  Panel,
  RefreshButton,
  RowSkeletons,
} from "./ui";
import { useApi } from "./useapi";

interface Stats {
  days: { date: string; count: number }[];
  today: number;
  week: number;
  month: number;
  pages: { path: string; title: string; count: number }[];
}

type Filter = "all" | "/blogs/" | "/projects/";

export default function StatsPanel() {
  const { data, error, loading, reload } = useApi<Stats>("/api/stats");
  const [filter, setFilter] = useState<Filter>("all");

  const pages = data?.pages ?? [];
  const matching = (value: Filter) =>
    value === "all"
      ? pages
      : pages.filter((page) => page.path.startsWith(value));
  const shown = matching(filter).slice(0, 20);
  const highest = shown[0]?.count ?? 1;

  return (
    <>
      <PageHeader
        title="Statistik"
        description="Kunjungan ke website dalam 30 hari terakhir. Halaman yang dibuka berulang dalam satu sesi dihitung sekali."
      >
        <RefreshButton loading={loading} onClick={reload} />
      </PageHeader>

      {!data ? (
        <div className="panel overflow-hidden">
          {error ? (
            <LoadError message={error} onRetry={reload} />
          ) : (
            <RowSkeletons />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <Panel title="Kunjungan per hari">
            <dl className="flex flex-wrap gap-x-10 gap-y-3 px-4 pb-5 sm:px-5">
              {(
                [
                  ["Hari ini", data.today],
                  ["7 hari", data.week],
                  ["30 hari", data.month],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-body">{label}</dt>
                  <dd className="text-2xl font-semibold tracking-tight">
                    {formatNumber(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <BarChart
              days={data.days}
              unit="kunjungan"
              empty="Belum ada kunjungan yang tercatat."
            />
          </Panel>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="type-h2">Halaman paling banyak dibuka</h2>
              <Filters
                label="Saring halaman"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "Semua", count: pages.length },
                  {
                    value: "/blogs/",
                    label: "Artikel",
                    count: matching("/blogs/").length,
                  },
                  {
                    value: "/projects/",
                    label: "Proyek",
                    count: matching("/projects/").length,
                  },
                ]}
              />
            </div>
            <div className="panel overflow-hidden">
              {shown.length === 0 ? (
                <Empty icon={ChartColumn} title="Belum ada data">
                  Kunjungan mulai tercatat setelah website versi terbaru
                  dipasang.
                </Empty>
              ) : (
                <ol>
                  {shown.map((page) => (
                    <li
                      key={page.path}
                      className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 border-b border-line px-4 py-3 text-sm last:border-0 sm:px-5 md:grid-cols-[1fr_14rem_4rem]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {page.title}
                        </span>
                        <span className="block truncate text-[13px] text-body">
                          {page.path}
                        </span>
                      </span>
                      <span aria-hidden="true" className="h-1.5 max-md:hidden">
                        <span
                          className="grow-x block h-full rounded-full bg-brand"
                          style={{ width: `${(page.count / highest) * 100}%` }}
                        />
                      </span>
                      <span className="text-right font-medium tabular-nums">
                        {formatNumber(page.count)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
