export interface ZipEntry {
  name: string;
  read: () => Promise<Blob>;
}

/**
 * Lists the files in a ZIP. Each one is only read when asked for, so a large
 * backup does not have to fit in memory. Throws when it is not a ZIP file.
 */
export async function readZip(archive: Blob): Promise<ZipEntry[]> {
  // The last record tells where the index is. A comment may follow it.
  const tail = await view(archive, Math.max(0, archive.size - 65_557));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("Not a ZIP file");

  const count = tail.getUint16(end + 10, true);
  const start = tail.getUint32(end + 16, true);
  const index = await view(
    archive,
    start,
    start + tail.getUint32(end + 12, true),
  );

  const entries: ZipEntry[] = [];
  let at = 0;
  for (let entry = 0; entry < count; entry += 1) {
    if (index.getUint32(at, true) !== 0x02014b50) {
      throw new Error("Damaged ZIP file");
    }
    const method = index.getUint16(at + 10, true);
    const packedSize = index.getUint32(at + 20, true);
    const nameSize = index.getUint16(at + 28, true);
    const offset = index.getUint32(at + 42, true);
    entries.push({
      name: new TextDecoder().decode(
        new Uint8Array(index.buffer, at + 46, nameSize),
      ),
      read: () => readEntry(archive, offset, packedSize, method),
    });
    at +=
      46 +
      nameSize +
      index.getUint16(at + 30, true) +
      index.getUint16(at + 32, true);
  }
  return entries;
}

async function readEntry(
  archive: Blob,
  offset: number,
  packedSize: number,
  method: number,
): Promise<Blob> {
  const header = await view(archive, offset, offset + 30);
  const start =
    offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const data = archive.slice(start, start + packedSize);

  // Our own files are not compressed, but a repacked archive usually is.
  if (method === 0) return data;
  if (method !== 8) throw new Error(`Unknown ZIP method ${method}`);
  return new Response(
    data.stream().pipeThrough(new DecompressionStream("deflate-raw")),
  ).blob();
}

async function view(blob: Blob, start: number, end?: number) {
  return new DataView(await blob.slice(start, end).arrayBuffer());
}
