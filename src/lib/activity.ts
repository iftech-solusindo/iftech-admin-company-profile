import { prisma } from "./prisma";

export type Kind = "BLOG" | "PROJECT" | "TECHNOLOGY" | "MESSAGE" | "ADMIN";

export type Action =
  | "CREATE"
  | "UPDATE"
  | "TRASH"
  | "RESTORE"
  | "DELETE"
  | "LOGIN"
  | "LOGIN_FAILED"
  | "BACKUP";

/** Never throws: the change itself is already saved when this runs. */
export async function logActivity(
  username: string,
  action: Action,
  kind?: Kind,
  title?: string,
) {
  try {
    await prisma.activityLog.create({
      data: { username, action, kind, title },
    });
  } catch (error) {
    console.error("Log aktivitas gagal disimpan:", error);
  }
}
