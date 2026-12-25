"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { errorMessage, RequestError, toastError } from "@/lib/request";
import type { Errors } from "@/lib/validation";

type Change = { target: { value: string } };

/**
 * Form state with live validation. An error shows once its field was left or
 * the form was submitted. `failureTitle` also reports a failed save as a toast.
 */
export function useForm<T extends object>(
  initial: T,
  validate: (values: T) => Errors,
  failureTitle?: string,
) {
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [rejected, setRejected] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const problems = validate(values);
  const errors: Errors = { ...rejected };
  for (const [name, message] of Object.entries(problems)) {
    if (submitted || touched.includes(name)) errors[name] = message;
  }

  function set(patch: Partial<T>) {
    setValues((current) => ({ ...current, ...patch }));
    setFailure("");
    setRejected((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([name]) => !(name in patch)),
      ),
    );
  }

  function field<K extends keyof T & string>(name: K) {
    return {
      id: name,
      name,
      value: values[name] as string,
      disabled: busy,
      onChange: (event: Change) =>
        set({ [name]: event.target.value } as Partial<T>),
      onBlur: () =>
        setTouched((current) =>
          current.includes(name) ? current : [...current, name],
        ),
      "aria-invalid": Boolean(errors[name]),
      "aria-describedby": `${name}-note`,
    };
  }

  function focusFirstError(form: HTMLElement) {
    setTimeout(() => {
      const target = form.querySelector<HTMLElement>('[aria-invalid="true"]');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
    save: (values: T) => Promise<unknown>,
  ) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    setSubmitted(true);
    const count = Object.keys(problems).length;
    if (count > 0) {
      if (failureTitle) {
        toast.error("Belum bisa disimpan", {
          description: `${count} isian perlu diperbaiki. Lihat tanda merah di formulir.`,
        });
      }
      focusFirstError(form);
      return;
    }

    setBusy(true);
    setFailure("");
    try {
      await save(values);
      setSaved(values);
    } catch (error) {
      setFailure(errorMessage(error));
      if (failureTitle) toastError(failureTitle, error);
      if (error instanceof RequestError && Object.keys(error.fields).length) {
        setRejected(error.fields);
        focusFirstError(form);
      }
    } finally {
      setBusy(false);
    }
  }

  const dirty = values !== saved;

  return { values, set, field, errors, failure, busy, dirty, submit };
}

/** For long forms: Enter in a field must not save, or even publish, the page. */
export function ignoreEnter(event: KeyboardEvent<HTMLFormElement>) {
  const { target } = event;
  if (
    event.key === "Enter" &&
    target instanceof HTMLInputElement &&
    target.type !== "file"
  ) {
    event.preventDefault();
  }
}

export function useUnsavedWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!confirm("Perubahan belum disimpan. Tinggalkan halaman ini?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}
