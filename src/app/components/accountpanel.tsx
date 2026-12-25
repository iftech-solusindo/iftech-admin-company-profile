"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Copy, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { api, sendJson, toastError } from "@/lib/request";
import { ROLES, validateAdmin, type RoleName } from "@/lib/validation";
import { Dialog } from "./dialog";
import { FormSection } from "./formpage";
import NewPasswordFields, { checkRepeat } from "./newpasswordfields";
import PasswordInput from "./passwordinput";
import {
  Alert,
  Badge,
  Field,
  LoadError,
  PageHeader,
  RowSkeletons,
  SubmitButton,
} from "./ui";
import { useApi } from "./useapi";
import { useForm } from "./useform";

interface Account {
  username: string;
  role: RoleName;
  twoFactor: boolean;
  recoveryCodesLeft: number;
}

const requireCurrent = ({ currentPassword }: { currentPassword: string }) =>
  currentPassword
    ? ({} as Record<string, string>)
    : { currentPassword: "Isi password Anda saat ini." };

function ProfileForm({
  account,
  onSaved,
}: {
  account: Account;
  onSaved: () => void;
}) {
  const form = useForm(
    {
      username: account.username,
      password: "",
      repeat: "",
      currentPassword: "",
    },
    (values) => ({
      ...validateAdmin(values, account.username),
      ...checkRepeat(values),
      ...requireCurrent(values),
    }),
    "Akun gagal disimpan",
  );

  return (
    <form
      noValidate
      className="contents"
      onSubmit={(event) =>
        form.submit(event, async (values) => {
          await sendJson("/api/account", "PUT", {
            username: values.username.trim(),
            password: values.password,
            currentPassword: values.currentPassword,
          });
          toast.success("Akun diperbarui", {
            description: values.password
              ? "Perangkat lain yang memakai akun ini harus masuk lagi."
              : undefined,
          });
          onSaved();
        })
      }
    >
      <Field name="username" label="Username" error={form.errors.username}>
        <input
          {...form.field("username")}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          className="input"
        />
      </Field>
      <div className="max-sm:hidden" />
      <NewPasswordFields
        value={form.values.password}
        field={form.field}
        errors={form.errors}
        optional
      />
      <Field
        name="currentPassword"
        label="Password saat ini"
        required
        error={form.errors.currentPassword}
        hint="Untuk memastikan perubahan ini dari Anda."
      >
        <PasswordInput
          {...form.field("currentPassword")}
          autoComplete="current-password"
        />
      </Field>
      <div className="flex items-end justify-end sm:col-span-2">
        <SubmitButton busy={form.busy} busyLabel="Menyimpan…">
          Simpan perubahan
        </SubmitButton>
      </div>
    </form>
  );
}

function EnableForm({
  setup,
  onEnabled,
}: {
  setup: { secret: string; qr: string };
  onEnabled: (codes: string[]) => void;
}) {
  const form = useForm({ code: "", currentPassword: "" }, (values) => ({
    ...(!/^\d{6}$/.test(values.code.trim()) && {
      code: "Isi 6 angka dari aplikasi.",
    }),
    ...requireCurrent(values),
  }));

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) =>
        form.submit(event, async (values) => {
          const { recoveryCodes } = await sendJson<{
            recoveryCodes: string[];
          }>("/api/account/two-factor", "PUT", {
            ...values,
            secret: setup.secret,
          });
          onEnabled(recoveryCodes);
        })
      }
    >
      <p className="text-sm leading-6 text-body">
        Pindai kode ini dengan Google Authenticator, Microsoft Authenticator,
        atau aplikasi sejenis.
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <Image
          src={setup.qr}
          alt="Kode QR untuk aplikasi authenticator"
          width={176}
          height={176}
          unoptimized
          className="rounded-lg border border-line bg-white p-1"
        />
        <div className="min-w-0 flex-1 basis-40 text-sm">
          <p className="text-body">Tidak bisa memindai? Ketik kunci ini:</p>
          <p className="mt-1 break-all font-medium tracking-wide">
            {setup.secret.match(/.{4}/g)?.join(" ")}
          </p>
        </div>
      </div>

      {form.failure && Object.keys(form.errors).length === 0 && (
        <Alert>{form.failure}</Alert>
      )}
      <Field
        name="code"
        label="Kode 6 angka dari aplikasi"
        required
        error={form.errors.code}
      >
        <input
          {...form.field("code")}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="input tabular-nums"
        />
      </Field>
      <Field
        name="two-factor-password"
        label="Password saat ini"
        required
        error={form.errors.currentPassword}
      >
        <PasswordInput
          {...form.field("currentPassword")}
          id="two-factor-password"
          aria-describedby="two-factor-password-note"
          autoComplete="current-password"
        />
      </Field>
      <div className="flex justify-end">
        <SubmitButton busy={form.busy} busyLabel="Memeriksa…">
          Aktifkan
        </SubmitButton>
      </div>
    </form>
  );
}

