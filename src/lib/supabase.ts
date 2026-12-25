import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL belum diatur");
}

if (!supabaseSecretKey) {
  throw new Error("SUPABASE_SECRET_KEY belum diatur");
}

export const BUCKETS = {
  blogs: "Iftech-blogs",
  projects: "Iftech-projects",
  technologies: "Iftech-technologies",
} as const;

export type BucketName = keyof typeof BUCKETS;

/** Private, unlike the others. Holds the daily backups. */
export const BACKUP_BUCKET = "Iftech-backups";

export const supabaseAdmin = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
