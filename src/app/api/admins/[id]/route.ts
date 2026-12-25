import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import {
  adminRoute,
  ApiError,
  assertValid,
  parseId,
  readJson,
} from "@/lib/api";
import type { Admin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isRole, validateAdmin } from "@/lib/validation";

type Params = { id: string };

// The own account is changed on its own page, which asks for the password.
// This also means that one Super Admin always remains.
async function findOther(value: string, admin: Admin) {
  const id = parseId(value);
  if (id === admin.id) {
    throw new ApiError(
      400,
      "Akun yang sedang Anda pakai hanya bisa diubah dari halaman Akun Saya.",
    );
  }
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new ApiError(404, "Akun admin tidak ditemukan.");
  return user;
}

export const PUT = adminRoute<Params>(
  async ({ request, params, admin }) => {
    const existing = await findOther(params.id, admin);
    const body = await readJson(request);
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    const role = body.role;
    assertValid(validateAdmin({ username, password }, existing.username));
    if (!isRole(role)) throw new ApiError(400, "Pilih peran akun.");

    const owner = await prisma.user.findUnique({ where: { username } });
    if (owner && owner.id !== existing.id) {
      const message = "Username sudah dipakai.";
      throw new ApiError(409, message, { username: message });
    }

    await prisma.user.update({
      where: { id: existing.id },
      data: {
        username,
        role,
        ...(password && { password: await bcrypt.hash(password, 10) }),
        ...(body.resetTwoFactor === true && {
          totpSecret: null,
          totpLastStep: 0,
          recoveryCodes: [],
        }),
      },
    });
    await logActivity(admin.username, "UPDATE", "ADMIN", username);
    return {};
  },
  { superAdmin: true },
);

export const DELETE = adminRoute<Params>(
  async ({ params, admin }) => {
    const user = await findOther(params.id, admin);
    await prisma.user.delete({ where: { id: user.id } });
    await logActivity(admin.username, "DELETE", "ADMIN", user.username);
    return {};
  },
  { superAdmin: true },
);
