"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { api } from "@/lib/request";
import { blogStatus } from "@/lib/validation";
import { useConfirmDelete } from "./dialog";
import {
  Badge,
  Empty,
  Filters,
  LoadError,
  PageHeader,
  RowSkeletons,
  SearchInput,
  Thumbnail,
} from "./ui";
import { useApi } from "./useapi";

interface Blog {
  id: number;
  title: string;
  slug: string;
  imageUrl: string | null;
  published: boolean;
  publishAt: string | null;
  updatedAt: string;
}

type Filter = "all" | "published" | "scheduled" | "draft";

const badges = {
  published: { tone: "good", label: "Terbit" },
  scheduled: { tone: "warn", label: "Terjadwal" },
  draft: { tone: "neutral", label: "Draf" },
} as const;

export default function BlogList() {
  const { data, setData, error, reload } = useApi<{ blogs: Blog[] }>(
    "/api/blogs",
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const { ask, dialog } = useConfirmDelete();

  const blogs = data?.blogs ?? [];
  const count = (status: Filter) =>
    blogs.filter((blog) => blogStatus(blog) === status).length;
  const query = search.trim().toLowerCase();
  const shown = blogs.filter(
    (blog) =>
      (filter === "all" || blogStatus(blog) === filter) &&
      (blog.title.toLowerCase().includes(query) || blog.slug.includes(query)),
  );

  const create = (
    <Link href="/main/blog/create" className="button button-primary">
      <Plus aria-hidden="true" size={17} />
      Tulis artikel
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Blog"
        description="Artikel terbit langsung tampil di website. Draf hanya terlihat di sini."
      >
        {create}
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Filters
          label="Saring status artikel"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Semua", count: blogs.length },
            { value: "published", label: "Terbit", count: count("published") },
            {
              value: "scheduled",
              label: "Terjadwal",
              count: count("scheduled"),
            },
            { value: "draft", label: "Draf", count: count("draft") },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Cari judul atau slug"
        />
      </div>

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons />
        ) : blogs.length === 0 ? (
          <Empty icon={FileText} title="Belum ada artikel" action={create}>
            Tulis artikel pertama. Anda bisa menyimpannya sebagai draf dulu.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty icon={FileText} title="Tidak ada yang cocok">
            Ubah kata pencarian atau pilih saringan Semua.
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Artikel</th>
                <th>Status</th>
                <th className="max-md:hidden">Diperbarui</th>
                <th>
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((blog) => (
                <tr key={blog.id}>
                  <td className="w-full max-w-0">
                    <Link
                      href={`/main/blog/${blog.id}/edit`}
                      className="flex items-center gap-3 hover:text-accent"
                    >
                      <span className="max-sm:hidden">
                        <Thumbnail src={blog.imageUrl} icon={FileText} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {blog.title}
                        </span>
                        <span className="block truncate text-[13px] text-body">
                          /blogs/{blog.slug}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <Badge tone={badges[blogStatus(blog)].tone}>
                      {badges[blogStatus(blog)].label}
                    </Badge>
                    {blogStatus(blog) === "scheduled" && (
                      <span className="mt-1 block whitespace-nowrap text-xs text-body">
                        {formatDateTime(blog.publishAt!)}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-body max-md:hidden">
                    {formatDate(blog.updatedAt)}
                  </td>
                  <td className="whitespace-nowrap py-2! pr-3! text-right">
                    <Link
                      href={`/main/blog/${blog.id}/edit`}
                      aria-label={`Ubah ${blog.title}`}
                      title="Ubah"
                      className="icon-button max-sm:hidden"
                    >
                      <Pencil aria-hidden="true" size={17} />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Hapus ${blog.title}`}
                      title="Hapus"
                      className="icon-button icon-button-danger"
                      onClick={() =>
                        ask({
                          title: "Hapus artikel?",
                          message: `"${blog.title}" akan hilang dari website. Anda bisa memulihkannya dari Tempat Sampah selama 30 hari.`,
                          done: "Artikel dipindahkan ke tempat sampah",
                          confirmLabel: "Pindahkan ke sampah",
                          run: async () => {
                            await api(`/api/blogs/${blog.id}`, {
                              method: "DELETE",
                            });
                            setData(
                              (current) =>
                                current && {
                                  blogs: current.blogs.filter(
                                    (item) => item.id !== blog.id,
                                  ),
                                },
                            );
                          },
                        })
                      }
                    >
                      <Trash2 aria-hidden="true" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && blogs.length > 0 && (
        <p role="status" className="mt-3 text-sm text-body">
          Menampilkan {shown.length} dari {blogs.length} artikel.
        </p>
      )}
      {dialog}
    </>
  );
}
