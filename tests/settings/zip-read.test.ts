import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildZip, readZip } from "../../src/core/app/zip.js";

const b = (s: string) => Buffer.from(s, "utf8");
const centralOffset = (zip: Buffer) => zip.readUInt32LE(zip.length - 22 + 16);

describe("readZip", () => {
  it("round-trips buildZip entries (deflate and stored)", () => {
    const rnd = randomBytes(2000); // incompressible -> method 0
    const zip = buildZip([
      { name: "a.txt", data: b("hello ".repeat(500)) },
      { name: "projects/p/queue.json", data: b("{}") },
      { name: "empty.bin", data: Buffer.alloc(0) },
      { name: "rnd.bin", data: rnd },
    ]);
    const out = readZip(zip);
    expect(out.map((e) => e.name)).toEqual(["a.txt", "projects/p/queue.json", "empty.bin", "rnd.bin"]);
    expect(out[0].data.toString()).toBe("hello ".repeat(500));
    expect(out[2].data.length).toBe(0);
    expect(out[3].data.equals(rnd)).toBe(true);
  });

  it("rejects a wrong CRC", () => {
    const zip = buildZip([{ name: "a.txt", data: b("hello hello hello hello") }]);
    zip.writeUInt32LE(0xdeadbeef, centralOffset(zip) + 16);
    expect(() => readZip(zip)).toThrow(/CRC/);
  });

  it("rejects corrupted compressed data", () => {
    const zip = buildZip([{ name: "a.txt", data: b("hello ".repeat(500)) }]);
    zip[30 + 5 + 3] ^= 0xff;
    expect(() => readZip(zip)).toThrow();
  });

  it("rejects malicious names", () => {
    for (const name of ["../x", "a/../x", "a\\..\\x", "/etc/passwd", "\\win", "C:/x", "c:x"]) {
      expect(() => readZip(buildZip([{ name, data: b("x") }])), name).toThrow(/unsafe/);
    }
  });

  it("rejects garbage input", () => {
    expect(() => readZip(b("not a zip"))).toThrow(/central directory/);
  });

  it("enforces maxEntryBytes, maxTotalBytes and maxEntries from declared sizes", () => {
    const zip = buildZip([
      { name: "a", data: Buffer.alloc(1000, 1) },
      { name: "b", data: Buffer.alloc(1000, 2) },
    ]);
    expect(readZip(zip, { maxEntryBytes: 1000, maxTotalBytes: 2000, maxEntries: 2 })).toHaveLength(2);
    expect(() => readZip(zip, { maxEntryBytes: 999 })).toThrow(/too large/);
    expect(() => readZip(zip, { maxTotalBytes: 1999 })).toThrow(/total/);
    expect(() => readZip(zip, { maxEntries: 1 })).toThrow(/too many/);
  });

  it("stops a zip bomb whose header lies about the size", () => {
    const zip = buildZip([{ name: "bomb", data: Buffer.alloc(5 * 1024 * 1024) }]);
    const cd = centralOffset(zip);
    zip.writeUInt32LE(100, cd + 24); // declared size 100, real 5 MiB
    expect(() => readZip(zip, { maxEntryBytes: 1000 })).toThrow(/inflate|mismatch/);
  });

  it("reads a valid ~50 MB entry with default limits", () => {
    const big = Buffer.alloc(50 * 1024 * 1024);
    for (let i = 0; i < big.length; i += 4096) big[i] = i >> 12;
    const out = readZip(buildZip([{ name: "controller.db", data: big }]));
    expect(out[0].data.length).toBe(big.length);
    expect(out[0].data.equals(big)).toBe(true);
  });
});
