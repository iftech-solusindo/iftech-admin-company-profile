"use client";

import { useRef, useState } from "react";
import {
  DatabaseBackup,
  Download,
  FileUp,
  Plus,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { formatBytes, formatDateTime } from "@/lib/format";
import { api, fetchBlob, toastError } from "@/lib/request";
import { useSession } from "./adminlayout";
import { useRestore } from "./restoredialog";
import {
  Empty,
  LoadError,
  PageHeader,
  Panel,
  RowSkeletons,
  SubmitButton,
} from "./ui";
import { useApi } from "./useapi";

interface Snapshots {
  snapshots: { name: string; bytes: number; createdAt: string }[];
  /** How many are kept before the oldest is dropped. */
  kept: number;
  lastFull: string | null;
}

export default function BackupPanel() {
  const { data, error, reload } = useApi<Snapshots>("/api/backup/snapshots");
  const { status } = useSession();
  const [creating, setCreating] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const restore = useRestore(() => {
    reload();
    status.reload();
  });

  async function create() {
    setCreating(true);
    try {
      await api("/api/backup/snapshots", { method: "POST" });
      await reload();
      toast.success("Cadangan dibuat");
    } catch (problem) {
      toastError("Cadangan gagal dibuat", problem);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Cadangan Data"
        description="Salinan isi panel, untuk berjaga-jaga kalau data hilang atau salah ubah."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Cadangan harian"
          description={`Dibuat otomatis sekali sehari saat panel dibuka, dan ${data?.kept ?? 30} terakhir disimpan di Supabase. Isinya semua data dan teks artikel, tanpa gambar.`}
          aside={
            <SubmitButton
              type="button"
              onClick={create}
              busy={creating}
              busyLabel="Membuat…"
              className="button button-secondary"
            >
              <Plus aria-hidden="true" size={16} />
              Buat sekarang
            </SubmitButton>
          }
        >
          {error && !data ? (
            <LoadError message={error} onRetry={reload} />
          ) : !data ? (
            <RowSkeletons rows={4} />
          ) : data.snapshots.length === 0 ? (
            <Empty icon={DatabaseBackup} title="Belum ada cadangan">
              Cadangan pertama dibuat sebentar lagi. Muat ulang halaman ini,
              atau klik Buat sekarang.
            </Empty>
          ) : (
            <ul className="border-t border-line">
              {data.snapshots.map((snapshot) => (
                <li
                  key={snapshot.name}
                  className="flex items-center gap-3 border-b border-line py-2.5 pl-4 pr-3 last:border-0 sm:pl-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {formatDateTime(snapshot.createdAt)}
                    </span>
                    <span className="block text-[13px] text-body">
                      {formatBytes(snapshot.bytes)}
                    </span>
                  </span>
                  <a
                    href={`/api/backup/snapshots/${snapshot.name}`}
                    download
                    aria-label={`Unduh cadangan ${formatDateTime(snapshot.createdAt)}`}
                    title="Unduh"
                    className="icon-button"
                  >
                    <Download aria-hidden="true" size={17} />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      restore.start(() =>
                        fetchBlob(`/api/backup/snapshots/${snapshot.name}`),
                      )
                    }
                    className="button button-secondary"
                  >
                    <RotateCcw aria-hidden="true" size={15} />
                    Pulihkan
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel
            title="Cadangan lengkap"
            description="Satu berkas ZIP berisi semua data dan semua gambar. Simpan di luar Supabase, minimal sebulan sekali."
          >
            <div className="space-y-3 px-4 pb-5 text-sm leading-6 sm:px-5">
              <p>
                {!data
                  ? "Memeriksa…"
                  : data.lastFull
                    ? `Terakhir diunduh ${formatDateTime(data.lastFull)}.`
                    : "Belum pernah diunduh."}
              </p>
              <a
                href="/api/backup"
                download
                className="button button-secondary"
              >
                <Download aria-hidden="true" size={16} />
                Unduh cadangan lengkap
              </a>
              <p className="text-[13px] leading-5 text-body">
                Berkas ini memuat data pribadi pengirim pesan, jadi simpan di
                tempat yang aman. Password akun tidak ikut disimpan.
              </p>
            </div>
          </Panel>

          <Panel
            title="Pulihkan dari berkas"
            description="Pilih ZIP cadangan yang pernah Anda unduh dari panel ini. Isinya ditampilkan dulu sebelum ada yang diubah."
          >
            <div className="px-4 pb-5 sm:px-5">
              <input
                ref={fileInput}
                type="file"
                hidden
                accept=".zip,application/zip"
                aria-label="Pilih berkas cadangan"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) restore.start(async () => file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="button button-secondary"
              >
                <FileUp aria-hidden="true" size={16} />
                Pilih berkas ZIP
              </button>
            </div>
          </Panel>
        </div>
      </div>
      {restore.dialog}
    </>
  );
}
