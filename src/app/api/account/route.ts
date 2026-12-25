import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, assertValid, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { confirmPassword } from "@/lib/second-factor";
import { createSession, SESSION_COOKIE, sessionCookie } from "@/lib/session";
import { validateAdmin } from "@/lib/validation";

export const GET = adminRoute(async ({ admin }) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
  return {
    account: {
      username: user.username,
      role: user.role,
      twoFactor: Boolean(user.totpSecret),
      recoveryCodesLeft: user.recoveryCodes.length,
    },
  };
});

export const PUT = adminRoute(async ({ request, admin }) => {
  const body = await readJson(request);
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  const currentPassword = String(body.currentPassword ?? "");
  assertValid(validateAdmin({ username, password }, admin.username));
  if (password && password === currentPassword) {
    assertValid({ password: "Password baru harus beda dari yang sekarang." });
  }
  await confirmPassword(admin.id, currentPassword);

  const owner = await prisma.user.findUnique({ where: { username } });
  if (owner && owner.id !== admin.id) {
    const message = "Username sudah dipakai.";
    throw new ApiError(409, message, { username: message });
  }

  const user = await prisma.user.update({
    where: { id: admin.id },
    data: {
      username,
      ...(password && { password: await bcrypt.hash(password, 10) }),
    },
  });
  await logActivity(username, "UPDATE", "ADMIN", username);

  const response = NextResponse.json({ success: true });
  // A new password ends every session of this account. Keep the current one.
  if (password) {
    response.cookies.set(
      SESSION_COOKIE,
      createSession(user.id, user.password),
      sessionCookie,
    );
  }
  return response;
});
