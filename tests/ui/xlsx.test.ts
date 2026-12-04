import { describe, expect, it } from "vitest";
import { crc32 } from "node:zlib";
import { buildXlsx, colLetter, sheetName, xlsxFileName, xmlText } from "../../ui/src/lib/xlsx";

/** Reads the "stored" zip entries back (central directory), verifying each CRC. */
function readZip(bytes: Uint8Array): Record<string, string> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = bytes.length - 22;
  while (eocd >= 0 && dv.getUint32(eocd, true) !== 0x06054b50) eocd--;
  expect(eocd).toBeGreaterThan(0);
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    expect(dv.getUint32(p, true)).toBe(0x02014b50);
    const crc = dv.getUint32(p + 16, true);
    const size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    expect(dv.getUint32(local, true)).toBe(0x04034b50);
    const dataStart = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const data = bytes.subarray(dataStart, dataStart + size);
    expect(crc32(data), name).toBe(crc);
    out[name] = new TextDecoder().decode(data);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

describe("xlsx writer", () => {
  it("produces a valid package with the required parts and sheets", () => {
    const files = readZip(buildXlsx([{ name: "Search Console", columns: ["Từ khóa", "Hiển thị"], rows: [["thang máy", "1625"], ["a & b <c>", "-"]] }, { name: "Đối thủ", columns: ["x"], rows: [] }]));
    expect(Object.keys(files).sort()).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]);
    expect(files["xl/workbook.xml"]).toContain('name="Search Console"');
    expect(files["xl/workbook.xml"]).toContain('name="Đối thủ"');
    const s1 = files["xl/worksheets/sheet1.xml"]!;
    expect(s1).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(s1).toContain("<v>1625</v>");
    expect(s1).toContain("a &amp; b &lt;c&gt;");
    expect(s1).not.toContain("a & b");
  });

  it("keeps leading-zero and non-numeric text as text, numbers as numbers", () => {
    const s = readZip(buildXlsx([{ name: "S", columns: ["c"], rows: [["007"], ["60.9"], ["-5"], ["1e5"], ["12abc"]] }]))["xl/worksheets/sheet1.xml"]!;
    expect(s).toContain("<v>60.9</v>");
    expect(s).toContain("<v>-5</v>");
    expect(s).toContain('<t xml:space="preserve">007</t>');
    expect(s).toContain('<t xml:space="preserve">1e5</t>');
    expect(s).toContain('<t xml:space="preserve">12abc</t>');
  });

  it("drops control characters and pads or cuts rows to the header width", () => {
    const s = readZip(buildXlsx([{ name: "S", columns: ["a", "b"], rows: [["x\u0001y"], ["1", "2", "extra"]] }]))["xl/worksheets/sheet1.xml"]!;
    expect(s).toContain("xy");
    expect(s).not.toContain("\u0001");
    expect(s).not.toContain("extra");
    expect(s).toContain('<c r="B2" t="inlineStr"><is><t xml:space="preserve"></t></is></c>');
  });

  it("requires a sheet; helpers behave", () => {
    expect(() => buildXlsx([])).toThrow();
    expect(colLetter(0)).toBe("A");
    expect(colLetter(25)).toBe("Z");
    expect(colLetter(26)).toBe("AA");
    expect(colLetter(701)).toBe("ZZ");
    expect(xmlText('a"b&c')).toBe("a&quot;b&amp;c");
    expect(sheetName("a/b:c*d?[e]\\f")).toBe("a b c d e f");
    expect(sheetName("x".repeat(40)).length).toBe(31);
    expect(sheetName("Data", ["data"])).toBe("Data 2");
    expect(xlsxFileName("a:b/c d", new Date(2026, 10, 30))).toBe("a-b-c-d-20261130.xlsx");
  });

  it("handles a thousand rows", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => [`kw ${i}`, String(i), "https://x.vn/" + i]);
    const files = readZip(buildXlsx([{ name: "S", columns: ["k", "n", "u"], rows }]));
    expect(files["xl/worksheets/sheet1.xml"]!.match(/<row /g)?.length).toBe(1001);
  });
});
