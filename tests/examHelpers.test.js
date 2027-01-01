import { describe, expect, it } from "vitest";
import {
  buildWhatsAppText,
  computeTotalPosts,
  formatDateIN,
  formatSyncStampIN,
  getDefaultAgeLimitForCategory,
  getMarathiCategoryLabel,
  getMarathiSectionLabel,
  getMarathiTagLabel,
  isClosingSoonUpdate,
  isExpiredUpdate,
  isSafeHttps,
  mergeExamUpdateFeeds,
  parseBhartiHashPostId,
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

  it("builds formatted WhatsApp summary message including age limit", () => {
    const msg = buildWhatsAppText([], {
      title: "MPSC Test",
      posts: "500",
      ageLimit: "18 ते 38 वर्षे",
      lastDate: "2027-02-10",
      officialUrl: "https://mpsc.gov.in",
    });
    expect(msg).toContain("MPSC Test");
    expect(msg).toContain("वयाची अट: 18 ते 38 वर्षे");
    expect(msg).toContain("10/02/2027");
    expect(msg).toContain("https://mpsc.gov.in");
  });

  it("maps status tags, section keys, categories, and default age limits to Marathi", () => {
    expect(getMarathiTagLabel("Active")).toBe("अर्ज सुरू");
    expect(getMarathiTagLabel("Closing Soon")).toBe("लवकरच बंद");
    expect(getMarathiTagLabel("Last Day")).toBe("आज शेवटची तारीख");
    expect(getMarathiSectionLabel("Bharti")).toBe("भरती जाहिरात");
    expect(getMarathiSectionLabel("HallTicket")).toBe("प्रवेशपत्र / वेळापत्रक");
    expect(getMarathiSectionLabel("Result")).toBe("निकाल / निवड यादी");
    expect(getMarathiCategoryLabel("Central")).toBe("केंद्र शासन");
    expect(getMarathiCategoryLabel("Banking")).toBe("बँकिंग");
    expect(getMarathiCategoryLabel("Defence")).toBe("आर्मी / अग्निवीर");
    expect(getMarathiCategoryLabel("Railway")).toBe("रेल्वे (RRB)");
    expect(getDefaultAgeLimitForCategory("Defence")).toContain("17.5");
    expect(getDefaultAgeLimitForCategory("Banking")).toContain("20 ते 28/30");
  });

  it("merges cloud, live, and daily snapshot feeds without duplicates and respects hidden IDs", () => {
    const now = new Date("2027-01-01T12:00:00+05:30").getTime();
    const merged = mergeExamUpdateFeeds({
      cloudItems: [
        {
          id: "upd-manual-1",
          title: "Manual MPSC Special Notice",
          category: "Maharashtra",
          autoSynced: false,
          lastDate: "2027-01-20",
          createdAt: 100,
        },
      ],
      liveItems: [
        {
          id: "auto-mh-1",
          title: "Nagpur Lab Tech Bharti",
          category: "Maharashtra",
          subCategory: "District",
          autoSynced: true,
          lastDate: "2027-01-08",
          createdAt: 200,
        },
      ],
      snapshotItems: [
        {
          id: "auto-mh-1",
          title: "Nagpur Lab Tech Bharti",
          category: "Maharashtra",
          autoSynced: true,
          createdAt: 150,
        },
        {
          id: "auto-mh-hidden",
          title: "Hidden Item",
          category: "Maharashtra",
          autoSynced: true,
          createdAt: 300,
        },
      ],
      hiddenIds: new Set(["auto-mh-hidden"]),
      nowMs: now,
    });

    expect(merged.map((x) => x.id)).toEqual(["upd-manual-1", "auto-mh-1"]);
  });

  it("formats IST sync timestamps cleanly", () => {
    const stamp = formatSyncStampIN("2027-01-01T01:00:00.000Z");
    expect(stamp).toContain("01/01/2027");
  });

  it("extracts bharti post IDs from dedicated next-page hashes", () => {
    expect(parseBhartiHashPostId("#home/bharti/auto-mh-dist-123")).toBe(
      "auto-mh-dist-123"
    );
    expect(parseBhartiHashPostId("#tools/bharti/upd%20456")).toBe("upd 456");
    expect(parseBhartiHashPostId("#home")).toBe("");
    expect(parseBhartiHashPostId("#tools/photoSign")).toBe("");
  });
});
