import { toast } from "sonner";
import type { Errors } from "./validation";

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Errors = {},
  ) {
    super(message);
  }
}

export async function api<T = unknown>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new RequestError(
      0,
      "Server tidak dapat dihubungi. Periksa koneksi internet, lalu coba lagi.",
    );
  }

  const body = await response.json().catch(() => null);
  if (response.ok && body?.success) return body;

  throw new RequestError(
    response.status,
    body?.message ??
      (response.status === 413
        ? "Data yang dikirim terlalu besar untuk server. Kecilkan gambarnya, lalu coba lagi."
        : `Server memberi jawaban yang tidak dikenali (status ${response.status}). Coba lagi.`),
    body?.fields,
  );
}

export function sendJson<T = unknown>(
  url: string,
  method: string,
  body: object,
) {
  return api<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** For downloads that the page itself reads. */
export async function fetchBlob(url: string): Promise<Blob> {
  const response = await fetch(url, { cache: "no-store" }).catch(() => null);
  if (response?.ok) return response.blob();

  const body = await response?.json().catch(() => null);
  throw new RequestError(
    response?.status ?? 0,
    body?.message ?? "Berkas gagal diambil dari server. Coba lagi.",
  );
}

export function errorMessage(error: unknown): string {
  if (error instanceof RequestError) return error.message;
  console.error(error);
  return "Terjadi kesalahan di halaman ini. Muat ulang, lalu coba lagi.";
}

export function toastError(title: string, error: unknown) {
  toast.error(title, {
    description: errorMessage(error),
    // A new tab keeps the unsaved form in this one.
    action:
      error instanceof RequestError && error.status === 401
        ? {
            label: "Masuk",
            onClick: () => window.open("/auth/login", "_blank"),
          }
        : undefined,
  });
}
