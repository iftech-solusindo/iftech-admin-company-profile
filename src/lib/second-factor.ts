import bcrypt from "bcryptjs";
import type { User } from "../generated/prisma/client";
import { ApiError } from "./api";
import { prisma } from "./prisma";
import { clearAttempts, countAttempt } from "./rate-limit";
import { decryptSecret, hashRecoveryCode, matchTotp } from "./totp";

/** Accepts an app code or a recovery code. Each one works only once. */
export async function consumeSecondFactor(
  user: User,
  code: string,
): Promise<boolean> {
  if (/^\d{6}$/.test(code)) {
    const secret = user.totpSecret && decryptSecret(user.totpSecret);
    if (!secret) {
      const message =
        "Kode dari HP tidak bisa diperiksa karena AUTH_SECRET server ini berbeda. Pakai kode cadangan.";
      throw new ApiError(401, message, { code: message });
    }
    const step = matchTotp(secret, code, user.totpLastStep);
    if (!step) return false;
    // The condition makes a second request with the same code lose.
    const { count } = await prisma.user.updateMany({
      where: { id: user.id, totpLastStep: { lt: step } },
      data: { totpLastStep: step },
    });
    return count > 0;
  }

  const hash = hashRecoveryCode(code);
  if (!user.recoveryCodes.includes(hash)) return false;
  const { count } = await prisma.user.updateMany({
    where: { id: user.id, recoveryCodes: { has: hash } },
    data: { recoveryCodes: user.recoveryCodes.filter((item) => item !== hash) },
  });
  return count > 0;
}

/** Asks for the password again before a change to the own account. */
export async function confirmPassword(
  id: number,
  password: string,
): Promise<User> {
  const key = `confirm|${id}`;
  const minutes = await countAttempt(key, 5);
  if (minutes > 0) {
    throw new ApiError(
      429,
      `Password salah terlalu sering. Coba lagi dalam ${minutes} menit.`,
    );
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!(await bcrypt.compare(password, user.password))) {
    const message = "Password saat ini salah.";
    throw new ApiError(400, message, { currentPassword: message });
  }
  await clearAttempts(key);
  return user;
}
