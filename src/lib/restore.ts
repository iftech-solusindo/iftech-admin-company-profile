import { Prisma } from "../generated/prisma/client";
import { logActivity } from "./activity";
import { prisma } from "./prisma";
import { BUCKETS, pathIn } from "./storage";
import type { Row, TrashKind } from "./trash";

type Bucket = (typeof BUCKETS)[keyof typeof BUCKETS];

interface Source {
  model:
    "blog" | "project" | "technologyIcons" | "contactMessage" | "trashItem";
  fields: Record<string, string>;
  /** Kind of the row in the trash. The trash itself has none. */
  kind?: TrashKind;
  bucket?: Bucket;
  files?: string[];
}

const sources: Record<string, Source> = {
  blogs: {
    model: "blog",
    fields: Prisma.BlogScalarFieldEnum,
    kind: "BLOG",
    bucket: BUCKETS.blogs,
    files: ["contentUrl", "imageUrl"],
  },
  projects: {
    model: "project",
    fields: Prisma.ProjectScalarFieldEnum,
    kind: "PROJECT",
    bucket: BUCKETS.projects,
    files: [
      "imageUrl",
      "projectDetailsImageUrl",
      "ourResponsibilityImageUrl",
      "galleryImageUrl",
    ],
  },
  technologiesicons: {
    model: "technologyIcons",
    fields: Prisma.TechnologyIconsScalarFieldEnum,
    kind: "TECHNOLOGY",
    bucket: BUCKETS.technologies,
    files: ["iconUrl"],
  },
  contact_messages: {
    model: "contactMessage",
    fields: Prisma.ContactMessageScalarFieldEnum,
    kind: "MESSAGE",
  },
  trash_items: {
    model: "trashItem",
    fields: Prisma.TrashItemScalarFieldEnum,
  },
};

export const RESTORABLE = Object.keys(sources);

interface Table {
  findMany(args: object): Promise<Row[]>;
  create(args: { data: Row }): Promise<Row>;
  update(args: { where: { id: number }; data: Row }): Promise<Row>;
}

// The tables share these calls, but Prisma types each one separately.
function table(client: Prisma.TransactionClient, model: Source["model"]) {
  return client[model] as unknown as Table;
}

export async function findMissingIds(name: string, ids: number[]) {
  const rows = await table(prisma, sources[name].model).findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  const found = new Set(rows.map((row) => row.id));
  return ids.filter((id) => !found.has(id));
}

export interface RestoreResult {
  added: number;
  updated: number;
  same: number;
  /** Images that exist neither in the backup nor in Storage any more. */
  lostImages: number;
  skipped: { title: string; reason: string }[];
}

/**
 * Writes rows from a backup. Rows that still exist only change with
 * `overwrite`, and rows that are newer than the backup are never touched.
 */
export async function restoreRows(
  name: string,
  rows: Row[],
  overwrite: boolean,
  username: string,
): Promise<RestoreResult> {
  const source = sources[name];
  const result: RestoreResult = {
    added: 0,
    updated: 0,
    same: 0,
    lostImages: 0,
    skipped: [],
  };

  const existing = await table(prisma, source.model).findMany({
    where: { id: { in: rows.map((row) => row.id) } },
  });
  const current = new Map(
    existing.map((row) => [row.id, JSON.parse(JSON.stringify(row)) as Row]),
  );
  result.lostImages = await keepAvailableFiles(source, rows, current);

  for (const row of rows) {
    const id = row.id as number;
    const now = current.get(id);
    if (now && (!overwrite || same(source, row, now))) {
      result.same += 1;
      continue;
    }

    try {
      if (now) {
        await table(prisma, source.model).update({
          where: { id },
          data: columns(source, row),
        });
        result.updated += 1;
      } else if (await isLiveAgain(source, row)) {
        result.same += 1;
      } else {
        await prisma.$transaction(async (tx) => {
          await table(tx, source.model).create({ data: columns(source, row) });
          // The same record must not wait in the trash as well: emptying the
          // trash would delete the images that it now uses again.
          if (source.kind) {
            await tx.$executeRaw`
              delete from trash_items
              where kind = ${source.kind} and data->>'id' = ${String(id)}
            `;
          }
        });
        result.added += 1;
      }
    } catch (error) {
      const conflict = (error as { code?: string }).code === "P2002";
      const invalid = error instanceof Prisma.PrismaClientValidationError;
      if (!conflict && !invalid) throw error;
      result.skipped.push({
        title: String(row.title ?? row.name ?? id),
        reason: conflict
          ? "Slug atau namanya sudah dipakai data lain."
          : "Isinya tidak cocok dengan versi panel ini.",
      });
    }
  }

  if (result.added > 0) await advanceIds(name);
  if (result.added + result.updated > 0) {
    await logActivity(
      username,
      "RESTORE",
      source.kind,
      `${source.kind ? "" : "isi tempat sampah "}dari cadangan: ${result.added} ditambah, ${result.updated} ditimpa`,
    );
  }
  return result;
}

