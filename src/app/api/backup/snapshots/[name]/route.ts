import { adminRoute, ApiError } from "@/lib/api";
import { SNAPSHOT_NAME } from "@/lib/maintenance";
import { BACKUP_BUCKET, supabaseAdmin } from "@/lib/supabase";

export const GET = adminRoute<{ name: string }>(
  async ({ params }) => {
    if (!SNAPSHOT_NAME.test(params.name)) {
      throw new ApiError(400, "Nama cadangan tidak valid.");
    }
    const { data, error } = await supabaseAdmin.storage
      .from(BACKUP_BUCKET)
      .download(params.name);
    if (error) {
      console.error("Gagal mengambil cadangan:", error);
      throw new ApiError(
        502,
        "Cadangan gagal diambil dari Supabase Storage. Coba lagi sebentar lagi.",
      );
    }
    return new Response(data.stream(), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="iftech-harian-${params.name}"`,
      },
    });
  },
  { superAdmin: true },
);
