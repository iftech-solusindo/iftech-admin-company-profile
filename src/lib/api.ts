import { NextResponse } from "next/server";
import { getAdmin, type Admin } from "./auth";
import type { Errors } from "./validation";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Errors,
  ) {
    super(message);
  }
}

export function assertValid(errors: Errors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, "Periksa kembali isian yang ditandai.", errors);
  }
}

export function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) {
    throw new ApiError(400, "ID tidak valid.");
  }
  return id;
}

export async function readJson(
  request: Request,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Format data yang dikirim tidak valid.");
  }
  return body as Record<string, unknown>;
}

export async function readForm(request: Request): Promise<FormData> {
  try {
    return await request.formData();
  } catch {
    throw new ApiError(
      400,
      "Data tidak terbaca utuh. Kecilkan ukuran gambar, lalu coba lagi.",
    );
  }
}

export function assertSameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;

  const origin = request.headers.get("origin");
  if (!origin) return;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(
      403,
      "Permintaan ditolak karena berasal dari situs lain.",
    );
  }
}

export function failure(error: unknown, request: Request) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, message: error.message, fields: error.fields },
      { status: error.status },
    );
  }

  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  if (code === "P2002") {
    return NextResponse.json(
      { success: false, message: "Data dengan nilai yang sama sudah ada." },
      { status: 409 },
    );
  }
  if (code === "P2025") {
    return NextResponse.json(
      { success: false, message: "Data sudah tidak ada. Muat ulang halaman." },
      { status: 404 },
    );
  }

  console.error(`${request.method} ${new URL(request.url).pathname}:`, error);

  // A table or column of this version is missing in the database.
  const outdated =
    /^P202[12]$/.test(code) ||
    (code === "P2010" && /42P01|42703/.test(String(error)));
  if (outdated) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Basis data belum diperbarui untuk versi ini. Jalankan npx prisma migrate deploy, lalu coba lagi.",
      },
      { status: 503 },
    );
  }

  const offline = /^(P1\d{3}|ECONN\w+|ENOTFOUND|ETIMEDOUT)$/.test(code);
  return NextResponse.json(
    {
      success: false,
      message: offline
        ? "Basis data tidak dapat dihubungi. Coba lagi sebentar lagi."
        : "Terjadi kesalahan di server. Coba lagi sebentar lagi.",
    },
    { status: offline ? 503 : 500 },
  );
}

interface Context<P> {
  request: Request;
  params: P;
  admin: Admin;
}

export function adminRoute<P = unknown>(
  handler: (context: Context<P>) => Promise<object>,
  { superAdmin = false } = {},
) {
  return async (request: Request, route: { params: Promise<P> }) => {
    try {
      assertSameOrigin(request);
      const admin = await getAdmin();
      if (!admin) {
        throw new ApiError(
          401,
          "Sesi Anda berakhir. Masuk lagi untuk melanjutkan.",
        );
      }

      if (superAdmin && admin.role !== "SUPER_ADMIN") {
        throw new ApiError(403, "Hanya Super Admin yang bisa melakukan ini.");
      }

      const params = await route.params;
      const result = await handler({ request, params, admin });
      return result instanceof Response
        ? result
        : NextResponse.json({ success: true, ...result });
    } catch (error) {
      return failure(error, request);
    }
  };
}
