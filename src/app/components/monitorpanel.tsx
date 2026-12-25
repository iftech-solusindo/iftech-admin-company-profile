"use client";

import type { ReactNode } from "react";
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatNumber,
  formatTime,
} from "@/lib/format";
import {
  Alert,
  Badge,
  LoadError,
  PageHeader,
  Panel,
  RefreshButton,
  RowSkeletons,
} from "./ui";
import { useApi } from "./useapi";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

interface MonitorData {
  ref: string;
  project: Result<{
    name: string;
    region: string;
    status: string;
    createdAt: string;
  }>;
  plan: { name: string; assumed: boolean };
  quota: { database: number; storage: number };
  services: {
    name: string;
    healthy: boolean;
    latency: number | null;
    detail: string | null;
  }[];
  database: Result<{
    bytes: number;
    version: string;
    startedAt: string;
    connections: number;
    maxConnections: number;
    cacheHit: number | null;
  }>;
  tables: Result<
    { name: string; bytes: number; rls: boolean; rows: number | null }[]
  >;
  storage: Result<{
    buckets: {
      id: string;
      public: boolean;
      maxBytes: number | null;
      files: number;
      bytes: number;
    }[];
    missing: string[];
  }>;
  updatedAt: string;
}

function Meter({
  label,
  used,
  total,
  percent,
}: {
  label: string;
  used: string;
  total: string;
  percent: number;
}) {
  const fill =
    percent >= 90 ? "bg-bad" : percent >= 70 ? "bg-warn" : "bg-brand";

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-body">{label}</p>
        {percent >= 70 && (
          <Badge tone={percent >= 90 ? "bad" : "warn"}>
            {percent >= 90 ? "Hampir penuh" : "Mulai penuh"}
          </Badge>
        )}
      </div>
      <p className="mt-1 text-lg font-semibold tracking-tight">{used}</p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={`${used} dari ${total}`}
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/10"
      >
        <div
          className={`grow-x h-full rounded-full transition-[width] duration-500 ${fill}`}
          style={{ width: `${Math.min(Math.max(percent, 0.5), 100)}%` }}
        />
      </div>
      <p className="mt-2 text-[13px] text-body">
        {formatNumber(percent)}% dari {total}
      </p>
    </div>
  );
}

function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 px-4 pb-5 sm:grid-cols-2 sm:px-5 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-body">{label}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 pb-5 sm:px-5">
      <Alert tone="warn">{children}</Alert>
    </div>
  );
}

