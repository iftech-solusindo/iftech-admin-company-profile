import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, assertValid, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { isRole, validateAdmin } from "@/lib/validation";

export const GET = adminRoute(
  async ({ admin }) => {
    const users = await prisma.user.findMany({ orderBy: { username: "asc" } });
    return {
      admins: users.map(({ id, username, role, totpSecret }) => ({
        id,
        username,
        role,
        twoFactor: Boolean(totpSecret),
      })),
      currentId: admin.id,
    };
  },
  { superAdmin: true },
);

export const POST = adminRoute(
  async ({ request, admin }) => {
    const body = await readJson(request);
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    const role = body.role;
    assertValid(validateAdmin({ username, password }));
    if (!isRole(role)) throw new ApiError(400, "Pilih peran akun.");

    if (await prisma.user.findUnique({ where: { username } })) {
      const message = "Username sudah dipakai.";
      throw new ApiError(409, message, { username: message });
    }

    await prisma.user.create({
      data: { username, role, password: await bcrypt.hash(password, 10) },
    });
    await logActivity(admin.username, "CREATE", "ADMIN", username);
    return NextResponse.json({ success: true }, { status: 201 });
  },
  { superAdmin: true },
);
