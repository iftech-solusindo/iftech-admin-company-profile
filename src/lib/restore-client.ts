import { api, RequestError, sendJson } from "./request";
import type { RestoreResult } from "./restore";
import { readZip, type ZipEntry } from "./unzip";

type Row = Record<string, unknown>;

/** The tables that come back, in the order they are shown and written. */
export const TABLES = {
  blogs: "Artikel",
  projects: "Proyek",
  technologiesicons: "Teknologi",
  contact_messages: "Pesan",
  trash_items: "Isi tempat sampah",
} as const;

export type TableName = keyof typeof TABLES;

const tableNames = Object.keys(TABLES) as TableName[];

export interface OpenedBackup {
  createdAt: string;
  createdBy: string;
  /** False for the daily backups, which leave out the images. */
  full: boolean;
  rows: Record<TableName, Row[]>;
  pageViews: Row[];
  files: ZipEntry[];
  /** Ids of the rows that no longer exist in the panel. */
  missing: Record<TableName, number[]>;
}

/** Reads a backup and compares it with what the panel has now. */
export async function openBackup(archive: Blob): Promise<OpenedBackup> {
  const invalid = new RequestError(
    0,
    "Berkas ini bukan cadangan dari panel IFTECH, atau rusak.",
  );
  const entries = await readZip(archive).catch(() => {
    throw invalid;
  });

  // A repacked archive may have everything inside one folder.
  const marker = "ringkasan.json";
  const summaryEntry = entries.find(({ name }) => name.endsWith(marker));
  if (!summaryEntry) throw invalid;
  const root = summaryEntry.name.slice(0, -marker.length);

  const readJson = async (name: string) => {
    const entry = entries.find((item) => item.name === root + name);
    if (!entry) return [];
    return JSON.parse(await (await entry.read()).text());
  };

  const opened = await Promise.all([
    readJson(marker),
    readJson("database/page_views.json"),
    ...tableNames.map((name) => readJson(`database/${name}.json`)),
  ]).catch(() => {
    throw invalid;
  });
  const [summary, pageViews, ...tables] = opened;
  if (summary.versi !== 1) throw invalid;

  const rows = Object.fromEntries(
    tableNames.map((name, index) => [name, tables[index]]),
  ) as Record<TableName, Row[]>;
  const { missing } = await sendJson<Pick<OpenedBackup, "missing">>(
    "/api/restore/plan",
    "POST",
    {
      ids: Object.fromEntries(
        tableNames.map((name) => [name, rows[name].map((row) => row.id)]),
      ),
    },
  );

  const folder = `${root}storage/`;
  return {
    createdAt: summary.dibuat,
    createdBy: summary.oleh,
    full: summary.lengkap === true,
    rows,
    pageViews,
    files: entries
      .filter(({ name }) => name.startsWith(folder) && !name.endsWith("/"))
      .map((entry) => ({ ...entry, name: entry.name.slice(folder.length) })),
    missing,
  };
}

export interface RestoreReport extends RestoreResult {
  files: number;
}

/**
 * Puts a backup back. Every step can be repeated, so after a lost connection
 * the same backup can simply be restored again.
 */
export async function restoreBackup(
  backup: OpenedBackup,
  overwrite: boolean,
  report: (text: string, done: number, total: number) => void,
): Promise<RestoreReport> {
  report("Menyimpan keadaan sekarang sebagai cadangan…", 0, 1);
  await api("/api/backup/snapshots", { method: "POST" });

  const wanted = tableNames.map((name) => {
    const missing = new Set(backup.missing[name]);
    return {
      name,
      rows: overwrite
        ? backup.rows[name]
        : backup.rows[name].filter((row) => missing.has(row.id as number)),
    };
  });

  report("Memeriksa berkas…", 0, 1);
  const files = await findNeededFiles(
    backup.files,
    wanted.flatMap(({ rows }) => rows),
  );
  const batches = wanted.flatMap(({ name, rows }) =>
    split(rows).map((batch) => ({ name: name as string, rows: batch })),
  );
  batches.push(
    ...split(backup.pageViews).map((rows) => ({ name: "page_views", rows })),
  );

  const total = files.length + batches.length;
  let done = 0;
  for (const file of files) {
    report(`Mengunggah berkas, ${done} dari ${files.length}…`, done, total);
    await api(`/api/restore/files?file=${encodeURIComponent(file.name)}`, {
      method: "PUT",
      body: await file.read(),
    });
    done += 1;
  }

  const result: RestoreReport = {
    added: 0,
    updated: 0,
    same: 0,
    lostImages: 0,
    skipped: [],
    files: files.length,
  };
  for (const batch of batches) {
    report("Memulihkan data…", done, total);
    const part = await sendJson<RestoreResult>("/api/restore/rows", "POST", {
      table: batch.name,
      rows: batch.rows,
      overwrite,
    });
    done += 1;
    if (batch.name === "page_views") continue;
    result.added += part.added;
    result.updated += part.updated;
    result.same += part.same;
    result.lostImages += part.lostImages;
    result.skipped.push(...part.skipped);
  }
  return result;
}

/** Files that the rows use and that Storage no longer has. */
async function findNeededFiles(files: ZipEntry[], rows: Row[]) {
  const mentions = (text: string) => (file: ZipEntry) => {
    const path = file.name.slice(file.name.indexOf("/") + 1);
    return text.includes(path) || text.includes(encodeURI(path));
  };

  const used = files.filter(
    mentions(rows.map((row) => JSON.stringify(row)).join()),
  );
  // Images inside an article are only named in its text file.
  const texts = await Promise.all(
    used
      .filter(({ name }) => name.endsWith(".txt"))
      .map(async (file) => (await file.read()).text()),
  );
  const inside = files.filter(mentions(texts.join()));
  const needed = [...new Set([...used, ...inside])];
  if (needed.length === 0) return [];

  const { missing } = await sendJson<{ missing: string[] }>(
    "/api/restore/files",
    "POST",
    { files: needed.map(({ name }) => name) },
  );
  return needed.filter(({ name }) => missing.includes(name));
}

/** Batches of at most 50 rows and about 1 MB, to stay below request limits. */
function split(rows: Row[]): Row[][] {
  const batches: Row[][] = [];
  let size = Infinity;
  for (const row of rows) {
    const length = JSON.stringify(row).length;
    if (size + length > 1_000_000 || batches.at(-1)!.length === 50) {
      batches.push([]);
      size = 0;
    }
    batches.at(-1)!.push(row);
    size += length;
  }
  return batches;
}
