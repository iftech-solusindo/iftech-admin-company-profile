import { createBackup } from "./backup";
import { dayKey } from "./days";
import { prisma } from "./prisma";
import { storeFile } from "./storage";
import { BACKUP_BUCKET, supabaseAdmin } from "./supabase";
import { purgeExpired } from "./trash";

export const SNAPSHOTS_KEPT = 30;
export const SNAPSHOT_NAME = /^\d{4}-\d{2}-\d{2}(-\d{6})?\.zip$/;

/** The backups kept in Supabase, newest first. */
export function listSnapshots() {
  return prisma.$queryRaw<{ name: string; bytes: number; createdAt: Date }[]>`
    select
      name,
      coalesce((metadata->>'size')::float8, 0)::float8 as "bytes",
      created_at as "createdAt"
    from storage.objects
    where bucket_id = ${BACKUP_BUCKET}
    order by created_at desc
  `;
}

/** Saves the data without images, and drops the oldest backups. */
export async function saveSnapshot(username: string, name = timedName()) {
  const parts: Buffer[] = [];
  for await (const part of createBackup(username, { full: false })) {
    parts.push(part);
  }
  await storeFile(BACKUP_BUCKET, name, Buffer.concat(parts), "application/zip");

  const old = (await listSnapshots()).slice(SNAPSHOTS_KEPT);
  if (old.length > 0) {
    await supabaseAdmin.storage
      .from(BACKUP_BUCKET)
      .remove(old.map((snapshot) => snapshot.name));
  }
  return name;
}

function timedName() {
  const now = new Date();
  const time = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    timeStyle: "medium",
  }).format(now);
  return `${dayKey(now)}-${time.replaceAll(":", "")}.zip`;
}

/** Runs once a day, after the first page that an admin opens. */
export async function runDailyMaintenance() {
  try {
    const name = `${dayKey(Date.now())}.zip`;
    const [done] = await prisma.$queryRaw<unknown[]>`
      select 1 from storage.objects
      where bucket_id = ${BACKUP_BUCKET} and name = ${name}
    `;
    if (done) return;

    await saveSnapshot("otomatis", name);
    await purgeExpired();
  } catch (error) {
    console.error("Perawatan harian gagal:", error);
  }
}
