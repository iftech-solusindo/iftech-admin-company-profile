import { prisma } from "./prisma";
import { BUCKETS } from "./storage";

const TIMEOUT_MS = 8_000;

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function settle<T>(
  work: () => Promise<T>,
  message: string,
): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    console.error(`${message}:`, error);
    return {
      ok: false,
      error: error instanceof StatusError ? error.message : message,
    };
  }
}

class StatusError extends Error {}

async function managementApi<T>(path: string): Promise<T> {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw new StatusError("SUPABASE_ACCESS_TOKEN belum diatur.");

  const response = await fetch(`https://api.supabase.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401) {
    throw new StatusError(
      "Token akses Supabase ditolak (401). Buat token baru di supabase.com/dashboard/account/tokens, lalu perbarui SUPABASE_ACCESS_TOKEN.",
    );
  }
  if (response.status === 403) {
    throw new StatusError(
      "Token akses Supabase tidak punya izin untuk proyek ini (403).",
    );
  }
  if (!response.ok) {
    throw new StatusError(
      `Supabase menjawab dengan status ${response.status}.`,
    );
  }
  return response.json();
}

export function projectRef() {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF;
  const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;
  return host.split(".")[0];
}

export async function getProjectInfo() {
  const ref = projectRef();
  const project = await managementApi<{
    name: string;
    region: string;
    status: string;
    created_at: string;
    organization_id: string;
    organization_slug?: string;
  }>(`/projects/${ref}`);

  const plan = await managementApi<{ plan?: string }>(
    `/organizations/${project.organization_slug ?? project.organization_id}`,
  ).then(
    (organization) => organization.plan ?? null,
    () => null,
  );

  return {
    name: project.name,
    region: project.region,
    status: project.status,
    createdAt: project.created_at,
    plan,
  };
}

async function ping(name: string, path: string) {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const start = performance.now();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}${path}`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    return {
      name,
      healthy: response.ok,
      latency: Math.round(performance.now() - start),
      detail: response.ok ? null : `Status ${response.status}`,
    };
  } catch (error) {
    return {
      name,
      healthy: false,
      latency: null,
      detail:
        error instanceof Error && error.name === "TimeoutError"
          ? `Tidak menjawab dalam ${TIMEOUT_MS / 1000} detik`
          : "Tidak dapat dihubungi",
    };
  }
}

async function pingDatabase() {
  const start = performance.now();
  const healthy = await prisma.$queryRaw`select 1`.then(
    () => true,
    () => false,
  );
  return {
    name: "Basis data",
    healthy,
    latency: healthy ? Math.round(performance.now() - start) : null,
    detail: healthy ? null : "Tidak dapat dihubungi",
  };
}

export function getServices() {
  return Promise.all([
    pingDatabase(),
    ping("Auth", "/auth/v1/health"),
    ping("REST API", "/rest/v1/blogs?select=id&limit=1"),
    ping("Storage", "/storage/v1/status"),
  ]);
}

export async function getDatabase() {
  const [row] = await prisma.$queryRaw<
    {
      bytes: number;
      version: string;
      startedAt: Date;
      connections: number;
      maxConnections: number;
      cacheHit: number | null;
    }[]
  >`
    select
      pg_database_size(current_database())::float8 as "bytes",
      current_setting('server_version') as "version",
      pg_postmaster_start_time() as "startedAt",
      (select count(*)::int from pg_stat_activity) as "connections",
      current_setting('max_connections')::int as "maxConnections",
      (select blks_hit * 100.0::float8 / nullif(blks_hit + blks_read, 0)
         from pg_stat_database where datname = current_database()) as "cacheHit"
  `;
  return row;
}

export async function getTables() {
  const [
    tables,
    blogs,
    projects,
    contact_messages,
    technologiesicons,
    users,
    activity_logs,
    trash_items,
    login_attempts,
    page_views,
  ] = await Promise.all([
    prisma.$queryRaw<
      { name: string; bytes: number; rls: boolean; exposed: boolean }[]
    >`
        select
          c.relname as "name",
          pg_total_relation_size(c.oid)::float8 as "bytes",
          c.relrowsecurity as "rls",
          exists (
            select 1 from pg_roles r
            where r.rolname in ('anon', 'authenticated')
              and has_table_privilege(r.oid, c.oid, 'select, insert, update, delete')
          ) as "exposed"
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p')
        order by 2 desc, 1
      `,
    prisma.blog.count(),
    prisma.project.count(),
    prisma.contactMessage.count(),
    prisma.technologyIcons.count(),
    prisma.user.count(),
    prisma.activityLog.count(),
    prisma.trashItem.count(),
    prisma.loginAttempt.count(),
    prisma.pageView.count(),
  ]);

  const rows: Record<string, number> = {
    blogs,
    projects,
    contact_messages,
    technologiesicons,
    users,
    activity_logs,
    trash_items,
    login_attempts,
    page_views,
  };
  return tables.map((table) => ({ ...table, rows: rows[table.name] ?? null }));
}

export async function getBuckets() {
  const buckets = await prisma.$queryRaw<
    {
      id: string;
      public: boolean;
      maxBytes: number | null;
      files: number;
      bytes: number;
    }[]
  >`
    select
      b.id,
      b.public,
      b.file_size_limit::float8 as "maxBytes",
      count(o.id)::int as "files",
      coalesce(sum((o.metadata->>'size')::float8), 0)::float8 as "bytes"
    from storage.buckets b
    left join storage.objects o on o.bucket_id = b.id
    group by b.id, b.public, b.file_size_limit
    order by b.id
  `;
  return {
    buckets,
    missing: Object.values(BUCKETS).filter(
      (id) => !buckets.some((bucket) => bucket.id === id),
    ),
  };
}

export async function getPublicWritePolicies() {
  return prisma.$queryRaw<{ name: string }[]>`
    select policyname as "name" from pg_policies
    where schemaname = 'storage'
      and cmd <> 'SELECT'
      and roles && array['public', 'anon', 'authenticated']::name[]
  `;
}
