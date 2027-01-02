import { describe, expect, it } from "vitest";
import {
  buildPageNumbers,
  buildWebsiteBhartiUrl,
  buildWhatsAppText,
  computeTotalPosts,
  deriveDisplayPostRows,
  formatDateIN,
  formatSyncStampIN,
  getDefaultAgeLimitForCategory,
  getDocumentChecklistForCategory,
  getMarathiCategoryLabel,
  getMarathiSectionLabel,
  getMarathiTagLabel,
  getOfficialDomainLabel,
  isClosingSoonUpdate,
  isExpiredUpdate,
  isSafeHttps,
  mergeExamUpdateFeeds,
  paginateItems,
  parseBhartiHashPostId,
  parseBhartiPostIdFromLocation,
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

  it("parses post rows including cadre group subheaders and computes totals", () => {
    const rows = parsePostRows("# एक्झिक्युटिव ब्रांच\nClerk | 1,200\n# टेक्निकल\nPeon | 300");
    expect(rows).toEqual([
      { isGroup: true, name: "एक्झिक्युटिव ब्रांच", count: "" },
      { name: "Clerk", count: "1,200" },
      { isGroup: true, name: "टेक्निकल", count: "" },
      { name: "Peon", count: "300" },
    ]);
    expect(rowsToTextarea(rows)).toBe("# एक्झिक्युटिव ब्रांच\nClerk | 1,200\n# टेक्निकल\nPeon | 300");
    expect(computeTotalPosts(rows, "")).toBe("1,500");
  });

  it("derives factual display post rows for auto-synced items without inventing splits", () => {
    const singlePost = deriveDisplayPostRows({
      section: "Bharti",
      category: "Defence",
      title: "इंडियन नेव्ही एसएससी ऑफिसर भरती 2027 अधिसूचना 270 पदांसाठी जारी",
      posts: "270",
      postRows: [],
    });
    expect(singlePost).toEqual([
      { name: "SSC ऑफिसर (Short Service Commission)", count: "270" },
    ]);

    const multiPost = deriveDisplayPostRows({
      section: "Bharti",
      category: "Maharashtra",
      title: "वैद्यकीय अधिकारी आणि ICTC प्रयोगशाळा तंत्रज्ञ पदांसाठी भरती अधिसूचना",
      posts: "45",
      postRows: [],
    });
    expect(multiPost).toHaveLength(2);
    expect(multiPost[0].count).toBe("जाहिरातीनुसार");
    expect(multiPost[1].count).toBe("जाहिरातीनुसार");

    expect(getOfficialDomainLabel("https://www.joinindiannavy.gov.in/test")).toBe(
      "joinindiannavy.gov.in"
    );
    expect(getDocumentChecklistForCategory("Banking").length).toBeGreaterThanOrEqual(5);
    expect(getDocumentChecklistForCategory("Defence").length).toBeGreaterThanOrEqual(5);
  });

  it("detects expired and closing-soon updates accurately", () => {
    const now = new Date("2027-01-10T12:00:00+05:30").getTime();
    expect(isExpiredUpdate({ lastDate: "2027-01-09" }, now)).toBe(true);
    expect(isExpiredUpdate({ lastDate: "2027-01-12" }, now)).toBe(false);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-15" }, 7, now)).toBe(true);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-25" }, 7, now)).toBe(false);
    expect(isClosingSoonUpdate({ lastDate: "2027-01-05" }, 7, now)).toBe(false);
  });

  it("builds formatted WhatsApp summary message with website link instead of external link", () => {
    const site = "https://darksalmon-hare-97.hostingersite.com/";
    const singleMsg = buildWhatsAppText(
      [],
      {
        id: "auto-mh-101",
        title: "MPSC Test",
        posts: "500",
        ageLimit: "18 ते 38 वर्षे",
        lastDate: "2027-02-10",
        officialUrl: "https://mpsc.gov.in",
      },
      site
    );
    expect(singleMsg).toContain("MPSC Test");
    expect(singleMsg).toContain("वयाची अट: 18 ते 38 वर्षे");
    expect(singleMsg).toContain("10/02/2027");
    expect(singleMsg).toContain(
      "https://darksalmon-hare-97.hostingersite.com/?bharti=auto-mh-101"
    );
    expect(singleMsg).not.toContain("https://mpsc.gov.in");

    const listMsg = buildWhatsAppText(
      [
        {
          id: "auto-mh-202",
          title: "Nagpur Lab Tech Bharti",
          lastDate: "2027-01-08",
          officialUrl: "https://nagpur.gov.in/notice.pdf",
        },
      ],
      null,
      site
    );
    expect(listMsg).toContain(
      "https://darksalmon-hare-97.hostingersite.com/?bharti=auto-mh-202"
    );
    expect(listMsg).toContain(
      "https://darksalmon-hare-97.hostingersite.com/?view=bharti"
    );
    expect(listMsg).not.toContain("nagpur.gov.in");

    expect(buildWebsiteBhartiUrl(site, "post 1")).toBe(
      "https://darksalmon-hare-97.hostingersite.com/?bharti=post%201"
    );
    expect(buildWebsiteBhartiUrl(site)).toBe(
      "https://darksalmon-hare-97.hostingersite.com/?view=bharti"
    );
    expect(parseBhartiPostIdFromLocation("", "?bharti=auto-mh-101")).toBe(
      "auto-mh-101"
    );
    expect(parseBhartiPostIdFromLocation("#home/bharti/auto-mh-202", "")).toBe(
      "auto-mh-202"
    );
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

  it("paginates jahirat lists strictly to 10 items per page with safe clamping", () => {
    const sample = Array.from({ length: 25 }, (_, i) => ({ id: `post-${i + 1}` }));
    const p1 = paginateItems(sample, 1, 10);
    expect(p1.page).toBe(1);
    expect(p1.totalPages).toBe(3);
    expect(p1.startIndex).toBe(1);
    expect(p1.endIndex).toBe(10);
    expect(p1.hasPrev).toBe(false);
    expect(p1.hasNext).toBe(true);
    expect(p1.items).toHaveLength(10);
    expect(p1.items[0].id).toBe("post-1");

    const p2 = paginateItems(sample, 2, 10);
    expect(p2.startIndex).toBe(11);
    expect(p2.endIndex).toBe(20);
    expect(p2.hasPrev).toBe(true);
    expect(p2.hasNext).toBe(true);
    expect(p2.items[0].id).toBe("post-11");

    const p3 = paginateItems(sample, 99, 10);
    expect(p3.page).toBe(3);
    expect(p3.items).toHaveLength(5);
    expect(p3.hasNext).toBe(false);

    expect(buildPageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPageNumbers(5, 10)).toEqual([1, "...", 4, 5, 6, "...", 10]);
  });
});
