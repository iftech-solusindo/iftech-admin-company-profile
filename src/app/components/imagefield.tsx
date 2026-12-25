"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { compressImage } from "@/lib/compress";
import { formatBytes } from "@/lib/format";
import type { PickedImage } from "@/lib/upload";
import { checkImage } from "@/lib/validation";
import { Field } from "./ui";

/** Picks one image and shows it. The form uploads it when it is saved. */
export default function ImageField({
  name,
  label,
  value,
  onChange,
  error,
  disabled,
  required,
  svg = false,
}: {
  name: string;
  label: string;
  value: PickedImage;
  onChange: (value: PickedImage) => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  svg?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    if (!value.file) return;
    const url = URL.createObjectURL(value.file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the object URL must be created and revoked together
    setPreview(url);
    return () => {
      URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [value.file]);

  async function pick(picked: File | undefined) {
    if (!picked || disabled || preparing) return;
    setPreparing(true);
    const file = await compressImage(picked);
    setPreparing(false);
    const rejected = checkImage(file, svg);
    setProblem(rejected ?? "");
    if (!rejected) onChange({ file, url: value.url });
  }

  const src = value.file ? preview : value.url;
  const invalid = Boolean(problem || error);

  return (
    <Field
      name={name}
      label={label}
      required={required}
      error={problem || error}
      hint={
        value.file
          ? `${value.file.name}, ${formatBytes(value.file.size)}`
          : `JPG, PNG, ${svg ? "WEBP, atau SVG" : "atau WEBP"}. Foto besar otomatis dikecilkan.`
      }
    >
      <input
        ref={input}
        id={name}
        type="file"
        accept={`image/jpeg,image/png,image/webp${svg ? ",image/svg+xml" : ""}`}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={`${name}-note`}
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
        className="peer sr-only"
      />

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          pick(event.dataTransfer.files[0]);
        }}
        className={`overflow-hidden rounded-lg border transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
          dragging
            ? "border-brand bg-brand/10"
            : invalid
              ? "border-bad"
              : "border-(--control)"
        } ${src ? "" : "border-dashed"}`}
      >
        {src ? (
          <div className="note-enter relative h-52 bg-soft">
            <Image
              src={src}
              alt={`Pratinjau ${label.toLowerCase()}`}
              fill
              unoptimized
              className={svg ? "object-contain p-8" : "object-cover"}
            />
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button
                type="button"
                disabled={disabled || preparing}
                onClick={() => input.current?.click()}
                className="button button-secondary"
              >
                <RefreshCw
                  aria-hidden="true"
                  size={15}
                  className={preparing ? "animate-spin" : ""}
                />
                {preparing ? "Menyiapkan…" : "Ganti"}
              </button>
              <button
                type="button"
                disabled={disabled || preparing}
                onClick={() => {
                  setProblem("");
                  onChange({ file: null, url: null });
                }}
                className="button button-secondary"
              >
                <Trash2 aria-hidden="true" size={15} />
                Hapus
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled || preparing}
            onClick={() => input.current?.click()}
            className="flex min-h-32 w-full flex-col items-center justify-center gap-2 px-4 py-6 text-center text-sm text-body transition-colors duration-200 hover:bg-(--hover) disabled:opacity-60"
          >
            {preparing ? (
              <LoaderCircle
                aria-hidden="true"
                size={22}
                strokeWidth={1.7}
                className="animate-spin"
              />
            ) : (
              <ImagePlus aria-hidden="true" size={22} strokeWidth={1.7} />
            )}
            {preparing ? (
              <span>Menyiapkan gambar…</span>
            ) : (
              <span>
                <span className="font-medium text-accent">Pilih gambar</span>{" "}
                atau seret ke sini
              </span>
            )}
          </button>
        )}
      </div>
    </Field>
  );
}
