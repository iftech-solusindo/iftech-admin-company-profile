"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { sendJson } from "@/lib/request";
import { validateLogin, type LoginValues } from "@/lib/validation";
import PasswordInput from "./passwordinput";
import { Alert, Field, SubmitButton } from "./ui";
import { useForm } from "./useform";

function Heading({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h1 className="text-lg font-semibold tracking-[-0.015em]">{title}</h1>
      <p className="mt-0.5 text-sm leading-6 text-body">{children}</p>
    </div>
  );
}

function CodeForm({
  account,
  onDone,
  onBack,
}: {
  account: LoginValues;
  onDone: (username: string) => void;
  onBack: () => void;
}) {
  const form = useForm({ code: "" }, ({ code }) =>
    code.trim()
      ? ({} as Record<string, string>)
      : { code: "Kode wajib diisi." },
  );

  return (
    <form
      noValidate
      onSubmit={(event) =>
        form.submit(event, async ({ code }) => {
          await sendJson("/api/auth/login", "POST", { ...account, code });
          onDone(account.username);
        })
      }
      className="space-y-4"
    >
      <Heading title="Verifikasi dua langkah">
        Buka aplikasi authenticator di HP Anda, lalu masukkan kodenya.
      </Heading>
      {form.failure && !form.errors.code && <Alert>{form.failure}</Alert>}
      <Field
        name="code"
        label="Kode 6 angka"
        error={form.errors.code}
        hint="HP tidak ada? Pakai salah satu kode cadangan Anda."
      >
        <input
          {...form.field("code")}
          autoFocus
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={24}
          className="input tabular-nums"
        />
      </Field>
      <SubmitButton
        busy={form.busy}
        busyLabel="Memeriksa kode…"
        className="button button-primary w-full"
      >
        Verifikasi
      </SubmitButton>
      <button
        type="button"
        disabled={form.busy}
        onClick={onBack}
        className="button w-full text-body hover:text-ink"
      >
        Pakai akun lain
      </button>
    </form>
  );
}

export default function LoginForm() {
  const router = useRouter();
  const [account, setAccount] = useState<LoginValues | null>(null);
  const form = useForm({ username: "", password: "" }, validateLogin);

  function finish(username: string) {
    toast.success(`Selamat datang, ${username.trim()}`);
    router.replace("/main");
    router.refresh();
  }

  if (account) {
    return (
      <CodeForm
        account={account}
        onDone={finish}
        onBack={() => setAccount(null)}
      />
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) =>
        form.submit(event, async (values) => {
          const { needsCode } = await sendJson<{ needsCode?: boolean }>(
            "/api/auth/login",
            "POST",
            values,
          );
          if (needsCode) setAccount(values);
          else finish(values.username);
        })
      }
      className="space-y-4"
    >
      <Heading title="Masuk ke panel admin">
        Masukkan username dan password Anda.
      </Heading>
      {form.failure && <Alert>{form.failure}</Alert>}

      <Field name="username" label="Username" error={form.errors.username}>
        <input
          {...form.field("username")}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          className="input"
        />
      </Field>
      <Field name="password" label="Password" error={form.errors.password}>
        <PasswordInput
          {...form.field("password")}
          autoComplete="current-password"
        />
      </Field>

      <SubmitButton
        busy={form.busy}
        busyLabel="Memeriksa akun…"
        className="button button-primary w-full"
      >
        Masuk
      </SubmitButton>
    </form>
  );
}
