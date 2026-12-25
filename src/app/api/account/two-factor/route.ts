import QRCode from "qrcode";
import { logActivity } from "@/lib/activity";
import { adminRoute, ApiError, readJson } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { confirmPassword } from "@/lib/second-factor";
import {
  createRecoveryCodes,
  createTotpSecret,
  encryptSecret,
  hashRecoveryCode,
  isTotpSecret,
  matchTotp,
} from "@/lib/totp";

// Creates a secret to scan. Nothing is saved until PUT proves that it works.
export const POST = adminRoute(async ({ admin }) => {
  const secret = createTotpSecret();
  const label = encodeURIComponent(`IFTECH Admin:${admin.username}`);
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=IFTECH%20Admin`;
  return { secret, qr: await QRCode.toDataURL(uri, { width: 220, margin: 1 }) };
});

export const PUT = adminRoute(async ({ request, admin }) => {
  const body = await readJson(request);
  const secret = String(body.secret ?? "");
  const user = await confirmPassword(
    admin.id,
    String(body.currentPassword ?? ""),
  );
  if (user.totpSecret) {
    throw new ApiError(409, "Verifikasi dua langkah sudah aktif.");
  }

  const step = isTotpSecret(secret)
    ? matchTotp(secret, String(body.code ?? "").trim())
    : null;
  if (!step) {
    const message = "Kode tidak cocok. Pastikan jam di HP Anda tepat.";
    throw new ApiError(400, message, { code: message });
  }

  const recoveryCodes = createRecoveryCodes();
  await prisma.user.update({
    where: { id: admin.id },
    data: {
      totpSecret: encryptSecret(secret),
      totpLastStep: step,
      recoveryCodes: recoveryCodes.map(hashRecoveryCode),
    },
  });
  await logActivity(
    admin.username,
    "UPDATE",
    "ADMIN",
    "Verifikasi dua langkah diaktifkan",
  );
  return { recoveryCodes };
});

export const DELETE = adminRoute(async ({ request, admin }) => {
  const body = await readJson(request);
  await confirmPassword(admin.id, String(body.currentPassword ?? ""));
  await prisma.user.update({
    where: { id: admin.id },
    data: { totpSecret: null, totpLastStep: 0, recoveryCodes: [] },
  });
  await logActivity(
    admin.username,
    "UPDATE",
    "ADMIN",
    "Verifikasi dua langkah dimatikan",
  );
  return {};
});
