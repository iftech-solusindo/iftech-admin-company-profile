export interface ImageUpload {
  body: Buffer;
  type: string;
  extension: string;
}

export function detectImage(body: Buffer): ImageUpload | null {
  if (body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return { body, type: "image/jpeg", extension: "jpg" };
  }
  if (body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
    return { body, type: "image/png", extension: "png" };
  }
  if (
    body.toString("latin1", 0, 4) === "RIFF" &&
    body.toString("latin1", 8, 12) === "WEBP"
  ) {
    return { body, type: "image/webp", extension: "webp" };
  }

  const text = body.toString("utf8");
  if (/^﻿?\s*</.test(text) && /<svg[\s>]/i.test(text)) {
    return { body, type: "image/svg+xml", extension: "svg" };
  }
  return null;
}

export function isUnsafeSvg(body: Buffer): boolean {
  return /<script|<foreignObject|<!ENTITY|javascript:|[\s"'/]on[a-z]+\s*=/i.test(
    body.toString("utf8"),
  );
}
