import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "iftech-session";
export const SESSION_SECONDS = 60 * 60 * 12;

export interface Session {
  id: number;
  expiresAt: number;
  passwordMark: string;
}

// Without AUTH_SECRET the key is derived from the Supabase secret, so an
// existing deployment stays signed instead of failing to start.
export function serverKey(purpose: string): Buffer {
  const secret = process.env.AUTH_SECRET || process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("AUTH_SECRET belum diatur");
  return createHmac("sha256", secret)
    .update(`iftech-admin:${purpose}`)
    .digest();
}

function sign(value: string): string {
  return createHmac("sha256", serverKey("session"))
    .update(value)
    .digest("base64url");
}

// Ties a session to the current password: changing it signs out every device.
export function passwordMark(passwordHash: string): string {
  return sign(`password:${passwordHash}`).slice(0, 22);
}

export function createSession(id: number, passwordHash: string): string {
  const payload = [
    id,
    Date.now() + SESSION_SECONDS * 1000,
    passwordMark(passwordHash),
  ].join(".");
  return `${payload}.${sign(payload)}`;
}

export function readSession(token: string | undefined): Session | null {
  const parts = token?.split(".") ?? [];
  if (parts.length !== 4) return null;

  const [id, expiresAt, mark, signature] = parts;
  const expected = Buffer.from(sign(parts.slice(0, 3).join(".")));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  if (Number(expiresAt) <= Date.now()) return null;

  return {
    id: Number(id),
    expiresAt: Number(expiresAt),
    passwordMark: mark,
  };
}

export const sessionCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_SECONDS,
} as const;
