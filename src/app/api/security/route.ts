import bcrypt from "bcryptjs";
import { adminRoute } from "@/lib/api";
import { listSnapshots } from "@/lib/maintenance";
import { prisma } from "@/lib/prisma";
import {
  getBuckets,
  getPublicWritePolicies,
  getTables,
  settle,
} from "@/lib/supabase-status";
import { decryptSecret } from "@/lib/totp";

type State = "pass" | "warn" | "fail" | "unknown";
type Check = { title: string; state: State; detail: string; fix?: string };

// The password written by src/lib/seed.ts.
const SEED_PASSWORD = "admin123";

export const GET = adminRoute(
  async ({ request, admin }) => {
    const [tables, policies, storage, users, snapshots, lastFull] =
      await Promise.all([
        settle(getTables, "Daftar tabel gagal dibaca."),
        settle(getPublicWritePolicies, "Kebijakan Storage gagal dibaca."),
        settle(getBuckets, "Daftar bucket gagal dibaca."),
        prisma.user.findMany(),
        settle(listSnapshots, "Daftar cadangan gagal dibaca."),
        prisma.activityLog.findFirst({
          where: { action: "BACKUP" },
          orderBy: { id: "desc" },
        }),
      ]);
    const daysSince = (date?: Date) =>
      date ? (Date.now() - date.getTime()) / 86_400_000 : Infinity;

    const checks: Check[] = [];

    const seeded = (
      await Promise.all(
        users.map(async (user) =>
          (await bcrypt.compare(SEED_PASSWORD, user.password))
            ? user.username
            : null,
        ),
      )
    ).filter(Boolean);
    checks.push(
      seeded.length > 0
        ? {
            title: "Password bawaan",
            state: "fail",
            detail: `Akun ${seeded.join(", ")} masih memakai password bawaan dari seeder.`,
            fix: "Ganti di halaman Akun Saya, atau di Akun Admin untuk akun orang lain.",
          }
        : {
            title: "Password bawaan",
            state: "pass",
            detail: "Tidak ada akun yang memakai password bawaan dari seeder.",
          },
    );

    const unprotected = users
      .filter((user) => user.role === "SUPER_ADMIN" && !user.totpSecret)
      .map((user) => user.username);
    const unreadable = users
      .filter((user) => user.totpSecret && !decryptSecret(user.totpSecret))
      .map((user) => user.username);
    if (unreadable.length > 0) {
      checks.push({
        title: "Kunci verifikasi dua langkah",
        state: "fail",
        detail: `Kode HP akun ${unreadable.join(", ")} tidak bisa diperiksa, karena AUTH_SECRET server ini berbeda dari saat fitur itu diaktifkan.`,
        fix: "Samakan AUTH_SECRET di semua server, atau matikan lalu aktifkan lagi verifikasi dua langkah akun itu.",
      });
    }
    checks.push(
      unprotected.length > 0
        ? {
            title: "Verifikasi dua langkah",
            state: "warn",
            detail: `Super Admin ${unprotected.join(", ")} masuk hanya dengan password.`,
            fix: "Pemilik akun mengaktifkannya di halaman Akun Saya.",
          }
        : {
            title: "Verifikasi dua langkah",
            state: "pass",
            detail: "Semua Super Admin memakai verifikasi dua langkah.",
          },
    );

    if (snapshots.ok) {
      const recent = daysSince(snapshots.data[0]?.createdAt) < 2;
      checks.push(
        recent
          ? {
              title: "Cadangan harian",
              state: "pass",
              detail:
                "Cadangan harian terakhir dibuat kurang dari 2 hari lalu.",
            }
          : {
              title: "Cadangan harian",
              state: "warn",
              detail: "Belum ada cadangan harian dalam 2 hari terakhir.",
              fix: "Buka halaman Cadangan Data, lalu klik Buat sekarang.",
            },
      );
    } else {
      checks.push({
        title: "Cadangan harian",
        state: "unknown",
        detail: snapshots.error,
      });
    }
    checks.push(
      daysSince(lastFull?.createdAt) < 30
        ? {
            title: "Cadangan lengkap",
            state: "pass",
            detail:
              "Cadangan lengkap terakhir diunduh kurang dari 30 hari lalu.",
          }
        : {
            title: "Cadangan lengkap",
            state: "warn",
            detail: lastFull
              ? `Cadangan lengkap terakhir diunduh ${Math.floor(daysSince(lastFull.createdAt))} hari lalu.`
              : "Cadangan lengkap belum pernah diunduh.",
            fix: "Unduh di halaman Cadangan Data, lalu simpan di luar Supabase.",
          },
    );

    if (tables.ok) {
      const open = tables.data.filter((table) => !table.rls);
      checks.push(
        open.length > 0
          ? {
              title: "Row Level Security",
              state: "fail",
              detail: `RLS mati di tabel ${open.map((table) => table.name).join(", ")}.`,
              fix: "Jalankan prisma/enable-rls.sql dari repo company profile di SQL Editor Supabase.",
            }
          : {
              title: "Row Level Security",
              state: "pass",
              detail: `RLS aktif di semua ${tables.data.length} tabel.`,
            },
      );

      const exposed = tables.data.filter((table) => table.exposed);
      checks.push(
        exposed.length > 0
          ? {
              title: "Akses publik ke tabel",
              state: "warn",
              detail: `Role anon atau authenticated punya izin ke tabel ${exposed.map((table) => table.name).join(", ")}.`,
              fix: "Cabut izinnya dengan prisma/enable-rls.sql dari repo company profile.",
            }
          : {
              title: "Akses publik ke tabel",
              state: "pass",
              detail:
                "Role anon dan authenticated tidak punya izin ke tabel mana pun.",
            },
      );
    } else {
      checks.push({
        title: "Row Level Security",
        state: "unknown",
        detail: tables.error,
      });
    }

    checks.push(
      !policies.ok
        ? {
            title: "Izin tulis Storage",
            state: "unknown",
            detail: policies.error,
          }
        : policies.data.length > 0
          ? {
              title: "Izin tulis Storage",
              state: "fail",
              detail: `Orang di luar tim admin bisa mengubah berkas lewat kebijakan ${policies.data.map((policy) => policy.name).join(", ")}.`,
              fix: "Hapus kebijakan itu di Supabase, menu Storage, tab Policies.",
            }
          : {
              title: "Izin tulis Storage",
              state: "pass",
              detail:
                "Orang di luar tim admin tidak bisa mengunggah atau mengubah berkas.",
            },
    );

    if (storage.ok) {
      const unlimited = storage.data.buckets.filter(
        (bucket) => bucket.public && !bucket.maxBytes,
      );
      checks.push(
        unlimited.length > 0
          ? {
              title: "Batas ukuran berkas",
              state: "warn",
              detail: `Bucket ${unlimited.map((bucket) => bucket.id).join(", ")} belum punya batas ukuran.`,
              fix: "Atur batas 5 MB di Supabase, menu Storage, pengaturan bucket.",
            }
          : {
              title: "Batas ukuran berkas",
              state: "pass",
              detail: "Semua bucket publik membatasi ukuran berkas.",
            },
      );
    }

    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
    checks.push(
      publicKey &&
        (publicKey.startsWith("sb_secret_") ||
          publicKey === process.env.SUPABASE_SECRET_KEY)
        ? {
            title: "Kunci rahasia Supabase",
            state: "fail",
            detail:
              "Kunci rahasia terpasang di variabel yang ikut terkirim ke browser.",
            fix: "Ganti NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dengan publishable key, lalu buat ulang kunci rahasianya.",
          }
        : {
            title: "Kunci rahasia Supabase",
            state: "pass",
            detail: "Kunci rahasia hanya dipakai di server.",
          },
    );

    const secret = process.env.AUTH_SECRET ?? "";
    checks.push(
      secret.length >= 32
        ? {
            title: "Kunci tanda tangan sesi",
            state: "pass",
            detail: "Sesi login ditandatangani dengan AUTH_SECRET.",
          }
        : {
            title: "Kunci tanda tangan sesi",
            state: "warn",
            detail: secret
              ? "AUTH_SECRET kurang dari 32 karakter."
              : "Sesi tetap ditandatangani, tetapi kuncinya masih diturunkan dari kunci Supabase.",
            fix: "Isi AUTH_SECRET dengan teks acak minimal 32 karakter di environment server.",
          },
    );

    const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(
      request.headers.get("host") ?? "",
    );
    const protocol =
      request.headers.get("x-forwarded-proto") ??
      new URL(request.url).protocol.replace(":", "");
    checks.push(
      protocol === "https"
        ? {
            title: "Koneksi HTTPS",
            state: "pass",
            detail: "Panel admin dibuka lewat koneksi terenkripsi.",
          }
        : {
            title: "Koneksi HTTPS",
            state: local ? "warn" : "fail",
            detail: local
              ? "Panel admin dibuka dari komputer ini lewat HTTP. Wajar untuk pengembangan."
              : "Panel admin dibuka lewat HTTP, jadi password bisa disadap di jaringan.",
            fix: local
              ? undefined
              : "Pasang HTTPS di server, lalu buka panel lewat alamat https://.",
          },
    );

    return {
      checks,
      session: {
        username: admin.username,
        expiresAt: new Date(admin.expiresAt),
      },
      admins: users.filter((user) => user.role === "SUPER_ADMIN").length,
    };
  },
  { superAdmin: true },
);