export default function MonitorPanel() {
  const { data, error, loading, reload } = useApi<MonitorData>(
    "/api/monitor",
    30_000,
  );

  const down = data?.services.filter((service) => !service.healthy) ?? [];
  const project = data?.project.ok ? data.project.data : null;
  const database = data?.database.ok ? data.database.data : null;
  const storage = data?.storage.ok ? data.storage.data : null;
  const storedBytes =
    storage?.buckets.reduce((total, bucket) => total + bucket.bytes, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Server Supabase"
        description="Kondisi layanan, kapasitas, dan isi basis data. Diperbarui otomatis tiap 30 detik."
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
          {error && (
            <Alert>
              Pembaruan terakhir gagal, angka di bawah dari pukul{" "}
              {formatTime(data.updatedAt)}. {error}
            </Alert>
          )}

          <Panel
            title={project?.name ?? "Proyek Supabase"}
            description={`Diperiksa pukul ${formatTime(data.updatedAt)}`}
            aside={
              <Badge tone={down.length > 0 ? "bad" : "good"}>
                {down.length > 0
                  ? `${down.length} layanan bermasalah`
                  : "Semua layanan normal"}
              </Badge>
            }
          >
            {!data.project.ok && (
              <Problem>
                Nama proyek, region, dan paket tidak bisa diambil.{" "}
                {data.project.error}
              </Problem>
            )}
            <Facts
              items={[
                ["Project ref", data.ref],
                ...(project
                  ? ([
                      ["Region", project.region],
                      ["Dibuat", formatDate(project.createdAt)],
                    ] as [string, ReactNode][])
                  : []),
                [
                  "Paket",
                  <>
                    <span className="capitalize">{data.plan.name}</span>
                    {data.plan.assumed && (
                      <span className="block text-sm font-normal text-body">
                        Perkiraan. Atur SUPABASE_PLAN bila beda.
                      </span>
                    )}
                  </>,
                ],
                ...(database
                  ? ([
                      ["Versi PostgreSQL", database.version],
                      ["Menyala sejak", formatDuration(database.startedAt)],
                    ] as [string, ReactNode][])
                  : []),
              ]}
            />
          </Panel>

          <Panel
            title="Layanan"
            description="Diperiksa langsung dari server admin, beserta waktu jawabnya."
          >
            <ul className="grid border-t border-line sm:grid-cols-2 xl:grid-cols-4">
              {data.services.map((service) => (
                <li
                  key={service.name}
                  className="-mb-px border-b border-line px-4 py-4 sm:px-5 sm:odd:border-r xl:border-r xl:last:border-r-0"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{service.name}</span>
                    <Badge tone={service.healthy ? "good" : "bad"}>
                      {service.healthy ? "Normal" : "Gangguan"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] tabular-nums text-body">
                    {service.detail ??
                      `Menjawab dalam ${formatNumber(service.latency ?? 0)} ms`}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Kapasitas">
            {!data.database.ok && <Problem>{data.database.error}</Problem>}
            <div className="grid gap-8 px-4 pb-5 sm:px-5 md:grid-cols-3">
              {database && (
                <Meter
                  label="Basis data"
                  used={formatBytes(database.bytes)}
                  total={formatBytes(data.quota.database)}
                  percent={(database.bytes / data.quota.database) * 100}
                />
              )}
              {storage && (
                <Meter
                  label="Storage"
                  used={formatBytes(storedBytes)}
                  total={formatBytes(data.quota.storage)}
                  percent={(storedBytes / data.quota.storage) * 100}
                />
              )}
              {database && (
                <Meter
                  label="Koneksi basis data"
                  used={`${database.connections} koneksi`}
                  total={`${database.maxConnections} koneksi`}
                  percent={
                    (database.connections / database.maxConnections) * 100
                  }
                />
              )}
            </div>
            {database?.cacheHit != null && (
              <p className="border-t border-line px-4 py-3 text-[13px] text-body sm:px-5">
                {formatNumber(database.cacheHit)}% pembacaan data dilayani dari
                memori.{" "}
                {database.cacheHit >= 95
                  ? "Ini kondisi yang baik."
                  : "Di bawah 95%, basis data lebih sering membaca disk dan bisa terasa lambat."}
              </p>
            )}
          </Panel>

          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Panel
              title="Tabel"
              description="Jumlah baris, ukuran, dan status Row Level Security."
            >
              {data.tables.ok ? (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th className="text-right!">Baris</th>
                        <th className="text-right!">Ukuran</th>
                        <th>RLS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.tables.data.map((table) => (
                        <tr key={table.name}>
                          <td className="font-medium">{table.name}</td>
                          <td className="text-right tabular-nums">
                            {table.rows === null
                              ? "Sistem"
                              : formatNumber(table.rows)}
                          </td>
                          <td className="whitespace-nowrap text-right tabular-nums">
                            {formatBytes(table.bytes)}
                          </td>
                          <td>
                            <Badge tone={table.rls ? "good" : "bad"}>
                              {table.rls ? "Aktif" : "Mati"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Problem>{data.tables.error}</Problem>
              )}
            </Panel>

            <Panel
              title="Bucket Storage"
              description="Tempat gambar dan isi artikel disimpan."
            >
              {!data.storage.ok && <Problem>{data.storage.error}</Problem>}
              {storage && storage.missing.length > 0 && (
                <Problem>
                  Bucket {storage.missing.join(", ")} belum ada. Bucket itu
                  dibuat otomatis saat gambar pertama diunggah ke sana.
                </Problem>
              )}
              {storage && storage.buckets.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th className="text-right!">Berkas</th>
                        <th className="text-right!">Ukuran</th>
                        <th className="text-right!">Batas per berkas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {storage.buckets.map((bucket) => (
                        <tr key={bucket.id}>
                          <td>
                            <span className="block font-medium">
                              {bucket.id}
                            </span>
                            <span className="text-body">
                              {bucket.public ? "Publik" : "Privat"}
                            </span>
                          </td>
                          <td className="text-right tabular-nums">
                            {formatNumber(bucket.files)}
                          </td>
                          <td className="whitespace-nowrap text-right tabular-nums">
                            {formatBytes(bucket.bytes)}
                          </td>
                          <td className="whitespace-nowrap text-right tabular-nums">
                            {bucket.maxBytes
                              ? formatBytes(bucket.maxBytes)
                              : "Tanpa batas"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
