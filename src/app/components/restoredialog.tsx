"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { errorMessage } from "@/lib/request";
import {
  openBackup,
  restoreBackup,
  TABLES,
  type OpenedBackup,
  type RestoreReport,
  type TableName,
} from "@/lib/restore-client";
import { Dialog } from "./dialog";
import { Alert } from "./ui";
import { useUnsavedWarning } from "./useform";

type Stage =
  | { name: "reading" }
  | { name: "failed"; message: string }
  | { name: "ready"; backup: OpenedBackup }
  | { name: "running"; text: string; percent: number }
  | { name: "done"; report: RestoreReport };

const tableNames = Object.keys(TABLES) as TableName[];

/** `start` reads a backup, shows what it holds, and restores it on request. */
export function useRestore(onRestored: () => void) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>({ name: "reading" });
  const [overwrite, setOverwrite] = useState(false);
  const running = stage.name === "running";
  useUnsavedWarning(running);

  async function start(load: () => Promise<Blob>) {
    setStage({ name: "reading" });
    setOverwrite(false);
    setOpen(true);
    try {
      const backup = await openBackup(await load());
      setStage({ name: "ready", backup });
    } catch (error) {
      setStage({ name: "failed", message: errorMessage(error) });
    }
  }

  async function run(backup: OpenedBackup) {
    setStage({ name: "running", text: "Memulai…", percent: 0 });
    try {
      const report = await restoreBackup(
        backup,
        overwrite,
        (text, done, total) =>
          setStage({ name: "running", text, percent: (done / total) * 100 }),
      );
      setStage({ name: "done", report });
    } catch (error) {
      setStage({
        name: "failed",
        message: `${errorMessage(error)} Pemulihan berhenti di tengah jalan dan aman diulang dari awal.`,
      });
    }
    onRestored();
  }

  const dialog = (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title={stage.name === "done" ? "Pemulihan selesai" : "Pulihkan cadangan"}
      busy={running}
    >
      {stage.name === "reading" && (
        <div role="status" className="space-y-3 pb-1">
          <span className="sr-only">Membaca cadangan…</span>
          <div className="skeleton h-4 w-3/5" />
          <div className="skeleton h-32" />
        </div>
      )}

      {stage.name === "failed" && (
        <div className="space-y-5">
          <Alert>{stage.message}</Alert>
          <CloseButton onClose={() => setOpen(false)} />
        </div>
      )}

      {stage.name === "ready" && (
        <Summary
          backup={stage.backup}
          overwrite={overwrite}
          onOverwrite={setOverwrite}
          onCancel={() => setOpen(false)}
          onConfirm={() => run(stage.backup)}
        />
      )}

      {stage.name === "running" && (
        <div className="space-y-3 pb-1">
          <p role="status" className="text-sm">
            {stage.text}
          </p>
          <div
            role="progressbar"
            aria-label="Kemajuan pemulihan"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(stage.percent)}
            className="h-1.5 overflow-hidden rounded-full bg-ink/10"
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${Math.max(stage.percent, 2)}%` }}
            />
          </div>
          <p className="text-[13px] leading-5 text-body">
            Jangan tutup halaman ini sampai selesai.
          </p>
        </div>
      )}

      {stage.name === "done" && (
        <Report report={stage.report} onClose={() => setOpen(false)} />
      )}
    </Dialog>
  );

  return { start, dialog };
}

function Summary({
  backup,
  overwrite,
  onOverwrite,
  onCancel,
  onConfirm,
}: {
  backup: OpenedBackup;
  overwrite: boolean;
  onOverwrite: (overwrite: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const nothingMissing = tableNames.every(
    (name) => backup.missing[name].length === 0,
  );
  const choices = [
    {
      value: false,
      label: "Kembalikan yang hilang saja",
      detail: "Data yang masih ada tidak diubah.",
    },
    {
      value: true,
      label: "Kembalikan semua seperti isi cadangan",
      detail:
        "Perubahan setelah cadangan ini pada data yang sama akan ditimpa. Data yang lebih baru tidak dihapus.",
    },
  ];

  return (
    <div className="space-y-5 text-sm">
      <p className="leading-6 text-body">
        Dibuat {formatDateTime(backup.createdAt)} oleh {backup.createdBy}.
      </p>

      <div className="overflow-hidden rounded-lg border border-line">
        <table className="table">
          <thead>
            <tr>
              <th>Data</th>
              <th className="text-right!">Di cadangan</th>
              <th className="text-right!">Hilang sekarang</th>
            </tr>
          </thead>
          <tbody>
            {tableNames.map((name) => (
              <tr key={name}>
                <td className="py-2!">{TABLES[name]}</td>
                <td className="py-2! text-right tabular-nums">
                  {formatNumber(backup.rows[name].length)}
                </td>
                <td
                  className={`py-2! text-right tabular-nums ${backup.missing[name].length > 0 ? "font-semibold" : "text-body"}`}
                >
                  {formatNumber(backup.missing[name].length)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <fieldset className="space-y-2">
        <legend className="sr-only">Cara memulihkan</legend>
        {choices.map((choice) => (
          <label
            key={choice.label}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-(--control) px-3.5 py-3 transition-colors duration-150 hover:bg-(--hover) has-checked:border-brand has-checked:bg-brand/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="restore-mode"
              checked={overwrite === choice.value}
              onChange={() => onOverwrite(choice.value)}
              className="mt-1 h-4 w-4 shrink-0 outline-none"
            />
            <span>
              <span className="block font-medium">{choice.label}</span>
              <span className="block text-[13px] leading-5 text-body">
                {choice.detail}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="text-[13px] leading-5 text-body">
        Keadaan sekarang disimpan dulu sebagai cadangan baru. Akun admin dan log
        aktivitas tidak ikut dipulihkan.
        {!backup.full &&
          " Cadangan harian tidak memuat gambar, jadi gambar yang sudah dihapus hanya bisa kembali dari cadangan lengkap."}
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {nothingMissing && !overwrite && (
          <p role="status" className="mr-auto text-body">
            Tidak ada data yang hilang.
          </p>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="button button-secondary"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={nothingMissing && !overwrite}
          className="button button-primary"
        >
          Pulihkan
        </button>
      </div>
    </div>
  );
}

function Report({
  report,
  onClose,
}: {
  report: RestoreReport;
  onClose: () => void;
}) {
  const nothing = report.added + report.updated === 0;
  return (
    <div className="space-y-4 text-sm leading-6">
      <p className="flex items-start gap-2.5">
        <CircleCheck
          aria-hidden="true"
          size={18}
          className="mt-[3px] shrink-0 text-good"
        />
        <span>
          {nothing
            ? "Tidak ada data yang perlu diubah."
            : `${formatNumber(report.added)} data dikembalikan dan ${formatNumber(report.updated)} ditimpa.`}
          {report.files > 0 &&
            ` ${formatNumber(report.files)} berkas diunggah lagi.`}
        </span>
      </p>
      {report.lostImages > 0 && (
        <Alert tone="warn">
          {formatNumber(report.lostImages)} gambar tidak ada di cadangan ini
          maupun di Storage. Gambar yang sekarang dipakai tidak diganti.
        </Alert>
      )}
      {report.skipped.length > 0 && (
        <Alert tone="warn">
          <p>{formatNumber(report.skipped.length)} data dilewati:</p>
          <ul className="mt-1 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-4">
            {report.skipped.map((item, index) => (
              <li key={index}>
                {item.title}. {item.reason}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      <CloseButton onClose={onClose} />
    </div>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={onClose}
        className="button button-secondary"
      >
        Tutup
      </button>
    </div>
  );
}
