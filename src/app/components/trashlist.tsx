"use client";

import {
  Boxes,
  FileText,
  FolderKanban,
  Mail,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatRelative } from "@/lib/format";
import { api, toastError } from "@/lib/request";
import { useSession } from "./adminlayout";
import { useConfirmDelete } from "./dialog";
import { Empty, LoadError, PageHeader, RowSkeletons, Thumbnail } from "./ui";
import { useApi } from "./useapi";

const kinds = {
  BLOG: { label: "Artikel", icon: FileText },
  PROJECT: { label: "Proyek", icon: FolderKanban },
  TECHNOLOGY: { label: "Teknologi", icon: Boxes },
  MESSAGE: { label: "Pesan", icon: Mail },
};

interface TrashItem {
  id: number;
  kind: keyof typeof kinds;
  title: string;
  deletedBy: string;
  deletedAt: string;
  expiresAt: string;
}

export default function TrashList() {
  const { data, setData, error, reload } = useApi<{
    items: TrashItem[];
    canDelete: boolean;
  }>("/api/trash");
  const { status } = useSession();
  const [restoring, setRestoring] = useState<number | null>(null);
  const { ask, dialog } = useConfirmDelete();

  function removeRow(id: number) {
    setData(
      (current) =>
        current && {
          ...current,
          items: current.items.filter((item) => item.id !== id),
        },
    );
  }

  async function restore(item: TrashItem) {
    setRestoring(item.id);
    try {
      await api(`/api/trash/${item.id}`, { method: "POST" });
      removeRow(item.id);
      toast.success(`${kinds[item.kind].label} dipulihkan`, {
        description: item.title,
      });
      if (item.kind === "MESSAGE") status.reload();
    } catch (problem) {
      toastError("Gagal memulihkan", problem);
    } finally {
      setRestoring(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Tempat Sampah"
        description="Data yang dihapus bisa dipulihkan selama 30 hari. Setelah itu hilang permanen beserta gambarnya."
      />

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons />
        ) : data.items.length === 0 ? (
          <Empty icon={Trash2} title="Tempat sampah kosong">
            Proyek, artikel, teknologi, dan pesan yang Anda hapus akan muncul di
            sini.
          </Empty>
        ) : (
          <ul>
            {data.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 last:border-0 sm:px-5"
              >
                <Thumbnail src={null} icon={kinds[item.kind].icon} />
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block truncate text-sm font-medium">
                    {item.title}
                  </span>
                  <span className="block text-[13px] text-body">
                    {kinds[item.kind].label}, dihapus {item.deletedBy}{" "}
                    {formatRelative(item.deletedAt)}. Hilang permanen{" "}
                    {formatRelative(item.expiresAt)}.
                  </span>
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    disabled={restoring !== null}
                    onClick={() => restore(item)}
                    className="button button-secondary"
                  >
                    <RotateCcw
                      aria-hidden="true"
                      size={15}
                      className={restoring === item.id ? "animate-spin" : ""}
                    />
                    Pulihkan
                  </button>
                  {data.canDelete && (
                    <button
                      type="button"
                      aria-label={`Hapus permanen ${item.title}`}
                      title="Hapus permanen"
                      className="icon-button icon-button-danger"
                      onClick={() =>
                        ask({
                          title: "Hapus permanen?",
                          message: `"${item.title}" beserta gambarnya tidak akan bisa dipulihkan lagi.`,
                          done: "Dihapus permanen",
                          run: async () => {
                            await api(`/api/trash/${item.id}`, {
                              method: "DELETE",
                            });
                            removeRow(item.id);
                          },
                        })
                      }
                    >
                      <Trash2 aria-hidden="true" size={17} />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {dialog}
    </>
  );
}