function RecoveryCodes({
  codes,
  onClose,
}: {
  codes: string[];
  onClose: () => void;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast.success("Kode cadangan disalin");
    } catch {
      toast.error("Gagal menyalin", {
        description: "Tulis atau foto kodenya secara manual.",
      });
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone="warn">
        Simpan kode ini sekarang, karena tidak akan ditampilkan lagi. Tiap kode
        bisa dipakai sekali untuk masuk kalau HP Anda hilang.
      </Alert>
      <ul className="grid gap-x-6 gap-y-2 rounded-lg bg-soft px-4 py-3 font-mono text-sm sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={copy}
          className="button button-secondary"
        >
          <Copy aria-hidden="true" size={16} />
          Salin semua
        </button>
        <button
          type="button"
          onClick={onClose}
          className="button button-primary"
        >
          Sudah saya simpan
        </button>
      </div>
    </div>
  );
}

function DisableForm({ onDisabled }: { onDisabled: () => void }) {
  const form = useForm({ currentPassword: "" }, requireCurrent);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) =>
        form.submit(event, async (values) => {
          await sendJson("/api/account/two-factor", "DELETE", values);
          toast.success("Verifikasi dua langkah dimatikan");
          onDisabled();
        })
      }
    >
      <p className="text-sm leading-6 text-body">
        Setelah dimatikan, akun Anda hanya dilindungi password.
      </p>
      {form.failure && !form.errors.currentPassword && (
        <Alert>{form.failure}</Alert>
      )}
      <Field
        name="two-factor-password"
        label="Password saat ini"
        required
        error={form.errors.currentPassword}
      >
        <PasswordInput
          {...form.field("currentPassword")}
          id="two-factor-password"
          aria-describedby="two-factor-password-note"
          autoComplete="current-password"
        />
      </Field>
      <div className="flex justify-end">
        <SubmitButton
          busy={form.busy}
          busyLabel="Memproses…"
          className="button button-danger"
        >
          Matikan
        </SubmitButton>
      </div>
    </form>
  );
}

type Step =
  | { name: "enable"; setup: { secret: string; qr: string } }
  | { name: "codes"; codes: string[] }
  | { name: "disable" };

export default function AccountPanel() {
  const router = useRouter();
  const { data, error, reload } = useApi<{ account: Account }>("/api/account");
  const [step, setStep] = useState<Step | null>(null);
  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  // A new key empties the password fields after saving.
  const [saves, setSaves] = useState(0);
  const account = data?.account;

  function show(next: Step) {
    setStep(next);
    setOpen(true);
  }

  async function start() {
    setStarting(true);
    try {
      const setup = await api<{ secret: string; qr: string }>(
        "/api/account/two-factor",
        { method: "POST" },
      );
      show({ name: "enable", setup });
    } catch (problem) {
      toastError("Gagal memulai", problem);
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Akun Saya"
        description="Username, password, dan verifikasi dua langkah untuk akun Anda."
      />

      <div className="panel overflow-hidden">
        {error && !account ? (
          <LoadError message={error} onRetry={reload} />
        ) : !account ? (
          <RowSkeletons rows={4} />
        ) : (
          <>
            <FormSection
              title="Data masuk"
              description={`Peran akun Anda: ${ROLES[account.role]}. Peran hanya bisa diubah oleh Super Admin lain.`}
            >
              <ProfileForm
                key={saves}
                account={account}
                onSaved={async () => {
                  await reload();
                  setSaves((count) => count + 1);
                  router.refresh();
                }}
              />
            </FormSection>

            <FormSection
              title="Verifikasi dua langkah"
              description="Saat masuk, Anda juga diminta kode dari HP. Password yang bocor saja jadi tidak cukup."
            >
              <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
                <div className="text-sm">
                  <Badge tone={account.twoFactor ? "good" : "warn"}>
                    {account.twoFactor ? "Aktif" : "Belum aktif"}
                  </Badge>
                  {account.twoFactor && (
                    <p className="mt-2 text-body">
                      Sisa kode cadangan: {account.recoveryCodesLeft} dari 8.
                      {account.recoveryCodesLeft < 3 &&
                        " Matikan lalu aktifkan lagi untuk mendapat kode baru."}
                    </p>
                  )}
                </div>
                {account.twoFactor ? (
                  <button
                    type="button"
                    onClick={() => show({ name: "disable" })}
                    className="button button-secondary"
                  >
                    <ShieldOff aria-hidden="true" size={16} />
                    Matikan
                  </button>
                ) : (
                  <SubmitButton
                    type="button"
                    onClick={start}
                    busy={starting}
                    busyLabel="Menyiapkan…"
                  >
                    <ShieldCheck aria-hidden="true" size={16} />
                    Aktifkan
                  </SubmitButton>
                )}
              </div>
            </FormSection>
          </>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={
          step?.name === "codes"
            ? "Kode cadangan"
            : step?.name === "disable"
              ? "Matikan verifikasi dua langkah?"
              : "Aktifkan verifikasi dua langkah"
        }
      >
        {step?.name === "enable" && (
          <EnableForm
            key={step.setup.secret}
            setup={step.setup}
            onEnabled={(codes) => {
              setStep({ name: "codes", codes });
              reload();
            }}
          />
        )}
        {step?.name === "codes" && (
          <RecoveryCodes codes={step.codes} onClose={() => setOpen(false)} />
        )}
        {step?.name === "disable" && (
          <DisableForm
            onDisabled={() => {
              setOpen(false);
              setStep(null);
              reload();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
