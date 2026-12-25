"use client";

import { useState, type MouseEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  FolderKanban,
  Save,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { sendJson, toastError } from "@/lib/request";
import type { Project } from "./projectlist";
import { Badge, PageHeader, SubmitButton, Thumbnail } from "./ui";
import { useUnsavedWarning } from "./useform";

/** Sorts the projects on any screen size, and saves the result once. */
export default function ProjectOrder({
  projects,
  onSaved,
  onCancel,
}: {
  projects: Project[];
  onSaved: (projects: Project[]) => void;
  onCancel: () => void;
}) {
  const [items, setItems] = useState(projects);
  const [moved, setMoved] = useState("");
  const [saving, setSaving] = useState(false);
  useUnsavedWarning(moved !== "");

  // Featured projects always come first, so a move stays within its group.
  const firstNormal = items.filter((project) => project.featured).length;

  function move(
    event: MouseEvent<HTMLButtonElement>,
    from: number,
    to: number,
  ) {
    const next = [...items];
    const [project] = next.splice(from, 1);
    next.splice(to, 0, project);
    setItems(next);
    setMoved(`${project.title} sekarang di urutan ${to + 1}.`);

    // The row moves in the page, and some browsers drop the focus then.
    const button = event.currentTarget;
    setTimeout(() => button.focus());
  }

  async function save() {
    setSaving(true);
    try {
      await sendJson("/api/projects/order", "PUT", {
        ids: items.map((project) => project.id),
      });
      toast.success("Urutan proyek disimpan");
      onSaved(items);
    } catch (error) {
      toastError("Urutan gagal disimpan", error);
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Atur urutan proyek"
        description="Urutan ini dipakai di website. Proyek unggulan selalu berada di atas yang lain."
      />

      <ol className="panel overflow-hidden">
        {items.map((project, index) => {
          const start = project.featured ? 0 : firstNormal;
          const end = project.featured ? firstNormal - 1 : items.length - 1;
          return (
            <li
              key={project.id}
              className="flex items-center gap-3 border-b border-line py-2 pl-4 pr-2 last:border-0 sm:pl-5"
            >
              <span className="w-6 shrink-0 text-sm tabular-nums text-body">
                {index + 1}
              </span>
              <span className="max-sm:hidden">
                <Thumbnail src={project.imageUrl} icon={FolderKanban} />
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {project.featured && (
                  <Star
                    aria-label="Unggulan"
                    size={15}
                    fill="currentColor"
                    className="shrink-0 text-accent"
                  />
                )}
                <span className="line-clamp-2 text-sm font-medium">
                  {project.title}
                </span>
                {!project.published && <Badge tone="neutral">Draf</Badge>}
              </span>
              <span className="flex shrink-0">
                <button
                  type="button"
                  disabled={saving || index === start}
                  onClick={(event) => move(event, index, start)}
                  aria-label={`Pindahkan ${project.title} ke paling atas`}
                  title="Ke paling atas"
                  className="icon-button"
                >
                  <ChevronsUp aria-hidden="true" size={18} />
                </button>
                <button
                  type="button"
                  disabled={saving || index === start}
                  onClick={(event) => move(event, index, index - 1)}
                  aria-label={`Naikkan ${project.title}`}
                  title="Naikkan"
                  className="icon-button"
                >
                  <ArrowUp aria-hidden="true" size={18} />
                </button>
                <button
                  type="button"
                  disabled={saving || index === end}
                  onClick={(event) => move(event, index, index + 1)}
                  aria-label={`Turunkan ${project.title}`}
                  title="Turunkan"
                  className="icon-button"
                >
                  <ArrowDown aria-hidden="true" size={18} />
                </button>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-7 mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-4 py-3 sm:-mx-6 sm:-mb-8 sm:px-6 lg:-mx-8 lg:px-8">
        <p role="status" className="mr-auto line-clamp-1 text-sm text-body">
          {moved}
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="button button-secondary"
        >
          Batal
        </button>
        <SubmitButton
          type="button"
          onClick={save}
          busy={saving}
          busyLabel="Menyimpan…"
          disabled={moved === ""}
        >
          <Save aria-hidden="true" size={16} />
          Simpan urutan
        </SubmitButton>
      </div>
    </>
  );
}
