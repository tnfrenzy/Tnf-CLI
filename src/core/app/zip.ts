/**
 * Minimal ZIP writer (5.5 "Tải tất cả"): deflate entries via node:zlib, CRC-32 via zlib.crc32 (Node ≥ 22.2).
 * No external dependency, no streaming — artifacts are small text files. Not for use beyond a few MB.
 */
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

export interface ZipEntry {
  /** Path inside the archive, `/`-separated. */
  name: string;
  data: Buffer;
  /** Unix ms. */
  mtime?: number;
}

function dosDateTime(ms: number): { date: number; time: number } {
  const d = new Date(ms);
  const year = Math.max(1980, d.getFullYear());
  const date = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  return { date, time };
}

export function buildZip(entries: ZipEntry[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const crc = crc32(e.data);
    const deflated = deflateRawSync(e.data);
    const stored = deflated.length >= e.data.length;
    const body = stored ? e.data : deflated;
    const method = stored ? 0 : 8;
    const { date, time } = dosDateTime(e.mtime ?? Date.now());
    const flags = 0x0800; // UTF-8 names

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(e.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(e.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30); // extra
    central.writeUInt16LE(0, 32); // comment
    central.writeUInt16LE(0, 34); // disk
    central.writeUInt16LE(0, 36); // internal attrs
    central.writeUInt32LE(0, 38); // external attrs
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + body.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, ...centrals, end]);
}

export interface ReadZipLimits {
  /** Max declared and actual uncompressed size of one entry. Default 4 GiB - 1. */
  maxEntryBytes?: number;
  /** Max sum of uncompressed sizes. Default 8 GiB. */
  maxTotalBytes?: number;
  /** Max number of entries. Default 10000. */
  maxEntries?: number;
}

const DEFAULT_MAX_ENTRY_BYTES = 4 * 1024 ** 3 - 1;
const DEFAULT_MAX_TOTAL_BYTES = 8 * 1024 ** 3;
const DEFAULT_MAX_ENTRIES = 10000;

function assertSafeName(name: string): void {
  if (
    name.length === 0 ||
    name.includes("\0") ||
    name.startsWith("/") ||
    name.startsWith("\\") ||
    /^[A-Za-z]:/.test(name) ||
    name.split(/[\\/]/).some((seg) => seg === ".." || seg === ".")
  ) {
    throw new Error(`zip: unsafe entry name: ${JSON.stringify(name)}`);
  }
}

/** Read an archive made by buildZip (methods 0 and 8, no zip64). Throws on corruption, unsafe names or limits. */
export function readZip(buf: Buffer, limits: ReadZipLimits = {}): ZipEntry[] {
  const maxEntryBytes = limits.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES;
  const maxTotalBytes = limits.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES;
  const maxEntries = limits.maxEntries ?? DEFAULT_MAX_ENTRIES;

  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("zip: end of central directory not found");
  const count = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (count > maxEntries) throw new Error(`zip: too many entries (${count} > ${maxEntries})`);
  if (cdOffset + cdSize > eocd) throw new Error("zip: central directory out of range");

  const out: ZipEntry[] = [];
  let total = 0;
  let pos = cdOffset;
  for (let n = 0; n < count; n++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error("zip: bad central directory entry");
    }
    const flags = buf.readUInt16LE(pos + 8);
    const method = buf.readUInt16LE(pos + 10);
    const crc = buf.readUInt32LE(pos + 16);
    const compSize = buf.readUInt32LE(pos + 20);
    const size = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.toString("utf8", pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    assertSafeName(name);
    if (flags & 1) throw new Error(`zip: encrypted entry not supported: ${name}`);
    if (size > maxEntryBytes) throw new Error(`zip: entry too large: ${name} (${size} > ${maxEntryBytes})`);
    total += size;
    if (total > maxTotalBytes) throw new Error(`zip: total size exceeds ${maxTotalBytes}`);

    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error(`zip: bad local header: ${name}`);
    }
    const start = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    if (start + compSize > buf.length) throw new Error(`zip: truncated entry: ${name}`);
    const body = buf.subarray(start, start + compSize);

    let data: Buffer;
    if (method === 0) {
      data = Buffer.from(body);
    } else if (method === 8) {
      try {
        // maxOutputLength bounds allocation to the declared size; a lying header makes inflate throw.
        data = inflateRawSync(body, { maxOutputLength: Math.max(1, size) });
      } catch (err) {
        throw new Error(`zip: cannot inflate ${name}: ${(err as Error).message}`);
      }
    } else {
      throw new Error(`zip: unsupported method ${method}: ${name}`);
    }
    if (data.length !== size || data.length > maxEntryBytes) throw new Error(`zip: size mismatch: ${name}`);
    if (crc32(data) !== crc) throw new Error(`zip: CRC mismatch: ${name}`);

    out.push({ name, data });
  }
  return out;
}
