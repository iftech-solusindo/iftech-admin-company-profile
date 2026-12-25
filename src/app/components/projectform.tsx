"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { sendJson } from "@/lib/request";
import { uploadImages, type PickedImage } from "@/lib/upload";
import {
  DEVICES,
  LIMITS,
  PROJECT_TYPES,
  slugify,
  validateProject,
  type ProjectValues,
} from "@/lib/validation";
import { FormPage, FormSection, FormSkeleton, SaveButtons } from "./formpage";
import GalleryField, { type GalleryImage } from "./galleryfield";
import ImageField from "./imagefield";
import ListField from "./listfield";
import { Field, LoadError } from "./ui";
import { useApi } from "./useapi";
import { ignoreEnter, useForm, useUnsavedWarning } from "./useform";

interface Project {
  id: number;
  title: string;
  slug: string;
  client: string | null;
  year: number | null;
  type: string | null;
  clientLocation: string | null;
  link: string | null;
  category: string | null;
  devices: string[];
  projectDetails: string | null;
  ourResponsibility: string | null;
  responsibilities: string[];
  technologies: { name: string }[] | null;
  imageUrl: string | null;
  projectDetailsImageUrl: string | null;
  ourResponsibilityImageUrl: string | null;
  galleryImageUrls: string[];
  published: boolean;
}

type ImageName = "image" | "projectDetailsImage" | "responsibilityImage";

type Values = ProjectValues &
  Record<ImageName, PickedImage> & { gallery: GalleryImage[] };

function initialValues(project?: Project): Values {
  const stored = (url?: string | null) => ({ file: null, url: url ?? null });
  return {
    title: project?.title ?? "",
    slug: project?.slug ?? "",
    client: project?.client ?? "",
    year: project?.year?.toString() ?? "",
    type: project?.type ?? "",
    clientLocation: project?.clientLocation ?? "",
    link: project?.link ?? "",
    category: project?.category ?? "",
    projectDetails: project?.projectDetails ?? "",
    ourResponsibility: project?.ourResponsibility ?? "",
    devices: project?.devices ?? [],
    responsibilities: project?.responsibilities ?? [],
    technologies: project?.technologies?.map(({ name }) => name) ?? [],
    image: stored(project?.imageUrl),
    projectDetailsImage: stored(project?.projectDetailsImageUrl),
    responsibilityImage: stored(project?.ourResponsibilityImageUrl),
    gallery: (project?.galleryImageUrls ?? []).map((url) => ({
      file: null,
      url,
    })),
  };
}

