import type { ReactNode } from "react";
import { Save, Send } from "lucide-react";
import { Alert, SubmitButton } from "./ui";

/** Page frame for the long forms, with the actions fixed to the bottom. */
export function FormPage({
  title,
  dirty,
  failure,
  actions,
  children,
}: {
  title: string;
  dirty: boolean;
  failure: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <h1 className="type-h1 mb-6">{title}</h1>

      {children}

      <div className="sticky bottom-0 z-10 -mx-4 -mb-7 mt-6 border-t border-line bg-surface px-4 py-3 sm:-mx-6 sm:-mb-8 sm:px-6 lg:-mx-8 lg:px-8">
        {failure && (
          <div className="mb-3">
            <Alert>{failure}</Alert>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p role="status" className="mr-auto text-sm text-body">
            {dirty ? "Ada perubahan yang belum disimpan" : ""}
          </p>
          {actions}
        </div>
      </div>
    </>
  );
}

/** The two ways to save a page. The form reads the value of the button. */
export function SaveButtons({
  live,
  busy,
  publishing,
  progress,
  publishLabel = "Terbitkan",
}: {
  live: boolean;
  busy: boolean;
  publishing: boolean;
  progress: string;
  publishLabel?: string;
}) {
  return (
    <>
      <SubmitButton
        value="draft"
        busy={busy && !publishing}
        busyLabel={progress || "Menyimpan…"}
        disabled={busy}
        className="button button-secondary"
      >
        <Save aria-hidden="true" size={16} />
        {live ? "Tarik jadi draf" : "Simpan draf"}
      </SubmitButton>
      <SubmitButton
        value="published"
        busy={busy && publishing}
        busyLabel={progress || (live ? "Menyimpan…" : "Menerbitkan…")}
        disabled={busy}
      >
        <Send aria-hidden="true" size={16} />
        {live ? "Simpan perubahan" : publishLabel}
      </SubmitButton>
    </>
  );
}

export function FormSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Memuat formulir…</span>
      <div className="skeleton h-8 w-56" />
      {[0, 1].map((key) => (
        <div key={key} className="panel space-y-5 p-6">
          <div className="skeleton h-5 w-40" />
          <div className="skeleton h-11" />
          <div className="skeleton h-11" />
          <div className="skeleton h-28" />
        </div>
      ))}
    </div>
  );
}

/** One group of fields: the explanation on the left, the fields on the right. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-b border-line p-4 last:border-0 sm:p-6 lg:grid-cols-[15rem_1fr]">
      <div>
        <h2 className="type-h2">{title}</h2>
        <p className="mt-1 text-pretty text-sm leading-6 text-body">
          {description}
        </p>
      </div>
      <div className="grid min-w-0 gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}
