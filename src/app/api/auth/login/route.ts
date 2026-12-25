import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import {
  ApiError,
  assertSameOrigin,
  assertValid,
  failure,
  readJson,
} from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { clearAttempts, countAttempt, refundAttempt } from "@/lib/rate-limit";
import { createSession, SESSION_COOKIE, sessionCookie } from "@/lib/session";
import { consumeSecondFactor } from "@/lib/second-factor";
import { validateLogin } from "@/lib/validation";

// Compared when the username is unknown, so both cases take the same time.
const UNKNOWN_USER_HASH = bcrypt.hashSync(crypto.randomUUID(), 10);

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    const code = String(body.code ?? "").trim();
    assertValid(validateLogin({ username, password }));

    const address =
      request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
      "unknown";
    const accountKey = `login|${address}|${username}`;
    const addressKey = `login|${address}`;
    const minutes = Math.max(
      await countAttempt(accountKey, 5),
      await countAttempt(addressKey, 20),
    );
    if (minutes > 0) {
      throw new ApiError(
        429,
        `Terlalu banyak percobaan masuk. Coba lagi dalam ${minutes} menit.`,
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    const matches = await bcrypt.compare(
      password,
      user?.password ?? UNKNOWN_USER_HASH,
    );
    if (!user || !matches) {
      if (user) await logActivity(username, "LOGIN_FAILED");
      throw new ApiError(401, "Username atau password salah.");
    }

    if (user.totpSecret) {
      if (!code) {
        await refundAttempt(accountKey);
        await refundAttempt(addressKey);
        return NextResponse.json({ success: true, needsCode: true });
      }
      if (!(await consumeSecondFactor(user, code))) {
        await logActivity(username, "LOGIN_FAILED");
        const message = "Kode salah atau sudah dipakai. Coba kode terbaru.";
        throw new ApiError(401, message, { code: message });
      }
    }

    await clearAttempts(accountKey);
    await refundAttempt(addressKey);
    await logActivity(username, "LOGIN");
    const response = NextResponse.json({ success: true });
    response.cookies.set(
      SESSION_COOKIE,
      createSession(user.id, user.password),
      sessionCookie,
    );
    return response;
  } catch (error) {
    return failure(error, request);
  }
}
