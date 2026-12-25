"use client";

import { useState } from "react";
import { Boxes, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, sendJson } from "@/lib/request";
import { uploadImages, type PickedImage } from "@/lib/upload";
import { LIMITS, validateTechnology } from "@/lib/validation";
import { Dialog, useConfirmDelete } from "./dialog";
import ImageField from "./imagefield";
import {
  Alert,
  Empty,
  Field,
  LoadError,
  PageHeader,
  RowSkeletons,
  SearchInput,
  SubmitButton,
  Thumbnail,
} from "./ui";
import { useApi } from "./useapi";
import { useForm } from "./useform";

interface Technology {
  id: number;
  name: string;
  iconUrl: string | null;
}

interface Values {
  name: string;
  icon: PickedImage;
}

function TechnologyForm({
  technology,
  onSaved,
}: {
  technology: Technology | null;
  onSaved: () => void;
}) {
  const form = useForm<Values>(
    {
      name: technology?.name ?? "",
      icon: { file: null, url: technology?.iconUrl ?? null },
    },
    (values) => ({
      ...validateTechnology(values),
      ...(!values.icon.file &&
        !values.icon.url && { icon: "Ikon wajib dipilih." }),
    }),
  );

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) =>
        form.submit(event, async ({ name, icon }) => {
          const [iconUrl] = await uploadImages("technologies", [icon]);
          await sendJson(
            technology ? `/api/icons/${technology.id}` : "/api/icons",
            technology ? "PUT" : "POST",
            { name: name.trim(), iconUrl },
          );
          toast.success(
            technology ? "Teknologi diperbarui" : "Teknologi ditambahkan",
            { description: name.trim() },
          );
          onSaved();
        })
      }
    >
      {form.failure && <Alert>{form.failure}</Alert>}

      <Field
        name="name"
        label="Nama teknologi"
        required
        error={form.errors.name}
        count={[form.values.name.length, LIMITS.technology]}
      >
        <input
          {...form.field("name")}
          placeholder="Contoh: Laravel"
          className="input"
        />
      </Field>

      <ImageField
        name="icon"
        label="Ikon"
        svg
        required
        value={form.values.icon}
        onChange={(icon) => form.set({ icon })}
        error={form.errors.icon}
        disabled={form.busy}
      />

      <div className="flex justify-end">
        <SubmitButton busy={form.busy} busyLabel="Menyimpan…">
          {technology ? "Simpan perubahan" : "Tambah teknologi"}
        </SubmitButton>
      </div>
    </form>
  );
}

export default function TechnologyManager() {
  const { data, setData, error, reload } = useApi<{
    technologies: Technology[];
  }>("/api/icons");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Technology | null>(null);
  // A new key gives each opening a fresh form.
  const [formKey, setFormKey] = useState(0);
  const { ask, dialog } = useConfirmDelete();

  const technologies = data?.technologies ?? [];
  const query = search.trim().toLowerCase();
  const shown = technologies.filter((technology) =>
    technology.name.toLowerCase().includes(query),
  );

  function openForm(technology: Technology | null) {
    setEditing(technology);
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  const create = (
    <button
      type="button"
      onClick={() => openForm(null)}
      className="button button-primary"
    >
      <Plus aria-hidden="true" size={17} />
      Tambah teknologi
    </button>
  );

  return (
    <>
      <PageHeader
        title="Teknologi"
        description="Nama di sini muncul sebagai saran saat Anda mengisi teknologi proyek."
      >
        {create}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Cari teknologi"
        />
        {data && (
          <p role="status" className="text-sm text-body">
            {shown.length} dari {technologies.length} teknologi
          </p>
        )}
      </div>

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons />
        ) : technologies.length === 0 ? (
          <Empty icon={Boxes} title="Belum ada teknologi" action={create}>
            Tambahkan teknologi yang biasa dipakai tim, misalnya Laravel atau
            Flutter.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty icon={Boxes} title="Tidak ada yang cocok">
            Coba kata pencarian lain.
          </Empty>
        ) : (
          <ul className="-mb-px -mr-px grid sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((technology) => (
              <li
                key={technology.id}
                className="flex items-center gap-3 border-b border-r border-line py-2.5 pl-4 pr-2 transition-colors duration-150 hover:bg-(--hover)"
              >
                <Thumbnail
                  src={technology.iconUrl}
                  icon={Boxes}
                  fit="contain"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {technology.name}
                </span>
                <span className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => openForm(technology)}
                    aria-label={`Ubah ${technology.name}`}
                    title="Ubah"
                    className="icon-button"
                  >
                    <Pencil aria-hidden="true" size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${technology.name}`}
                    title="Hapus"
                    className="icon-button icon-button-danger"
                    onClick={() =>
                      ask({
                        title: "Hapus teknologi?",
                        message: `Proyek yang sudah mencantumkan "${technology.name}" tidak berubah. Anda bisa memulihkannya dari Tempat Sampah selama 30 hari.`,
                        done: "Teknologi dipindahkan ke tempat sampah",
                        confirmLabel: "Pindahkan ke sampah",
                        run: async () => {
                          await api(`/api/icons/${technology.id}`, {
                            method: "DELETE",
                          });
                          setData(
                            (current) =>
                              current && {
                                technologies: current.technologies.filter(
                                  (item) => item.id !== technology.id,
                                ),
                              },
                          );
                        },
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" size={17} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Ubah ${editing.name}` : "Tambah teknologi"}
      >
        <TechnologyForm
          key={formKey}
          technology={editing}
          onSaved={() => {
            setOpen(false);
            reload();
          }}
        />
      </Dialog>
      {dialog}
    </>
  );
}
