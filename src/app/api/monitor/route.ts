import { adminRoute } from "@/lib/api";
import {
  getBuckets,
  getDatabase,
  getProjectInfo,
  getServices,
  getTables,
  projectRef,
  settle,
} from "@/lib/supabase-status";

const GB = 1024 ** 3;

// Included quota per plan: https://supabase.com/pricing
const QUOTAS = {
  free: { database: 0.5 * GB, storage: 1 * GB },
  pro: { database: 8 * GB, storage: 100 * GB },
};

export const GET = adminRoute(
  async () => {
    const [project, services, database, tables, storage] = await Promise.all([
      settle(getProjectInfo, "Info proyek Supabase gagal diambil."),
      getServices(),
      settle(getDatabase, "Statistik basis data gagal dibaca."),
      settle(getTables, "Daftar tabel gagal dibaca."),
      settle(getBuckets, "Daftar bucket gagal dibaca."),
    ]);

    const reported = project.ok ? project.data.plan : null;
    const plan = (
      reported ??
      process.env.SUPABASE_PLAN ??
      "free"
    ).toLowerCase();

    return {
      ref: projectRef(),
      project,
      plan: { name: plan, assumed: !reported && !process.env.SUPABASE_PLAN },
      quota: plan === "free" ? QUOTAS.free : QUOTAS.pro,
      services,
      database,
      tables,
      storage,
      updatedAt: new Date(),
    };
  },
  { superAdmin: true },
);
