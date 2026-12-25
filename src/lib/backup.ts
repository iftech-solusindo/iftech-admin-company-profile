import { logActivity } from "./activity";
import { prisma } from "./prisma";
import { BACKUP_BUCKET, supabaseAdmin } from "./supabase";
import { zip } from "./zip";

async function* entries(username: string, full: boolean) {
  const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2));
  const data = {
    blogs: await prisma.blog.findMany(),
    projects: await prisma.project.findMany(),
    technologiesicons: await prisma.technologyIcons.findMany(),
    contact_messages: await prisma.contactMessage.findMany(),
    trash_items: await prisma.trashItem.findMany(),
    page_views: await prisma.pageView.findMany(),
    activity_logs: await prisma.activityLog.findMany(),
    // Passwords and two-factor secrets stay out of the file.
    users: await prisma.user.findMany({
      select: { id: true, username: true, role: true },
    }),
  };
  for (const [name, rows] of Object.entries(data)) {
    yield { name: `database/${name}.json`, data: json(rows) };
  }

  // Article texts are always included. Images only in a full backup.
  const files = await prisma.$queryRaw<{ bucket: string; name: string }[]>`
    select bucket_id as "bucket", name from storage.objects
    where bucket_id <> ${BACKUP_BUCKET}
      and (${full}::boolean or name like '%.txt')
    order by 1, 2
  `;
  const failed: string[] = [];
  for (const { bucket, name } of files) {
    const file = await supabaseAdmin.storage.from(bucket).download(name);
    if (file.error) {
      failed.push(`${bucket}/${name}`);
      continue;
    }
    yield {
      name: `storage/${bucket}/${name}`,
      data: Buffer.from(await file.data.arrayBuffer()),
    };
  }

  yield {
    name: "ringkasan.json",
    data: json({
      versi: 1,
      dibuat: new Date(),
      oleh: username,
      lengkap: full,
      jumlahBaris: Object.fromEntries(
        Object.entries(data).map(([name, rows]) => [name, rows.length]),
      ),
      jumlahBerkas: files.length - failed.length,
      berkasGagal: failed,
    }),
  };
  if (full) {
    await logActivity(
      username,
      "BACKUP",
      undefined,
      failed.length > 0 ? `${failed.length} berkas gagal diambil` : undefined,
    );
  }
}

/** A ZIP file as a stream. `full` adds the images to the data. */
export function createBackup(username: string, { full }: { full: boolean }) {
  return zip(entries(username, full));
}

export function backupName() {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return `iftech-cadangan-${stamp}.zip`;
}
