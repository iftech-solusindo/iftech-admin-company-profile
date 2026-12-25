import { createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { backupName, createBackup } from "./backup";
import { prisma } from "./prisma";

const KEEP = 14;

async function main() {
  const folder = process.argv[2] ?? "backups";
  await mkdir(folder, { recursive: true });

  // Renamed when complete, so a broken run never looks like a good backup.
  const target = join(folder, backupName());
  const partial = `${target}.part`;
  await pipeline(
    Readable.from(createBackup("otomatis", { full: true })),
    createWriteStream(partial),
  );
  await rename(partial, target);
  console.log(`Cadangan tersimpan: ${target}`);

  const old = (await readdir(folder))
    .filter((name) => /^iftech-cadangan-.*\.zip$/.test(name))
    .sort()
    .slice(0, -KEEP);
  for (const name of old) await rm(join(folder, name));
}

main()
  .catch((error) => {
    console.error("Cadangan gagal:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
