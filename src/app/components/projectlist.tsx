"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  FolderKanban,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";
import { api, sendJson, toastError } from "@/lib/request";
import { PROJECT_TYPES } from "@/lib/validation";
import { useConfirmDelete } from "./dialog";
import ProjectOrder from "./projectorder";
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

export interface Project {
  id: number;
  title: string;
  slug: string;
  client: string | null;
  year: number | null;
  type: string | null;
  category: string | null;
  imageUrl: string | null;
  published: boolean;
  featured: boolean;
  updatedAt: string;
}

type Filter = "ALL" | "DRAFT" | keyof typeof PROJECT_TYPES;

export default function ProjectList() {
  const { data, setData, error, reload } = useApi<{ projects: Project[] }>(
    "/api/projects",
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [ordering, setOrdering] = useState(false);
  const { ask, dialog } = useConfirmDelete();

  const projects = data?.projects ?? [];
  const query = search.trim().toLowerCase();
  const shown = projects.filter(
    (project) =>
      (filter === "ALL" ||
        (filter === "DRAFT" ? !project.published : project.type === filter)) &&
      [project.title, project.client, project.category].some((text) =>
        text?.toLowerCase().includes(query),
      ),
  );
  const count = (type: string) =>
    projects.filter((project) => project.type === type).length;

  async function toggleFeatured(project: Project) {
    try {
      await sendJson(`/api/projects/${project.id}`, "PATCH", {
        featured: !project.featured,
      });
      await reload();
      toast.success(
        project.featured
          ? "Tidak lagi jadi unggulan"
          : "Jadi proyek unggulan, tampil paling atas",
        { description: project.title },
      );
    } catch (problem) {
      toastError("Gagal mengubah proyek unggulan", problem);
    }
  }

  const create = (
    <Link href="/main/projects/create" className="button button-primary">
      <Plus aria-hidden="true" size={17} />
      Tambah proyek
    </Link>
  );

  if (ordering) {
    return (
      <ProjectOrder
        projects={projects}
        onSaved={(sorted) => {
          setData({ projects: sorted });
          setOrdering(false);
        }}
        onCancel={() => setOrdering(false)}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Proyek"
        description="Urutan di sini sama dengan urutan di website. Proyek berbintang tampil paling atas."
      >
        {projects.length > 1 && (
          <button
            type="button"
            onClick={() => setOrdering(true)}
            className="button button-secondary"
          >
            <ArrowDownUp aria-hidden="true" size={16} />
            Atur urutan
          </button>
        )}
        {create}
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Filters
          label="Saring jenis proyek"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "ALL", label: "Semua", count: projects.length },
            {
              value: "SOFTWARE",
              label: PROJECT_TYPES.SOFTWARE,
              count: count("SOFTWARE"),
            },
            {
              value: "GOVERNMENT",
              label: PROJECT_TYPES.GOVERNMENT,
              count: count("GOVERNMENT"),
            },
            {
              value: "DRAFT",
              label: "Draf",
              count: projects.filter((project) => !project.published).length,
            },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Cari nama, klien, kategori"
        />
      </div>

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons />
        ) : projects.length === 0 ? (
          <Empty icon={FolderKanban} title="Belum ada proyek" action={create}>
            Tambahkan proyek pertama supaya halaman portofolio terisi.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty icon={FolderKanban} title="Tidak ada yang cocok">
            Ubah kata pencarian atau pilih saringan Semua.
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Proyek</th>
                <th className="max-md:hidden">Klien</th>
                <th className="max-lg:hidden">Tahun</th>
                <th className="max-sm:hidden">Jenis</th>
                <th className="max-lg:hidden">Diperbarui</th>
                <th>
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((project) => (
                <tr key={project.id}>
                  <td className="w-full max-w-0">
                    <Link
                      href={`/main/projects/${project.id}/edit`}
                      className="flex items-center gap-3 hover:text-accent"
                    >
                      <Thumbnail src={project.imageUrl} icon={FolderKanban} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">
                            {project.title}
                          </span>
                          {!project.published && (
                            <Badge tone="neutral">Draf</Badge>
                          )}
                        </span>
                        <span className="block truncate text-[13px] text-body">
                          {project.category || `/projects/${project.slug}`}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="max-w-52 truncate max-md:hidden">
                    {project.client || "Belum diisi"}
                  </td>
                  <td className="whitespace-nowrap tabular-nums max-lg:hidden">
                    {project.year ?? "Belum diisi"}
                  </td>
                  <td className="whitespace-nowrap max-sm:hidden">
                    {PROJECT_TYPES[
                      project.type as keyof typeof PROJECT_TYPES
                    ] ?? "Belum diisi"}
                  </td>
                  <td className="whitespace-nowrap text-body max-lg:hidden">
                    {formatDate(project.updatedAt)}
                  </td>
                  <td className="whitespace-nowrap py-2! pr-3! text-right">
                    <button
                      type="button"
                      aria-pressed={project.featured}
                      onClick={() => toggleFeatured(project)}
                      aria-label={`Unggulan: ${project.title}`}
                      title={
                        project.featured
                          ? "Lepas dari unggulan"
                          : "Jadikan unggulan"
                      }
                      className="icon-button aria-pressed:text-accent"
                    >
                      <Star
                        aria-hidden="true"
                        size={17}
                        fill={project.featured ? "currentColor" : "none"}
                      />
                    </button>
                    <Link
                      href={`/main/projects/${project.id}/edit`}
                      aria-label={`Ubah ${project.title}`}
                      title="Ubah"
                      className="icon-button max-sm:hidden"
                    >
                      <Pencil aria-hidden="true" size={17} />
                    </Link>
                    <button
                      type="button"
                      aria-label={`Hapus ${project.title}`}
                      title="Hapus"
                      className="icon-button icon-button-danger"
                      onClick={() =>
                        ask({
                          title: "Hapus proyek?",
                          message: `"${project.title}" akan hilang dari website. Anda bisa memulihkannya dari Tempat Sampah selama 30 hari.`,
                          done: "Proyek dipindahkan ke tempat sampah",
                          confirmLabel: "Pindahkan ke sampah",
                          run: async () => {
                            await api(`/api/projects/${project.id}`, {
                              method: "DELETE",
                            });
                            setData(
                              (current) =>
                                current && {
                                  projects: current.projects.filter(
                                    (item) => item.id !== project.id,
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

      {data && projects.length > 0 && (
        <p role="status" className="mt-3 text-sm text-body">
          Menampilkan {shown.length} dari {projects.length} proyek.
        </p>
      )}
      {dialog}
    </>
  );
}
