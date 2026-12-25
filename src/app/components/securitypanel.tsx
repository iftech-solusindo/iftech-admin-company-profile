"use client";

import { formatDateTime } from "@/lib/format";
import {
  LoadError,
  PageHeader,
  Panel,
  RefreshButton,
  RowSkeletons,
  toneIcons,
  type Tone,
} from "./ui";
import { useApi } from "./useapi";

type State = "pass" | "warn" | "fail" | "unknown";

interface SecurityData {
  checks: { title: string; state: State; detail: string; fix?: string }[];
  session: { username: string; expiresAt: string };
  admins: number;
}

const states: Record<
  State,
  { tone: Tone; label: string; color: string; order: number }
> = {
  fail: { tone: "bad", label: "Berbahaya", color: "text-bad", order: 0 },
  warn: { tone: "warn", label: "Perlu dicek", color: "text-warn", order: 1 },
  unknown: {
    tone: "neutral",
    label: "Tidak terbaca",
    color: "text-body",
    order: 2,
  },
  pass: { tone: "good", label: "Aman", color: "text-good", order: 3 },
};

const protections = [
  [
    "Percobaan masuk",
    "Setelah 5 kali salah, akun itu terkunci 15 menit untuk alamat yang sama.",
  ],
  [
    "Sesi login",
    "Berlaku 12 jam, ditandatangani, dan berakhir di semua perangkat saat password diganti.",
  ],
  [
    "Permintaan dari situs lain",
    "Perubahan data yang datang dari luar panel ini ditolak.",
  ],
  [
    "Unggahan gambar",
    "Isi berkas diperiksa, maksimal 4 MB. SVG yang memuat skrip ditolak.",
  ],
  [
    "Validasi isian",
    "Setiap isian diperiksa di browser, lalu diperiksa ulang di server.",
  ],
];

export default function SecurityPanel() {
  const { data, error, loading, reload } =
    useApi<SecurityData>("/api/security");

  const checks = [...(data?.checks ?? [])].sort(
    (a, b) => states[a.state].order - states[b.state].order,
  );
  const passed = checks.filter((check) => check.state === "pass").length;

  return (
    <>
      <PageHeader
        title="Keamanan"
        description="Pemeriksaan langsung terhadap akun admin, basis data, dan storage."
      >
        <RefreshButton loading={loading} onClick={reload} />
      </PageHeader>

      {error && (
        <div className="panel mb-6">
          <LoadError message={error} onRetry={reload} />
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Hasil pemeriksaan"
          description={
            data
              ? passed === checks.length
                ? `Semua ${checks.length} pemeriksaan aman.`
                : `${passed} dari ${checks.length} pemeriksaan aman. Yang perlu ditangani ada di atas.`
              : "Memeriksa konfigurasi server."
          }
        >
          {!data ? (
            !error && <RowSkeletons rows={7} />
          ) : (
            <ul className="border-t border-line">
              {checks.map((check) => {
                const state = states[check.state];
                const Icon = toneIcons[state.tone];
                return (
                  <li
                    key={check.title}
                    className="flex gap-3 border-b border-line px-4 py-3.5 last:border-0 sm:px-5"
                  >
                    <Icon
                      aria-hidden="true"
                      size={18}
                      className={`mt-[3px] shrink-0 ${state.color}`}
                    />
                    <div className="min-w-0 flex-1 text-sm leading-6">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <h3 className="font-medium">{check.title}</h3>
                        <span
                          className={`text-[13px] font-medium ${state.color}`}
                        >
                          {state.label}
                        </span>
                      </div>
                      <p className="break-words text-body">{check.detail}</p>
                      {check.fix && (
                        <p className="mt-0.5 break-words">{check.fix}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Sesi Anda">
            {data ? (
              <dl className="space-y-4 px-4 pb-5 text-sm sm:px-5">
                <div>
                  <dt className="text-body">Masuk sebagai</dt>
                  <dd className="break-words font-medium">
                    {data.session.username}
                  </dd>
                </div>
                <div>
                  <dt className="text-body">Berakhir otomatis</dt>
                  <dd className="font-medium">
                    {formatDateTime(data.session.expiresAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-body">Akun dengan akses penuh</dt>
                  <dd className="font-medium">{data.admins} akun</dd>
                </div>
              </dl>
            ) : (
              <div className="space-y-3 px-4 pb-5 sm:px-5">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-4 w-1/2" />
              </div>
            )}
          </Panel>

          <Panel title="Perlindungan yang aktif">
            <dl className="space-y-4 px-4 pb-5 text-sm leading-6 sm:px-5">
              {protections.map(([title, detail]) => (
                <div key={title}>
                  <dt className="font-medium">{title}</dt>
                  <dd className="text-pretty text-body">{detail}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