function ProjectForm({ project }: { project?: Project }) {
  const router = useRouter();
  const known = useApi<{ technologies: { name: string }[] }>("/api/icons");
  const form = useForm<Values>(
    initialValues(project),
    validateProject,
    "Proyek gagal disimpan",
  );
  useUnsavedWarning(form.dirty);

  const { values, errors, busy } = form;
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState("");
  const live = project?.published ?? false;

  async function save(current: Values, published: boolean) {
    const {
      image,
      projectDetailsImage,
      responsibilityImage,
      gallery,
      ...fields
    } = current;
    const [
      imageUrl,
      projectDetailsImageUrl,
      ourResponsibilityImageUrl,
      ...galleryImageUrls
    ] = await uploadImages(
      "projects",
      [image, projectDetailsImage, responsibilityImage, ...gallery],
      setProgress,
    );

    await sendJson(
      project ? `/api/projects/${project.id}` : "/api/projects",
      project ? "PUT" : "POST",
      {
        ...fields,
        published,
        imageUrl,
        projectDetailsImageUrl,
        ourResponsibilityImageUrl,
        galleryImageUrls,
      },
    );
    toast.success(published ? "Proyek tampil di website" : "Draf disimpan", {
      description: current.title.trim(),
    });
    router.push("/main/projects");
  }

  const image = (name: ImageName, label: string) => (
    <ImageField
      name={name}
      label={label}
      value={values[name]}
      onChange={(value) => form.set({ [name]: value })}
      error={errors[name]}
      disabled={busy}
    />
  );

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
        title={project ? "Ubah proyek" : "Tambah proyek"}
        dirty={form.dirty}
        failure={form.failure}
        actions={
          <SaveButtons
            live={live}
            busy={busy}
            publishing={publishing}
            progress={progress}
          />
        }
      >
        <div className="panel">
          <FormSection
            title="Informasi utama"
            description="Tampil di daftar proyek dan bagian atas halaman detail."
          >
            <Field
              name="title"
              label="Nama proyek"
              required
              error={errors.title}
              count={[values.title.length, LIMITS.title]}
            >
              <input
                {...form.field("title")}
                onChange={(event) => {
                  const title = event.target.value;
                  const follows =
                    !project && values.slug === slugify(values.title);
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
                project && values.slug !== project.slug
                  ? "Alamat lama proyek ini tidak akan bisa dibuka lagi."
                  : `Alamat proyek: /projects/${values.slug || "slug-proyek"}`
              }
            >
              <input
                {...form.field("slug")}
                spellCheck={false}
                className="input"
              />
            </Field>

            <Field
              name="type"
              label="Jenis proyek"
              required
              error={errors.type}
            >
              <select {...form.field("type")} className="input">
                <option value="">Pilih jenis proyek</option>
                {Object.entries(PROJECT_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>

            <Field name="category" label="Kategori" error={errors.category}>
              <input
                {...form.field("category")}
                placeholder="Contoh: Sistem informasi"
                className="input"
              />
            </Field>

            <div className="sm:col-span-2">
              {image("image", "Gambar utama")}
            </div>
          </FormSection>

          <FormSection
            title="Klien"
            description="Pemilik proyek dan tempat hasilnya bisa dilihat."
          >
            <Field name="client" label="Nama klien" error={errors.client}>
              <input {...form.field("client")} className="input" />
            </Field>
            <Field
              name="clientLocation"
              label="Lokasi klien"
              error={errors.clientLocation}
            >
              <input
                {...form.field("clientLocation")}
                placeholder="Contoh: Magelang, Jawa Tengah"
                className="input"
              />
            </Field>
            <Field name="year" label="Tahun" error={errors.year}>
              <input
                {...form.field("year")}
                inputMode="numeric"
                maxLength={4}
                placeholder="Contoh: 2026"
                className="input"
              />
            </Field>
            <Field name="link" label="Tautan proyek" error={errors.link}>
              <input
                {...form.field("link")}
                type="url"
                placeholder="https://contoh.com"
                className="input"
              />
            </Field>
          </FormSection>

          <FormSection
            title="Platform dan teknologi"
            description="Perangkat yang didukung dan teknologi yang dipakai."
          >
            <fieldset disabled={busy}>
              <legend className="mb-1.5 text-sm font-medium">Perangkat</legend>
              <div className="flex flex-wrap gap-2">
                {DEVICES.map((device) => (
                  <label
                    key={device}
                    className="group flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-(--control) px-4 text-sm font-medium text-body transition-colors duration-150 hover:bg-(--hover) has-checked:border-brand has-checked:bg-brand/10 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                  >
                    <input
                      type="checkbox"
                      checked={values.devices.includes(device)}
                      onChange={(event) =>
                        form.set({
                          devices: event.target.checked
                            ? [...values.devices, device]
                            : values.devices.filter((item) => item !== device),
                        })
                      }
                      className="sr-only"
                    />
                    <Check
                      aria-hidden="true"
                      size={16}
                      className="hidden text-accent group-has-checked:block"
                    />
                    {device}
                  </label>
                ))}
              </div>
              {errors.devices && (
                <p role="alert" className="mt-2 text-sm text-bad">
                  {errors.devices}
                </p>
              )}
            </fieldset>

            <ListField
              name="technologies"
              label="Teknologi"
              hint="Saran diambil dari menu Teknologi."
              items={values.technologies}
              onChange={(technologies) => form.set({ technologies })}
              error={errors.technologies}
              disabled={busy}
              addLabel="Tambah teknologi"
              placeholder="Contoh: Laravel"
              suggestions={known.data?.technologies.map(({ name }) => name)}
            />
          </FormSection>

          <FormSection
            title="Tentang proyek"
            description="Latar belakang proyek di halaman detail."
          >
            <Field
              name="projectDetails"
              label="Deskripsi"
              error={errors.projectDetails}
            >
              <textarea
                {...form.field("projectDetails")}
                rows={9}
                placeholder="Masalah yang dihadapi klien, tujuan proyek, dan hasilnya."
                className="input"
              />
            </Field>
            {image("projectDetailsImage", "Gambar pendukung")}
          </FormSection>

          <FormSection
            title="Tanggung jawab kami"
            description="Peran tim di proyek ini dan daftar pekerjaannya."
          >
            <Field
              name="ourResponsibility"
              label="Penjelasan"
              error={errors.ourResponsibility}
            >
              <textarea
                {...form.field("ourResponsibility")}
                rows={9}
                placeholder="Bagian yang dikerjakan tim IFTECH."
                className="input"
              />
            </Field>
            {image("responsibilityImage", "Gambar tanggung jawab")}
            <div className="sm:col-span-2">
              <ListField
                name="responsibilities"
                label="Lingkup pekerjaan"
                hint="Satu pekerjaan per baris. Tekan Enter untuk baris baru."
                items={values.responsibilities}
                onChange={(responsibilities) => form.set({ responsibilities })}
                error={errors.responsibilities}
                disabled={busy}
                addLabel="Tambah pekerjaan"
                placeholder="Contoh: Pengembangan back end"
              />
            </div>
          </FormSection>

          <FormSection
            title="Galeri"
            description="Gambar tambahan di akhir halaman proyek."
          >
            <div className="sm:col-span-2">
              <GalleryField
                images={values.gallery}
                onChange={(gallery) => form.set({ gallery })}
                error={errors.gallery}
                disabled={busy}
              />
            </div>
          </FormSection>
        </div>
      </FormPage>
    </form>
  );
}

function ProjectLoader({ id }: { id: string }) {
  const { data, error, reload } = useApi<{ project: Project }>(
    `/api/projects/${id}`,
  );

  if (data) return <ProjectForm project={data.project} />;
  if (error) {
    return (
      <div className="panel">
        <LoadError message={error} onRetry={reload} />
      </div>
    );
  }
  return <FormSkeleton />;
}

export default function ProjectEditorPage({ id }: { id?: string }) {
  return id ? <ProjectLoader id={id} /> : <ProjectForm />;
}
