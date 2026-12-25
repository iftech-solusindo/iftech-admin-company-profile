"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Empty, LoadError, PageHeader, RowSkeletons } from "./ui";
import { useApi } from "./useapi";

interface Entry {
  id: number;
  username: string;
  action: string;
  kind: string | null;
  title: string | null;
  createdAt: string;
}

const actions: Record<string, string> = {
  CREATE: "Menambah",
  UPDATE: "Mengubah",
  TRASH: "Membuang ke sampah",
  RESTORE: "Memulihkan",
  DELETE: "Menghapus permanen",
  LOGIN: "Masuk",
  LOGIN_FAILED: "Gagal masuk",
  BACKUP: "Membuat cadangan data",
};

const kinds: Record<string, string> = {
  BLOG: "artikel",
  PROJECT: "proyek",
  TECHNOLOGY: "teknologi",
  MESSAGE: "pesan dari",
  ADMIN: "akun",
};

export default function ActivityList() {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<{
    entries: Entry[];
    total: number;
    pages: number;
  }>(`/api/activity?page=${page}`);

  return (
    <>
      <PageHeader
        title="Log Aktivitas"
        description="Siapa mengubah apa, dan kapan. Catatan ini tidak bisa diubah dari panel."
      />

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons rows={8} />
        ) : data.entries.length === 0 ? (
          <Empty icon={History} title="Belum ada aktivitas">
            Login dan perubahan data berikutnya akan tercatat di sini.
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Akun</th>
                <th>Aktivitas</th>
                <th className="max-sm:hidden">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="max-w-40 truncate align-top font-medium">
                    {entry.username}
                  </td>
                  <td
                    className={`w-full break-words ${entry.action === "LOGIN_FAILED" ? "text-bad" : ""}`}
                  >
                    {actions[entry.action] ?? entry.action}{" "}
                    {entry.kind && (kinds[entry.kind] ?? entry.kind)}{" "}
                    {entry.title && (
                      <span className="font-medium">{entry.title}</span>
                    )}
                    <span className="block text-[13px] text-body sm:hidden">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap align-top text-body max-sm:hidden">
                    {formatDateTime(entry.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-body">
          <p role="status">
            Halaman {page} dari {data.pages}, {formatNumber(data.total)} catatan
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="button button-secondary"
            >
              Lebih baru
            </button>
            <button
              type="button"
              disabled={page >= data.pages}
              onClick={() => setPage(page + 1)}
              className="button button-secondary"
            >
              Lebih lama
            </button>
          </div>
        </div>
      )}
    </>
  );
}
