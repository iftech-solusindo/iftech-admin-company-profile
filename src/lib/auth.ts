import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "../generated/prisma/enums";
import { prisma } from "./prisma";
import { passwordMark, readSession, SESSION_COOKIE } from "./session";

export interface Admin {
  id: number;
  username: string;
  role: Role;
  expiresAt: number;
}

export const getAdmin = cache(async (): Promise<Admin | null> => {
  const store = await cookies();
  const session = readSession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user || passwordMark(user.password) !== session.passwordMark) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    role: user.role,
    expiresAt: session.expiresAt,
  };
});

/** For pages that only a Super Admin may open. */
export async function requireSuperAdmin() {
  const admin = await getAdmin();
  if (admin?.role !== "SUPER_ADMIN") redirect("/main");
}
