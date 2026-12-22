import { describe, expect, it } from "vitest";
import { recordsToSheet } from "@/lib/exportExcel";
import { normalizeRecord } from "@/lib/normalize";
import { buildXlsx, columnName, crc32, excelSerial } from "@/lib/xlsx";

const decode = (b: Uint8Array) => new TextDecoder().decode(b);

describe("xlsx", () => {
  it("基本換算", () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
    expect(excelSerial(new Date(2026, 0, 1, 12, 0))).toBe(46023.5);
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("產生 ZIP，數字與日期為數值，公式樣式的文字不會被執行，特殊字元會跳脫", () => {
    const text = decode(buildXlsx("記錄", [{ header: "欄", width: 10 }], [["=1+1"], ["<a> & \x01b"], [2.5], [new Date(2026, 0, 1)]]));
    expect(text.startsWith("PK")).toBe(true);
    expect(text).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
    expect(text).toContain("&lt;a&gt; &amp; b");
    expect(text).toContain('<c r="A4"><v>2.5</v></c>');
    expect(text).toContain("<v>46023</v>");
    expect(text).not.toContain("<f>");
  });

  it("紀錄依時間由新到舊，欄位數與標題一致", () => {
    const { columns, rows } = recordsToSheet([
      normalizeRecord({ timestamp: 1000, duration: 1.23456 })!,
      normalizeRecord({ timestamp: 2000, kind: "partner", partners: ["小明", "小華"], orgasms: 0 })!,
    ]);
    expect(rows.every((r) => r.length === columns.length)).toBe(true);
    expect(rows[0].slice(1, 5)).toEqual(["親熱", null, 0, "小明、小華"]);
    expect(rows[1][2]).toBe(1.23);
  });
});
