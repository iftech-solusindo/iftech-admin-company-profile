"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import { compressImage } from "@/lib/compress";
import { checkImage, MAX_GALLERY_IMAGES } from "@/lib/validation";
import { Field } from "./ui";

/** `file` is set for a new image, and `url` is then only its preview. */
export interface GalleryImage {
  file: File | null;
  url: string;
}

export default function GalleryField({
  images,
  onChange,
  error,
  disabled,
}: {
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  error?: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const [preparing, setPreparing] = useState(false);

  async function add(picked: File[]) {
    if (picked.length === 0) return;
    const added: GalleryImage[] = [];
    let rejected = "";
    setPreparing(true);
    for (const original of picked) {
      const file = await compressImage(original);
      const reason = checkImage(file);
      if (reason) rejected = `${original.name}: ${reason}`;
      else added.push({ file, url: URL.createObjectURL(file) });
    }
    setPreparing(false);

    const all = [...images, ...added];
    if (all.length > MAX_GALLERY_IMAGES) {
      rejected = `Galeri maksimal ${MAX_GALLERY_IMAGES} gambar. Sisanya tidak ditambahkan.`;
    }
    setProblem(rejected);
    onChange(all.slice(0, MAX_GALLERY_IMAGES));
  }

  function move(index: number, by: number) {
    const next = [...images];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }

  const locked = disabled || preparing;

  return (
    <Field
      name="gallery"
      label="Gambar galeri"
      error={problem || error}
      hint="JPG, PNG, atau WEBP. Urutan di sini sama dengan urutan di website."
      count={[images.length, MAX_GALLERY_IMAGES]}
    >
      <input
        ref={input}
        id="gallery"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={locked || images.length >= MAX_GALLERY_IMAGES}
        aria-invalid={Boolean(problem || error)}
        aria-describedby="gallery-note"
        onChange={(event) => {
          add([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
        className="peer sr-only"
      />
      <ul className="grid grid-cols-2 gap-3 rounded-lg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent sm:grid-cols-3">
        {images.map((image, index) => (
          <li
            key={image.url}
            className="note-enter overflow-hidden rounded-lg border border-line"
          >
            <div className="relative aspect-[4/3] bg-soft">
              <Image
                src={image.url}
                alt={`Gambar galeri ${index + 1}`}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
            <div className="flex justify-between border-t border-line">
              <span className="flex">
                <button
                  type="button"
                  disabled={locked || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Geser gambar ${index + 1} ke kiri`}
                  title="Geser ke kiri"
                  className="icon-button"
                >
                  <ArrowLeft aria-hidden="true" size={16} />
                </button>
                <button
                  type="button"
                  disabled={locked || index === images.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Geser gambar ${index + 1} ke kanan`}
                  title="Geser ke kanan"
                  className="icon-button"
                >
                  <ArrowRight aria-hidden="true" size={16} />
                </button>
              </span>
              <button
                type="button"
                disabled={locked}
                onClick={() => onChange(images.filter((_, at) => at !== index))}
                aria-label={`Hapus gambar ${index + 1}`}
                title="Hapus"
                className="icon-button icon-button-danger"
              >
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </div>
          </li>
        ))}
        {images.length < MAX_GALLERY_IMAGES && (
          <li>
            <button
              type="button"
              tabIndex={-1}
              disabled={locked}
              onClick={() => input.current?.click()}
              className="flex h-full min-h-32 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-(--control) px-3 text-center text-sm font-medium text-accent transition-colors duration-150 hover:bg-(--hover) disabled:opacity-60"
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
              {preparing ? "Menyiapkan…" : "Tambah gambar"}
            </button>
          </li>
        )}
      </ul>
    </Field>
  );
}
