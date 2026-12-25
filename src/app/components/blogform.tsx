"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Eye } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime, formatNumber } from "@/lib/format";
import { sendJson } from "@/lib/request";
import {
  uploadArticleImages,
  uploadImages,
  type PickedImage,
} from "@/lib/upload";
import {
  blogStatus,
  LIMITS,
  plainText,
  slugify,
  validateBlog,
  type BlogValues,
} from "@/lib/validation";
import BlogEditor, { ArticlePreview } from "./blogeditor";
import { Dialog } from "./dialog";
import { FormPage, FormSkeleton, SaveButtons } from "./formpage";
import ImageField from "./imagefield";
import { Alert, Badge, Field, LoadError, Panel } from "./ui";
import { useApi } from "./useapi";
import { ignoreEnter, useForm, useUnsavedWarning } from "./useform";

interface Blog {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  /** The text file is gone, so the editor starts empty. */
  contentMissing: boolean;
  imageUrl: string | null;
  published: boolean;
  publishAt: string | null;
}

/** The value of a datetime-local field, in the time zone of this device. */
function toLocalInput(iso: string) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function BlogForm({ blog }: { blog?: Blog }) {
  const router = useRouter();
  const [preview, setPreview] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState("");
  const form = useForm<BlogValues & { image: PickedImage }>(
    {
      title: blog?.title ?? "",
      slug: blog?.slug ?? "",
      excerpt: blog?.excerpt ?? "",
      content: blog?.content ?? "",
      publishAt: blog?.publishAt ?? "",
      image: { file: null, url: blog?.imageUrl ?? null },
    },
    validateBlog,
    "Artikel gagal disimpan",
  );
  useUnsavedWarning(form.dirty);

  const { values, errors, busy } = form;
  const words = plainText(values.content).split(" ").filter(Boolean).length;
  const live = blog?.published ?? false;
  const status = blog ? blogStatus(blog) : null;
  const scheduled =
    blogStatus({ published: true, publishAt: values.publishAt }) ===
    "scheduled";

  async function save({ image, ...fields }: typeof values, published: boolean) {
    const content = await uploadArticleImages(fields.content, setProgress);
    const [imageUrl] = await uploadImages("blogs", [image], setProgress);
    await sendJson(
      blog ? `/api/blogs/${blog.id}` : "/api/blogs",
      blog ? "PUT" : "POST",
      { ...fields, content, published, imageUrl },
    );
    toast.success(
      !published
        ? "Draf disimpan"
        : scheduled
          ? "Artikel dijadwalkan"
          : "Artikel tampil di website",
      {
        description:
          published && scheduled
            ? `Tampil otomatis ${formatDateTime(fields.publishAt)}`
            : fields.title.trim(),
      },
    );
    router.push("/main/blog");
  }

  return (
    <form
      noValidate
      onKeyDown={ignoreEnter}
      onSubmit={(event) => {
        const { submitter } = event.nativeEvent as SubmitEvent;
        const published = submitter?.getAttribute("value") === "published";
        setPublishing(published);
        setProgress("");
        form.submit(event, (current) => save(current, published));
      }}
    >
      <FormPage
        title={blog ? "Ubah artikel" : "Tulis artikel"}
        dirty={form.dirty}
        failure={form.failure}
        actions={
          <>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className="button button-secondary"
            >
              <Eye aria-hidden="true" size={16} />
              Pratinjau
            </button>
            <SaveButtons
              live={live}
              busy={busy}
              publishing={publishing}
              progress={progress}
              publishLabel={scheduled ? "Jadwalkan" : "Terbitkan"}
            />
          </>
        }
      >
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-6">
            <Panel title="Informasi artikel">
              <div className="space-y-5 px-4 pb-5 sm:px-5">
                <Field
                  name="title"
                  label="Judul"
                  required
                  error={errors.title}
                  count={[values.title.length, LIMITS.title]}
                >
                  <input
                    {...form.field("title")}
                    onChange={(event) => {
                      const title = event.target.value;
                      const follows =
                        !blog && values.slug === slugify(values.title);
                      form.set(
                        follows ? { title, slug: slugify(title) } : { title },
                      );
                    }}
                    className="input"
                  />
                </Field>

                <Field
                  name="slug"
                  label="Slug"
                  required
                  error={errors.slug}
                  hint={
                    live && values.slug !== blog?.slug
                      ? "Alamat lama artikel ini tidak akan bisa dibuka lagi."
                      : `Alamat artikel: /blogs/${values.slug || "slug-artikel"}`
                  }
                >
                  <input
                    {...form.field("slug")}
                    spellCheck={false}
                    className="input"
                  />
                </Field>

                <Field
                  name="excerpt"
                  label="Ringkasan"
                  error={errors.excerpt}
                  hint="Tampil di daftar artikel dan hasil pencarian."
                  count={[values.excerpt.length, LIMITS.excerpt]}
                >
                  <textarea
                    {...form.field("excerpt")}
                    rows={3}
                    className="input"
                  />
                </Field>
              </div>
            </Panel>

            {/* Not a Panel: its overflow rule would stop the sticky toolbar. */}
            <section className="panel">
              <div className="flex items-baseline justify-between gap-4 px-4 py-4 sm:px-5">
                <h2 className="type-h2">Isi artikel</h2>
                <span className="text-sm tabular-nums text-body">
                  {formatNumber(words)} kata
                </span>
              </div>
              {errors.content && (
                <p
                  role="alert"
                  className="note-enter flex items-center gap-1.5 px-4 pb-4 text-sm text-bad sm:px-5"
                >
                  <CircleAlert aria-hidden="true" size={16} />
                  {errors.content}
                </p>
              )}
              {blog?.contentMissing && (
                <div className="px-4 pb-4 sm:px-5">
                  <Alert tone="warn">
                    Berkas isi artikel ini tidak ada lagi di Storage. Tulis
                    ulang isinya, lalu simpan.
                  </Alert>
                </div>
              )}
              <BlogEditor
                id="content"
                initialContent={blog?.content ?? ""}
                onChange={(content) => form.set({ content })}
                invalid={Boolean(errors.content)}
                disabled={busy}
              />
            </section>
          </div>

          <div className="space-y-6">
            <Panel
              title="Penerbitan"
              aside={
                <Badge
                  tone={
                    status === "published"
                      ? "good"
                      : status === "scheduled"
                        ? "warn"
                        : "neutral"
                  }
                >
                  {status === "published"
                    ? "Terbit"
                    : status === "scheduled"
                      ? "Terjadwal"
                      : status === "draft"
                        ? "Draf"
                        : "Belum disimpan"}
                </Badge>
              }
            >
              <div className="px-4 pb-5 sm:px-5">
                <Field
                  name="publishAt"
                  label="Jadwal terbit"
                  error={errors.publishAt}
                  hint={
                    !scheduled
                      ? "Kosongkan untuk langsung terbit."
                      : status === "published"
                        ? "Artikel ini sedang tampil. Setelah disimpan, artikel disembunyikan sampai waktu ini."
                        : "Setelah dijadwalkan, artikel tampil otomatis pada waktu ini."
                  }
                >
                  <input
                    id="publishAt"
                    type="datetime-local"
                    value={toLocalInput(values.publishAt)}
                    disabled={busy}
                    aria-invalid={Boolean(errors.publishAt)}
                    aria-describedby="publishAt-note"
                    onChange={(event) => {
                      const { value } = event.target;
                      form.set({
                        publishAt: value ? new Date(value).toISOString() : "",
                      });
                    }}
                    className="input"
                  />
                </Field>
              </div>
            </Panel>

            <Panel title="Gambar utama">
              <div className="px-4 pb-5 sm:px-5">
                <ImageField
                  name="image"
                  label="Gambar"
                  value={values.image}
                  onChange={(image) => form.set({ image })}
                  error={errors.image}
                  disabled={busy}
                />
              </div>
            </Panel>

            <Panel title="Di hasil pencarian">
              <div className="px-4 pb-5 text-sm sm:px-5">
                <p className="break-words text-body">
                  iftechsolusindo.com/blogs/{values.slug || "slug-artikel"}
                </p>
                <p className="mt-1 break-words font-medium text-accent">
                  {values.title || "Judul artikel"}
                </p>
                <p className="mt-1 line-clamp-3 break-words leading-6 text-body">
                  {values.excerpt || "Ringkasan artikel akan muncul di sini."}
                </p>
              </div>
            </Panel>
          </div>
        </div>
      </FormPage>

      <Dialog
        open={preview}
        onClose={() => setPreview(false)}
        title={values.title || "Tanpa judul"}
        variant="dialog-wide"
      >
        {values.excerpt && (
          <p className="mb-5 leading-7 text-body">{values.excerpt}</p>
        )}
        {preview &&
          (words > 0 ? (
            <ArticlePreview content={values.content} />
          ) : (
            <p className="text-body">Isi artikel masih kosong.</p>
          ))}
      </Dialog>
    </form>
  );
}

function BlogLoader({ id }: { id: string }) {
  const { data, error, reload } = useApi<{ blog: Blog }>(`/api/blogs/${id}`);

  if (data) return <BlogForm blog={data.blog} />;
  if (error) {
    return (
      <div className="panel">
        <LoadError message={error} onRetry={reload} />
      </div>
    );
  }
  return <FormSkeleton />;
}

export default function BlogEditorPage({ id }: { id?: string }) {
  return id ? <BlogLoader id={id} /> : <BlogForm />;
}
