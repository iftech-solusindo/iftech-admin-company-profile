"use client";

import Link from "next/link";
import {
  Boxes,
  FileText,
  FolderKanban,
  Mail,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { formatNumber, formatRelative } from "@/lib/format";
import BarChart from "./barchart";
import {
  Empty,
  LoadError,
  PageHeader,
  Panel,
  RowSkeletons,
  Thumbnail,
} from "./ui";
import { useApi } from "./useapi";

interface DashboardData {
  blogs: { published: number; drafts: number; scheduled: number };
  projects: {
    total: number;
    drafts: number;
    software: number;
    government: number;
  };
  technologies: number;
  messages: {
    total: number;
    unread: number;
    perDay: { date: string; count: number }[];
    recent: {
      id: number;
      name: string;
      subject: string | null;
      message: string;
      createdAt: string;
    }[];
  };
  activities: {
    id: number;
    title: string;
    kind: "blog" | "project";
    isNew: boolean;
    date: string;
  }[];
}

function Stat({
  href,
  icon: Icon,
  label,
  value,
  detail,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value?: number;
  detail?: string;
}) {
  return (
    <Link
      href={href}
      className="bg-surface px-4 py-4 transition-colors duration-150 hover:bg-(--hover) sm:px-5"
    >
      <span className="flex items-center justify-between gap-2 text-sm text-body">
        {label}
        <Icon aria-hidden="true" size={16} strokeWidth={1.8} />
      </span>
      {value === undefined ? (
        <span className="skeleton mt-2 block h-12 w-24" />
      ) : (
        <>
          <span className="mt-1 block text-2xl font-semibold tracking-tight">
            {formatNumber(value)}
          </span>
          <span className="block text-[13px] leading-5 text-body">
            {detail}
          </span>
        </>
      )}
    </Link>
  );
}

export default function Dashboard() {
  const { data, error, reload } = useApi<DashboardData>("/api/dashboard");

  return (
    <>
      <PageHeader
        title="Dasbor"
        description="Ringkasan isi website dan pesan dari pengunjung."
      >
        <Link href="/main/blog/create" className="button button-secondary">
          <FileText aria-hidden="true" size={16} />
          Tulis artikel
        </Link>
        <Link href="/main/projects/create" className="button button-primary">
          <Plus aria-hidden="true" size={16} />
          Tambah proyek
        </Link>
      </PageHeader>

      {error ? (
        <div className="panel">
          <LoadError message={error} onRetry={reload} />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="panel grid grid-cols-2 gap-px overflow-hidden bg-line! lg:grid-cols-4">
            <Stat
              href="/main/projects"
              icon={FolderKanban}
              label="Proyek"
              value={data?.projects.total}
              detail={
                data?.projects.drafts
                  ? `${data.projects.drafts} masih draf`
                  : `${data?.projects.software} software, ${data?.projects.government} pemerintahan`
              }
            />
            <Stat
              href="/main/blog"
              icon={FileText}
              label="Artikel terbit"
              value={data?.blogs.published}
              detail={`${data?.blogs.scheduled} terjadwal, ${data?.blogs.drafts} draf`}
            />
            <Stat
              href="/main/icons"
              icon={Boxes}
              label="Teknologi"
              value={data?.technologies}
              detail="Nama dan ikon"
            />
            <Stat
              href="/main/contact"
              icon={Mail}
              label="Pesan masuk"
              value={data?.messages.total}
              detail={
                data?.messages.unread
                  ? `${data.messages.unread} belum dibaca`
                  : "Semua sudah dibaca"
              }
            />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
            <Panel
              title="Pesan dari pengunjung"
              description="Jumlah pesan formulir kontak per hari, 30 hari terakhir."
              aside={
                <Link
                  href="/main/contact"
                  className="shrink-0 text-sm font-medium text-accent hover:underline"
                >
                  Lihat semua
                </Link>
              }
            >
              {!data ? (
                <RowSkeletons rows={4} />
              ) : data.messages.total === 0 ? (
                <Empty icon={Mail} title="Belum ada pesan">
                  Pesan dari formulir kontak website akan muncul di sini.
                </Empty>
              ) : (
                <>
                  <BarChart
                    days={data.messages.perDay}
                    unit="pesan"
                    empty="Tidak ada pesan baru dalam 30 hari terakhir."
                  />
                  <ul className="border-t border-line">
                    {data.messages.recent.map((message) => (
                      <li
                        key={message.id}
                        className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-3 last:border-0 sm:px-5"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {message.name}
                          </span>
                          <span className="block truncate text-[13px] text-body">
                            {message.subject || message.message}
                          </span>
                        </span>
                        <time
                          dateTime={message.createdAt}
                          className="shrink-0 text-[13px] text-body"
                        >
                          {formatRelative(message.createdAt)}
                        </time>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>

            <Panel
              title="Perubahan terakhir"
              description="Proyek dan artikel yang baru disimpan."
            >
              {!data ? (
                <RowSkeletons rows={6} />
              ) : data.activities.length === 0 ? (
                <Empty icon={FolderKanban} title="Belum ada konten">
                  Tambahkan proyek atau tulis artikel pertama Anda.
                </Empty>
              ) : (
                <ul className="border-t border-line">
                  {data.activities.map((item) => {
                    const blog = item.kind === "blog";
                    return (
                      <li
                        key={`${item.kind}-${item.id}`}
                        className="border-b border-line last:border-0"
                      >
                        <Link
                          href={`/main/${blog ? "blog" : "projects"}/${item.id}/edit`}
                          className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-(--hover) sm:px-5"
                        >
                          <Thumbnail
                            src={null}
                            icon={blog ? FileText : FolderKanban}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {item.title}
                            </span>
                            <span className="block text-[13px] text-body">
                              {blog ? "Artikel" : "Proyek"}{" "}
                              {item.isNew ? "dibuat" : "diperbarui"}{" "}
                              {formatRelative(item.date)}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
