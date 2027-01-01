import { describe, expect, it } from "vitest";
import {
  calculateBatchPrintTotal,
  calculateFilePrintAmount,
  getBillableSheets,
  parsePageRange,
} from "../src/utils/billing";

describe("billing helpers", () => {
  it("parses blank or 'all' page range to full page list", () => {
    expect(parsePageRange("", 4)).toEqual({
      valid: true,
      pages: [1, 2, 3, 4],
      count: 4,
    });
    expect(parsePageRange("all", 3).count).toBe(3);
  });

  it("parses mixed ranges and deduplicates pages", () => {
    expect(parsePageRange("1-3, 2, 5", 6)).toEqual({
      valid: true,
      pages: [1, 2, 3, 5],
      count: 4,
    });
  });

  it("rejects out-of-range and malformed page ranges", () => {
    expect(parsePageRange("1-8", 5).valid).toBe(false);
    expect(parsePageRange("4-2", 5).valid).toBe(false);
    expect(parsePageRange("abc", 5).valid).toBe(false);
  });

  it("calculates single vs double side sheets correctly", () => {
    expect(getBillableSheets(5, "single")).toBe(5);
    expect(getBillableSheets(5, "double")).toBe(3);
    expect(getBillableSheets(4, "double")).toBe(2);
  });

  it("calculates per-file print amounts with color and paper size multipliers", () => {
    expect(
      calculateFilePrintAmount({
        pages: 2,
        copies: 3,
        colorMode: "bw",
        sideMode: "single",
        paperSize: "A4",
        bwRate: 2,
        colorRate: 10,
      })
    ).toBe(12);

    expect(
      calculateFilePrintAmount({
        pages: 2,
        copies: 3,
        colorMode: "bw",
        sideMode: "double",
        paperSize: "A4",
        bwRate: 2,
        colorRate: 10,
      })
    ).toBe(6);

    expect(
      calculateFilePrintAmount({
        pages: 2,
        copies: 1,
        colorMode: "color",
        sideMode: "single",
        paperSize: "A3",
        bwRate: 2,
        colorRate: 10,
      })
    ).toBe(40);
  });

  it("sums multi-file batches without double-charging", () => {
    const file1 = calculateFilePrintAmount({ pages: 3, copies: 1, bwRate: 2 });
    const file2 = calculateFilePrintAmount({ pages: 3, copies: 1, bwRate: 2 });
    expect(calculateBatchPrintTotal([{ amount: file1 }, { amount: file2 }])).toBe(
      12
    );
  });
});
