const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value;
});

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Streams an uncompressed ZIP file, one entry in memory at a time.
 * shortcut: no ZIP64, so the archive must stay under 4 GB and 65535 files.
 */
export async function* zip(
  entries: AsyncIterable<{ name: string; data: Buffer }>,
): AsyncGenerator<Buffer> {
  const directory: Buffer[] = [];
  let offset = 0;

  for await (const { name, data } of entries) {
    const path = Buffer.from(name, "utf8");
    // Shared by the local header and the central directory.
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0); // version needed
    info.writeUInt16LE(0x0800, 2); // names are UTF-8
    info.writeUInt16LE(0x21, 8); // 1 January 1980, no real date kept
    info.writeUInt32LE(crc32(data), 10);
    info.writeUInt32LE(data.length, 14);
    info.writeUInt32LE(data.length, 18);
    info.writeUInt16LE(path.length, 22);

    const local = Buffer.concat([Buffer.from("PK\x03\x04"), info, path]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    directory.push(
      Buffer.concat([
        Buffer.from("PK\x01\x02\x14\x00", "latin1"),
        info,
        tail,
        path,
      ]),
    );
    offset += local.length + data.length;
    yield local;
    yield data;
  }

  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(directory.length, 8);
  end.writeUInt16LE(directory.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  yield index;
  yield end;
}
