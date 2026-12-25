import assert from "node:assert/strict";
import test from "node:test";
import { detectImage, isUnsafeSvg } from "./image";
import { createSession, passwordMark, readSession } from "./session";
import { toCsv } from "./csv";
import { readZip } from "./unzip";
import { zip } from "./zip";
import {
  createRecoveryCodes,
  createTotpSecret,
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  isTotpSecret,
  matchTotp,
  totpCode,
} from "./totp";
import {
  blogStatus,
  slugify,
  validateAdmin,
  validateBlog,
  validateProject,
} from "./validation";

process.env.AUTH_SECRET = "a".repeat(32);

test("session tokens cannot be forged, changed, or used after expiry", (t) => {
  const token = createSession(7, "hash");
  assert.equal(readSession(token)?.id, 7);
  assert.equal(readSession(token)?.passwordMark, passwordMark("hash"));
  assert.notEqual(passwordMark("hash"), passwordMark("new hash"));

  assert.equal(readSession(undefined), null);
  assert.equal(readSession("7"), null);
  assert.equal(readSession(token.replace(/^7/, "1")), null);
  assert.equal(readSession(`${token}x`), null);

  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 13 * 3_600_000 });
  assert.equal(readSession(token), null);
});

test("two-factor codes follow RFC 6238 and work once", () => {
  // The RFC's SHA-1 test key, "12345678901234567890" in base32.
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totpCode(secret, Math.floor(59 / 30)), "287082");
  assert.equal(totpCode(secret, Math.floor(1111111109 / 30)), "081804");

  const now = 1111111109_000;
  const step = matchTotp(secret, "081804", 0, now);
  assert.equal(step, 37037036);
  assert.equal(matchTotp(secret, "081804", step!, now), null);
  assert.equal(matchTotp(secret, "081804", 0, now + 30_000), step);
  assert.equal(matchTotp(secret, "081804", 0, now + 90_000), null);
  assert.equal(isTotpSecret(createTotpSecret()), true);
});

test("two-factor secrets are encrypted, and recovery codes are hashed", () => {
  const stored = encryptSecret("SECRET");
  assert.equal(stored.includes("SECRET"), false);
  assert.equal(decryptSecret(stored), "SECRET");
  assert.equal(decryptSecret(stored.slice(4) + "AAAA"), null);

  const [code, other] = createRecoveryCodes();
  assert.match(code, /^[0-9a-f]{4}(-[0-9a-f]{4}){3}$/);
  assert.notEqual(code, other);
  assert.equal(
    hashRecoveryCode(code),
    hashRecoveryCode(code.toUpperCase().replaceAll("-", " ")),
  );
});

test("a scheduled article is not published before its time", () => {
  const at = (published: boolean, publishAt: string | null) =>
    blogStatus({ published, publishAt }, Date.parse("2026-01-02T00:00:00Z"));
  assert.equal(at(false, "2026-01-03T00:00:00Z"), "draft");
  assert.equal(at(true, null), "published");
  assert.equal(at(true, "2026-01-03T00:00:00Z"), "scheduled");
  assert.equal(at(true, "2026-01-02T00:00:00Z"), "published");
});

test("CSV cells are quoted and cannot run as formulas", () => {
  assert.equal(
    toCsv([["a;b", 'c"d', "=1+1", "+62 85"]]),
    `"a;b";"c""d";"'=1+1";"'+62 85"`,
  );
});

test("a backup archive can be read back, and nothing else passes for one", async () => {
  async function* files() {
    yield { name: "ringkasan.json", data: Buffer.from('{"versi":1}') };
    yield { name: "storage/a b/é.txt", data: Buffer.alloc(70_000, "x") };
    yield { name: "kosong.txt", data: Buffer.alloc(0) };
  }
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for await (const part of zip(files())) parts.push(new Uint8Array(part));

  const entries = await readZip(new Blob(parts));
  assert.deepEqual(
    entries.map((entry) => entry.name),
    ["ringkasan.json", "storage/a b/é.txt", "kosong.txt"],
  );
  assert.equal(await (await entries[0].read()).text(), '{"versi":1}');
  assert.equal((await entries[1].read()).size, 70_000);
  assert.equal((await entries[2].read()).size, 0);

  await assert.rejects(readZip(new Blob(["bukan zip"])));
  await assert.rejects(readZip(new Blob(parts.slice(1))));
});

test("the file content decides the image type", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
  assert.equal(detectImage(png)?.extension, "png");
  assert.equal(detectImage(Buffer.from("RIFF0000WEBP"))?.extension, "webp");
  assert.equal(detectImage(Buffer.from("<html></html>")), null);

  const svg = Buffer.from('<?xml version="1.0"?><svg fill="none"></svg>');
  assert.equal(detectImage(svg)?.extension, "svg");
  assert.equal(isUnsafeSvg(svg), false);
  assert.equal(isUnsafeSvg(Buffer.from('<svg/onload="x()">')), true);
  assert.equal(isUnsafeSvg(Buffer.from("<svg><script/></svg>")), true);
});

test("form rules", () => {
  assert.equal(slugify("  Café & Toko: Édisi 2! "), "cafe-toko-edisi-2");

  const admin = (username: string, password: string, current?: string) =>
    Object.keys(validateAdmin({ username, password }, current));
  assert.deepEqual(admin("siti", "rahasia2026x"), []);
  assert.deepEqual(admin("siti", ""), ["password"]);
  assert.deepEqual(admin("siti", "siti2026xxxx"), ["password"]);
  assert.deepEqual(admin("nama lama", "", "nama lama"), []);
  assert.deepEqual(admin("nama baru", "", "nama lama"), ["username"]);

  const blog = {
    ...{ title: "A", slug: "a", excerpt: "", content: "<p>x</p>" },
    publishAt: "",
  };
  assert.deepEqual(validateBlog(blog), {});
  assert.deepEqual(
    Object.keys(validateBlog({ ...blog, slug: "a--b", content: "<p> </p>" })),
    ["slug", "content"],
  );
  assert.deepEqual(validateBlog({ ...blog, content: '<img src="x">' }), {});
  assert.deepEqual(Object.keys(validateBlog({ ...blog, publishAt: "x" })), [
    "publishAt",
  ]);

  const project = {
    ...{ title: "A", slug: "a", type: "SOFTWARE", year: "", link: "" },
    ...{ client: "", clientLocation: "", category: "" },
    ...{ projectDetails: "", ourResponsibility: "" },
    ...{ devices: [], responsibilities: [], technologies: [] },
  };
  assert.deepEqual(validateProject(project), {});
  assert.deepEqual(
    Object.keys(
      validateProject({
        ...project,
        year: "1899",
        type: "toString",
        link: "javascript:alert(1)",
      }),
    ),
    ["year", "type", "link"],
  );
});