/** Visit counts have no id. Days that are already counted stay as they are. */
export async function restorePageViews(rows: Row[]) {
  const { count } = await prisma.pageView.createMany({
    data: rows.map((row) => ({
      path: String(row.path),
      day: new Date(String(row.day)),
      count: Number(row.count),
    })),
    skipDuplicates: true,
  });
  return count;
}

/** Only the columns that this version of the panel knows. */
function columns({ fields }: Source, row: Row): Row {
  return Object.fromEntries(
    Object.keys(fields)
      .filter((name) => name in row)
      .map((name) => [
        name,
        // An empty JSON column cannot be written as a plain null.
        name === "technologies" && row[name] === null
          ? Prisma.DbNull
          : row[name],
      ]),
  );
}

function same(source: Source, row: Row, now: Row) {
  return Object.keys(source.fields).every(
    (name) =>
      !(name in row) || JSON.stringify(row[name]) === JSON.stringify(now[name]),
  );
}

/** A trash item whose record was already taken out of the trash again. */
async function isLiveAgain(source: Source, row: Row) {
  if (source.kind) return false;
  const live = Object.values(sources).find(({ kind }) => kind === row.kind);
  if (!live) return false;
  const rows = await table(prisma, live.model).findMany({
    where: { id: (row.data as Row).id },
    select: { id: true },
  });
  return rows.length > 0;
}

/**
 * An older row may name a file that was replaced and deleted since. The file
 * in use now is kept then, instead of leaving a broken image.
 */
async function keepAvailableFiles(
  { bucket, files = [] }: Source,
  rows: Row[],
  current: Map<unknown, Row>,
) {
  if (!bucket) return 0;

  const values = rows.flatMap((row) => [
    ...files.map((name) => row[name]),
    ...((row.galleryImageUrls ?? []) as unknown[]),
  ]);
  const paths = values.flatMap(
    (value) => (value && pathIn(bucket, String(value))) || [],
  );
  const stored = await prisma.$queryRaw<{ name: string }[]>`
    select name from storage.objects
    where bucket_id = ${bucket} and name = any(${paths}::text[])
  `;
  const available = new Set(stored.map(({ name }) => name));
  const isLost = (value: unknown) => {
    const path = value && pathIn(bucket, String(value));
    return Boolean(path) && !available.has(path as string);
  };

  let lost = 0;
  for (const row of rows) {
    const now = current.get(row.id);
    for (const name of files) {
      if (!isLost(row[name])) continue;
      if (name === "contentUrl") {
        // Without a text the editor asks to write it again.
        row[name] = now?.[name] ?? row[name];
      } else {
        row[name] = now?.[name] ?? null;
        lost += 1;
      }
    }
    if (Array.isArray(row.galleryImageUrls)) {
      const kept = row.galleryImageUrls.filter((url) => !isLost(url));
      if (kept.length < row.galleryImageUrls.length) {
        lost += row.galleryImageUrls.length - kept.length;
        row.galleryImageUrls =
          kept.length > 0 ? kept : (now?.galleryImageUrls ?? []);
        row.galleryImageUrl = (row.galleryImageUrls as string[])[0] ?? null;
      }
    }
  }
  return lost;
}

/** New rows must get ids after the restored ones. */
async function advanceIds(name: string) {
  const table = Prisma.raw(`"${name}"`);
  await prisma.$queryRaw`
    select setval(s.name, greatest(nextval(s.name), (select max(id) from ${table})))
    from (select pg_get_serial_sequence(${name}, 'id')::regclass as name) s
  `;
}
