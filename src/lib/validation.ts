// Shared by the forms and the API routes, so both apply the same rules.
export type Errors = Record<string, string>;

export const LIMITS = {
  title: 200,
  slug: 200,
  excerpt: 500,
  content: 500_000,
  short: 200,
  link: 500,
  long: 20_000,
  listItem: 200,
  listItems: 50,
  technology: 80,
};

/** Some hosts refuse requests above 4.5 MB. Photos are shrunk well below. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_GALLERY_IMAGES = 12;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DEVICES = ["Desktop", "Mobile"];
export const PROJECT_TYPES = {
  SOFTWARE: "Software",
  GOVERNMENT: "Pemerintahan",
};

export const ROLES = { SUPER_ADMIN: "Super Admin", EDITOR: "Editor" };
export type RoleName = keyof typeof ROLES;
export const isRole = (value: unknown): value is RoleName =>
  typeof value === "string" && Object.hasOwn(ROLES, value);

export const MESSAGE_STATUSES = {
  NEW: "Baru",
  READ: "Dibaca",
  REPLIED: "Dibalas",
};
export type MessageStatus = keyof typeof MESSAGE_STATUSES;
export const isMessageStatus = (value: unknown): value is MessageStatus =>
  typeof value === "string" && Object.hasOwn(MESSAGE_STATUSES, value);

export function blogStatus(
  blog: { published: boolean; publishAt: string | Date | null },
  now = Date.now(),
): "draft" | "scheduled" | "published" {
  if (!blog.published) return "draft";
  return blog.publishAt && new Date(blog.publishAt).getTime() > now
    ? "scheduled"
    : "published";
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.slug);
}

export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clean(errors: Record<string, string | false | undefined>): Errors {
  return Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
}

function checkText(
  value: string,
  label: string,
  max: number,
  required = false,
) {
  if (required && !value.trim()) return `${label} wajib diisi.`;
  if (value.length > max) {
    return `${label} terlalu panjang: ${value.length} dari maksimal ${max} karakter.`;
  }
}

function checkSlug(slug: string) {
  return (
    checkText(slug, "Slug", LIMITS.slug, true) ||
    (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
      "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.")
  );
}

export interface LoginValues {
  username: string;
  password: string;
}

export function validateLogin(values: LoginValues): Errors {
  return clean({
    username: checkText(values.username, "Username", 200, true),
    password:
      (!values.password && "Password wajib diisi.") ||
      checkText(values.password, "Password", 200),
  });
}

export const passwordRules = [
  { label: "Minimal 10 karakter", test: (value: string) => value.length >= 10 },
  {
    label: "Ada huruf dan angka",
    test: (value: string) => /[a-z]/i.test(value) && /\d/.test(value),
  },
];

export function validateAdmin(
  values: { username: string; password: string },
  // Set when editing: the old name stays valid and an empty password is kept.
  currentUsername?: string,
): Errors {
  const username = values.username.trim();
  const { password } = values;

  return clean({
    username:
      username !== currentUsername &&
      (checkText(username, "Username", 50, true) ||
        (!/^[a-z0-9._-]{3,}$/i.test(username) &&
          "Minimal 3 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.")),
    password:
      !password && currentUsername !== undefined
        ? undefined
        : (!password && "Password wajib diisi.") ||
          (!passwordRules.every((rule) => rule.test(password)) &&
            "Password minimal 10 karakter serta berisi huruf dan angka.") ||
          (new TextEncoder().encode(password).length > 72 &&
            "Password maksimal 72 karakter.") ||
          (username.length >= 3 &&
            password.toLowerCase().includes(username.toLowerCase()) &&
            "Password tidak boleh memuat username."),
  });
}

export function validateTechnology(values: { name: string }): Errors {
  return clean({
    name: checkText(
      values.name.trim(),
      "Nama teknologi",
      LIMITS.technology,
      true,
    ),
  });
}

export interface BlogValues {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  /** An ISO date, or empty to publish at once. */
  publishAt: string;
}

export function validateBlog(values: BlogValues): Errors {
  return clean({
    title: checkText(values.title, "Judul", LIMITS.title, true),
    slug: checkSlug(values.slug),
    excerpt: checkText(values.excerpt, "Ringkasan", LIMITS.excerpt),
    content:
      (!plainText(values.content) &&
        !/<img\s/i.test(values.content) &&
        "Isi artikel masih kosong.") ||
      checkText(values.content, "Isi artikel", LIMITS.content),
    publishAt:
      values.publishAt !== "" &&
      !(
        Math.abs(Date.parse(values.publishAt) - Date.now()) <
        10 * 365 * 864e5
      ) &&
      "Tanggal terbit tidak valid.",
  });
}

export interface ProjectValues {
  title: string;
  slug: string;
  client: string;
  year: string;
  type: string;
  clientLocation: string;
  link: string;
  category: string;
  projectDetails: string;
  ourResponsibility: string;
  devices: string[];
  responsibilities: string[];
  technologies: string[];
}

function checkList(items: string[], label: string) {
  if (items.length > LIMITS.listItems) {
    return `${label} maksimal ${LIMITS.listItems} baris.`;
  }
  if (items.some((item) => item.length > LIMITS.listItem)) {
    return `Setiap baris ${label.toLowerCase()} maksimal ${LIMITS.listItem} karakter.`;
  }
}

function isWebAddress(value: string) {
  return URL.canParse(value) && /^https?:$/.test(new URL(value).protocol);
}

export function validateProject(values: ProjectValues): Errors {
  const year = values.year.trim();

  return clean({
    title: checkText(values.title, "Nama proyek", LIMITS.title, true),
    slug: checkSlug(values.slug),
    client: checkText(values.client, "Klien", LIMITS.short),
    year:
      year !== "" &&
      !(/^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= 2100) &&
      "Isi tahun dengan 4 angka, antara 1900 dan 2100.",
    type: !Object.hasOwn(PROJECT_TYPES, values.type) && "Pilih jenis proyek.",
    clientLocation: checkText(
      values.clientLocation,
      "Lokasi klien",
      LIMITS.short,
    ),
    link:
      checkText(values.link, "Tautan", LIMITS.link) ||
      (values.link.trim() !== "" &&
        !isWebAddress(values.link.trim()) &&
        "Tautan harus lengkap, diawali https:// atau http://."),
    category: checkText(values.category, "Kategori", LIMITS.short),
    projectDetails: checkText(
      values.projectDetails,
      "Deskripsi proyek",
      LIMITS.long,
    ),
    ourResponsibility: checkText(
      values.ourResponsibility,
      "Tanggung jawab kami",
      LIMITS.long,
    ),
    devices:
      values.devices.some((device) => !DEVICES.includes(device)) &&
      "Pilihan perangkat tidak dikenal.",
    responsibilities: checkList(values.responsibilities, "Lingkup pekerjaan"),
    technologies: checkList(values.technologies, "Teknologi"),
  });
}

export function checkImage(
  file: { type: string; size: number },
  allowSvg = false,
): string | undefined {
  const types = allowSvg ? [...IMAGE_TYPES, "image/svg+xml"] : IMAGE_TYPES;
  if (!types.includes(file.type)) {
    return `Format gambar harus JPG, PNG, ${allowSvg ? "WEBP, atau SVG" : "atau WEBP"}.`;
  }
  if (file.size === 0) return "Berkas gambar kosong.";
  if (file.size > MAX_IMAGE_BYTES) {
    return `Ukuran gambar ${(file.size / 1024 / 1024).toFixed(1)} MB. Maksimal 4 MB.`;
  }
}
