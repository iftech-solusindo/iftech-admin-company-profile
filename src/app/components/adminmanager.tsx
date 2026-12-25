"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { api, sendJson } from "@/lib/request";
import { ROLES, validateAdmin, type RoleName } from "@/lib/validation";
import { Dialog, useConfirmDelete } from "./dialog";
import NewPasswordFields, { checkRepeat } from "./newpasswordfields";
import {
  Alert,
  Field,
  LoadError,
  PageHeader,
  RowSkeletons,
  SubmitButton,
} from "./ui";
import { useApi } from "./useapi";
import { useForm } from "./useform";

interface Admin {
  id: number;
  username: string;
  role: RoleName;
  twoFactor: boolean;
}

function AdminForm({
  admin,
  onSaved,
}: {
  admin: Admin | null;
  onSaved: () => void;
}) {
  const form = useForm(
    {
      username: admin?.username ?? "",
      password: "",
      repeat: "",
      role: admin?.role ?? "EDITOR",
      resetTwoFactor: false,
    },
    (values) => ({
      ...validateAdmin(values, admin?.username),
      ...checkRepeat(values),
    }),
  );

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) =>
        form.submit(event, async (values) => {
          await sendJson(
            admin ? `/api/admins/${admin.id}` : "/api/admins",
            admin ? "PUT" : "POST",
            {
              username: values.username.trim(),
              password: values.password,
              role: values.role,
              resetTwoFactor: values.resetTwoFactor,
            },
          );
          toast.success(admin ? "Akun diperbarui" : "Akun admin ditambahkan", {
            description:
              admin && values.password
                ? "Perangkat lain yang memakai akun ini harus masuk lagi."
                : values.username.trim(),
          });
          onSaved();
        })
      }
    >
      {form.failure && <Alert>{form.failure}</Alert>}

      <Field
        name="username"
        label="Username"
        required
        error={form.errors.username}
      >
        <input
          {...form.field("username")}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="input"
        />
      </Field>

      <Field
        name="role"
        label="Peran"
        required
        hint={
          form.values.role === "SUPER_ADMIN"
            ? "Akses penuh, termasuk akun, keamanan, log, dan cadangan data."
            : "Mengelola proyek, artikel, teknologi, dan pesan."
        }
      >
        <select {...form.field("role")} className="input">
          {Object.entries(ROLES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>

      <NewPasswordFields
        value={form.values.password}
        field={form.field}
        errors={form.errors}
        optional={Boolean(admin)}
      />

      {admin?.twoFactor && (
        <label className="flex items-start gap-2.5 text-sm leading-6">
          <input
            type="checkbox"
            checked={form.values.resetTwoFactor}
            disabled={form.busy}
            onChange={(event) =>
              form.set({ resetTwoFactor: event.target.checked })
            }
            className="mt-1 h-4 w-4"
          />
          <span>
            Matikan verifikasi dua langkah akun ini. Pakai kalau pemiliknya
            kehilangan HP dan kode cadangan.
          </span>
        </label>
      )}

      <div className="flex justify-end">
        <SubmitButton busy={form.busy} busyLabel="Menyimpan…">
          {admin ? "Simpan perubahan" : "Tambah admin"}
        </SubmitButton>
      </div>
    </form>
  );
}

export default function AdminManager() {
  const router = useRouter();
  const { data, error, reload } = useApi<{
    admins: Admin[];
    currentId: number;
  }>("/api/admins");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Admin | null>(null);
  // A new key gives each opening a fresh form.
  const [formKey, setFormKey] = useState(0);
  const { ask, dialog } = useConfirmDelete();

  function openForm(admin: Admin | null) {
    setEditing(admin);
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Akun Admin"
        description="Super Admin punya akses penuh. Editor hanya mengelola isi website dan pesan."
      >
        <button
          type="button"
          onClick={() => openForm(null)}
          className="button button-primary"
        >
          <UserPlus aria-hidden="true" size={17} />
          Tambah admin
        </button>
      </PageHeader>

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons rows={3} />
        ) : (
          <ul>
            {data.admins.map((admin) => {
              const current = admin.id === data.currentId;
              return (
                <li
                  key={admin.id}
                  className="flex items-center gap-3 border-b border-line py-3 pl-4 pr-3 transition-colors duration-150 last:border-0 hover:bg-(--hover) sm:pl-5"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/15 text-sm font-semibold uppercase text-accent"
                  >
                    {admin.username[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {admin.username}
                    </span>
                    <span className="block text-[13px] text-body">
                      {ROLES[admin.role]}
                      {admin.twoFactor && ", verifikasi dua langkah aktif"}
                      {current && ", akun yang sedang Anda pakai"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      current ? router.push("/main/account") : openForm(admin)
                    }
                    aria-label={`Ubah akun ${admin.username}`}
                    title="Ubah"
                    className="icon-button"
                  >
                    <Pencil aria-hidden="true" size={17} />
                  </button>
                  <button
                    type="button"
                    disabled={current}
                    aria-label={`Hapus akun ${admin.username}`}
                    title={
                      current
                        ? "Akun yang sedang dipakai tidak bisa dihapus"
                        : "Hapus"
                    }
                    className="icon-button icon-button-danger"
                    onClick={() =>
                      ask({
                        title: "Hapus akun admin?",
                        message: `${admin.username} langsung keluar dari panel dan tidak bisa masuk lagi. Konten yang pernah dibuat tetap ada.`,
                        done: "Akun admin dihapus",
                        run: async () => {
                          await api(`/api/admins/${admin.id}`, {
                            method: "DELETE",
                          });
                          await reload();
                        },
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" size={17} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? `Ubah akun ${editing.username}` : "Tambah admin"}
      >
        <AdminForm
          key={formKey}
          admin={editing}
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
