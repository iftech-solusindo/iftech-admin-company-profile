"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/request";
import { Alert, SubmitButton } from "./ui";

export function Dialog({
  open,
  onClose,
  title,
  busy = false,
  variant = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  busy?: boolean;
  variant?: "" | "dialog-wide" | "dialog-menu";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("input, textarea, select")?.focus();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`dialog ${variant}`}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={onClose}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Selecting text and releasing outside must not close the dialog.
        if (
          pressedBackdrop.current &&
          event.target === event.currentTarget &&
          !busy
        ) {
          onClose();
        }
      }}
    >
      {variant === "dialog-menu" ? (
        <>
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
          {children}
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4 px-5 pt-4">
            <h2 id={titleId} className="type-h2 min-w-0 break-words pt-1.5">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Tutup"
              className="icon-button -mr-2"
            >
              <X aria-hidden="true" size={19} />
            </button>
          </div>
          <div className="px-5 pb-5 pt-2">{children}</div>
        </>
      )}
    </dialog>
  );
}

interface Removal {
  title: string;
  message: string;
  done: string;
  /** Defaults to the wording for permanent removal. */
  confirmLabel?: string;
  run: () => Promise<unknown>;
}

/** `ask` opens a confirmation, then deletes and reports the result. */
export function useConfirmDelete() {
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function ask(next: Removal) {
    setRemoval(next);
    setError("");
    setOpen(true);
  }

  async function confirm() {
    if (!removal || busy) return;
    setBusy(true);
    setError("");
    try {
      await removal.run();
      setOpen(false);
      toast.success(removal.done);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  const dialog = (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={removal?.title ?? ""}
      busy={busy}
    >
      <p className="break-words text-sm leading-6 text-body">
        {removal?.message}
      </p>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={busy}
          className="button button-secondary"
        >
          Batal
        </button>
        <SubmitButton
          type="button"
          onClick={confirm}
          busy={busy}
          busyLabel="Memproses…"
          className="button button-danger"
        >
          {removal?.confirmLabel ?? "Hapus permanen"}
        </SubmitButton>
      </div>
    </Dialog>
  );

  return { ask, dialog };
}
