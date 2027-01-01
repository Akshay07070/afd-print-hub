import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "../src/utils/csvExport";

describe("csvExport", () => {
  it("neutralizes spreadsheet formula prefixes", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("-45")).toBe("'-45");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("builds valid CRLF CSV output", () => {
    const out = buildCsv(["Name", "Amount"], [["Amit", 20], ["=bad", 5]]);
    expect(out).toBe("Name,Amount\r\nAmit,20\r\n'=bad,5");
  });
});
