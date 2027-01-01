import { describe, expect, it } from "vitest";
import {
  buildWhatsAppText,
  computeTotalPosts,
  formatDateIN,
  isClosingSoonUpdate,
  isExpiredUpdate,
  isSafeHttps,
  parsePostRows,
  rowsToTextarea,
} from "../src/utils/examHelpers";

describe("examHelpers", () => {
  it("formats ISO dates as DD/MM/YYYY", () => {
    expect(formatDateIN("2027-02-10")).toBe("10/02/2027");
    expect(formatDateIN("")).toBe("-");
  });

  it("validates only safe https URLs", () => {
    expect(isSafeHttps("https://mpsc.gov.in")).toBe(true);
    expect(isSafeHttps("http://mpsc.gov.in")).toBe(false);
    expect(isSafeHttps("javascript:alert(1)")).toBe(false);
  });

  it("parses post rows and computes totals", () => {
    const rows = parsePostRows("Clerk | 1,200\nPeon | 300");
    expect(rows).toEqual([
      { name: "Clerk", count: "1,200" },
      { name: "Peon", count: "300" },
    ]);
    expect(rowsToTextarea(rows)).toBe("Clerk | 1,200\nPeon | 300");
    expect(computeTotalPosts(rows, "")).toBe("1,500");
  });

  it("detects expired and closing-soon updates accurately", () => {
    const now = new Date("2027-01-10T12:00:00+05:30").getTime();
    expect(isExpiredUpdate({ lastDate: "2027-01-09" }, now)).toBe(true);
    expect(isExpiredUpdate({ lastDate: "2027-01-12" }, now)).toBe(false);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-15" }, 7, now)).toBe(true);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-25" }, 7, now)).toBe(false);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-05" }, 7, now)).toBe(false);
  });

  it("builds formatted WhatsApp summary message", () => {
    const msg = buildWhatsAppText([], {
      title: "MPSC Test",
      posts: "500",
      lastDate: "2027-02-10",
      officialUrl: "https://mpsc.gov.in",
    });
    expect(msg).toContain("MPSC Test");
    expect(msg).toContain("10/02/2027");
    expect(msg).toContain("https://mpsc.gov.in");
  });
});
