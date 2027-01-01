import { describe, expect, it } from "vitest";
import {
  computeStatusTag,
  decodeHtmlEntities,
  detectSection,
  extractAdvtNo,
  extractApplyUrlFromText,
  extractPostCount,
  fallbackTranslateToMarathi,
  inferAgeLimitMarathi,
  inferQualificationMarathi,
  isFreshEnough,
  isMostlyMarathi,
  isRelevantOfficialNotice,
  isRelevantRssAlert,
  makeDeterministicId,
  mapOfficialPortalForAlert,
  mergeAndDeduplicateUpdates,
  parseGoogleNewsRss,
  parseIndianDateToIso,
  parseMahadiscomHtml,
  parseMahagencoHtml,
  parseMmrdaHtml,
  parseS3WaasHtml,
  translateRecordsToMarathi,
} from "../lib/maharashtraBhartiFetcher";

const FIXED_NOW = new Date("2027-01-01T12:00:00+05:30").getTime();

describe("maharashtraBhartiFetcher helpers", () => {
  it("decodes HTML entities including decimal and hex codes", () => {
    expect(decodeHtmlEntities("MPSC &#8211; Group B &amp; C &#x2014; 2027")).toBe(
      "MPSC – Group B & C — 2027"
    );
  });

  it("parses Indian and RSS date formats into ISO YYYY-MM-DD", () => {
    expect(parseIndianDateToIso("05/01/2027")).toBe("2027-01-05");
    expect(parseIndianDateToIso("18-12-2026")).toBe("2026-12-18");
    expect(parseIndianDateToIso("December 18, 2026")).toBe("2026-12-18");
    expect(parseIndianDateToIso("30-Jan-2027")).toBe("2027-01-30");
    expect(parseIndianDateToIso("Wed, 30 Dec 2026 12:23:15 GMT")).toBe("2026-12-30");
  });

  it("classifies Bharti, HallTicket, and Result sections accurately", () => {
    expect(detectSection("MPSC State Service Recruitment 2027 Advertisement")).toBe("Bharti");
    expect(detectSection("108th Professional Examination to be held on 30-Jan-2027")).toBe(
      "HallTicket"
    );
    expect(detectSection("MPSC Group C Admit Card / Hall Ticket Out")).toBe("HallTicket");
    expect(detectSection("Final Selection and Waiting List for Medical Officer")).toBe("Result");
    expect(detectSection("Result of 113th Proficiency Exam for Accounts Cadre")).toBe("Result");
  });

  it("extracts advt numbers, vacancy counts, and apply URLs", () => {
    expect(extractAdvtNo("MSEBHCL ADVT. NO. 12/2026 : Director Post")).toBe("12/2026");
    expect(extractPostCount("MAHATRANSCO Recruitment for 355 Posts")).toBe("355");
    expect(extractPostCount("MSRTC मध्ये 12 हजार चालक भरती")).toBe("12,000+");
    expect(
      extractApplyUrlFromText("Apply online at https://kotwalcsn.recruitonline.in/ before closing.")
    ).toBe("https://kotwalcsn.recruitonline.in/");
  });

  it("filters out non-recruitment notices and crime/noise RSS headlines", () => {
    expect(isRelevantOfficialNotice("Public Notice for Fair Price Shop Licenses")).toBe(false);
    expect(isRelevantOfficialNotice("Allocation of works under DPDC/SCP Scheme", "", "mahadiscom")).toBe(false);
    expect(isRelevantOfficialNotice("MSEDCL Advt. No. 04/2026 Direct Recruitment", "", "mahadiscom")).toBe(true);

    expect(isRelevantRssAlert("बनावट क्रीडा प्रमाणपत्र मिळवुन भरती झालेल्या ९ पोलीस बडतर्फ")).toBe(false);
    expect(isRelevantRssAlert("कोतवाल भरती सराव पेपर क्र. 6")).toBe(false);
    expect(isRelevantRssAlert("Over Rs 92 crore siphoned in Bank of Maharashtra cyber fraud")).toBe(false);
    expect(
      isRelevantRssAlert("MAHATRANSCO Recruitment 2027 Notification Out for 355 AE Posts")
    ).toBe(true);
  });

  it("maps Maharashtra recruitment alerts to official government portals", () => {
    expect(mapOfficialPortalForAlert("MPSC Combined Prelims 2027 Notification").officialUrl).toBe(
      "https://mpsc.gov.in"
    );
    expect(mapOfficialPortalForAlert("MAHATRANSCO AE Bharti 2027").officialUrl).toBe(
      "https://www.mahatransco.in"
    );
    expect(mapOfficialPortalForAlert("Maharashtra Police Bharti 2027").officialUrl).toBe(
      "https://www.mahapolice.gov.in/police-recruitment/"
    );
  });

  it("computes status tags and deterministic IDs", () => {
    expect(computeStatusTag("2027-01-01", "Bharti", FIXED_NOW)).toBe("Last Day");
    expect(computeStatusTag("2027-01-05", "Bharti", FIXED_NOW)).toBe("Closing Soon");
    expect(computeStatusTag("2027-02-10", "Bharti", FIXED_NOW)).toBe("Active");
    expect(computeStatusTag("2026-12-20", "Bharti", FIXED_NOW)).toBe("Expired");
    expect(makeDeterministicId("dist-nagpur", "Kotwal Bharti")).toBe(
      makeDeterministicId("dist-nagpur", "  kotwal   bharti ")
    );
  });

  it("infers post-specific Marathi age limits and qualifications", () => {
    expect(inferAgeLimitMarathi("Age limit 21 to 42 years for Officer")).toContain(
      "21 ते 42 वर्षे"
    );
    expect(inferAgeLimitMarathi("Police Patil Recruitment 2026")).toContain("25 ते 45 वर्षे");
    expect(inferAgeLimitMarathi("Revenue Servant (Kotwal) Recruitment")).toContain("18 ते 40 वर्षे");
    expect(inferAgeLimitMarathi("Maharashtra Police Bharti Constable")).toContain("18 ते 28 वर्षे");
    expect(inferAgeLimitMarathi("Zilla Parishad Contractual Medical Officer")).toContain("45–65 वर्षे");
    expect(inferQualificationMarathi("Laboratory Technician Recruitment")).toContain("DMLT");
    expect(inferQualificationMarathi("Police Patil Recruitment")).toContain("10वी");
  });

  it("detects Marathi text and translates English recruitment titles cleanly in offline fallback mode", async () => {
    expect(isMostlyMarathi("महाराष्ट्र शासन भरती जाहिरात 2027")).toBe(true);
    expect(isMostlyMarathi("Zilla Parishad Dharashiv Medical Officer Recruitment")).toBe(false);
    const fb = fallbackTranslateToMarathi(
      "Zilla Parishad Health Department Contractual Medical Officer Recruitment"
    );
    expect(fb).toContain("जिल्हा परिषद");
    expect(fb).toContain("वैद्यकीय अधिकारी");
    expect(fb).toContain("भरती");

    const translated = await translateRecordsToMarathi(
      [
        {
          id: "auto-mh-1",
          title: "Revenue Servant (Kotwal) Recruitment 2026",
          summary: "District Selection Committee Notification",
        },
      ],
      { enableNetwork: false }
    );
    expect(translated[0].originalTitle).toBe("Revenue Servant (Kotwal) Recruitment 2026");
    expect(translated[0].title).toContain("महसूल सेवक");
    expect(translated[0].title).toContain("कोतवाल");
  });
});

describe("maharashtraBhartiFetcher HTML & RSS parsers", () => {
  it("parses NIC S3WaaS district recruitment HTML table", () => {
    const html = `
      <table><tbody>
        <tr>
          <td>Revenue Servant (Kotwal) Recruitment 2026</td>
          <td><p>Apply at https://kotwalcsn.recruitonline.in/</p></td>
          <td>19/12/2026</td>
          <td>03/01/2027</td>
          <td><a href="https://cdnbbsr.s3waas.gov.in/notice.pdf">View</a></td>
        </tr>
        <tr>
          <td>Public Notice for Fair Price Shop Licenses</td>
          <td><p>Ration shop allocation</p></td>
          <td>19/12/2026</td>
          <td>31/01/2027</td>
          <td><a href="https://cdnbbsr.s3waas.gov.in/ration.pdf">View</a></td>
        </tr>
      </tbody></table>
    `;
    const rows = parseS3WaasHtml(
      html,
      {
        id: "dist-sambhajinagar",
        name: "छ. संभाजीनगर जिल्हा",
        subCategory: "District",
        location: "छ. संभाजीनगर, महाराष्ट्र",
        url: "https://chhatrapatisambhajinagar.maharashtra.gov.in/en/notice_category/recruitment/",
        officialUrl:
          "https://chhatrapatisambhajinagar.maharashtra.gov.in/en/notice_category/recruitment/",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe("Revenue Servant (Kotwal) Recruitment 2026");
    expect(rows[0].startDate).toBe("2026-12-19");
    expect(rows[0].lastDate).toBe("2027-01-03");
    expect(rows[0].pdfUrl).toBe("https://cdnbbsr.s3waas.gov.in/notice.pdf");
    expect(rows[0].applyUrl).toBe("https://kotwalcsn.recruitonline.in/");
    expect(rows[0].ageLimit).toContain("18 ते 40 वर्षे");
    expect(rows[0].tag).toBe("Closing Soon");
    expect(rows[0].category).toBe("Maharashtra");
  });

  it("parses Mahadiscom career table and ignores work tenders", () => {
    const html = `
      <table class="myplugin-post-table"><tbody>
        <tr>
          <td><a href="https://www.mahadiscom.in/en/allocation-of-works/">Allocation of works under DPDC/SCP Scheme</a></td>
          <td>December 18, 2026</td>
        </tr>
        <tr>
          <td><a href="https://www.mahadiscom.in/en/result-proficiency-exam/">Result of 113th Proficiency Exam for Accounts Cadre</a></td>
          <td>December 17, 2026</td>
        </tr>
      </tbody></table>
    `;
    const rows = parseMahadiscomHtml(
      html,
      {
        id: "mahadiscom",
        name: "महावितरण (MSEDCL)",
        subCategory: "StatePSU",
        location: "महाराष्ट्र",
        url: "https://www.mahadiscom.in/en/recruitment-career-options/",
        officialUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].section).toBe("Result");
    expect(rows[0].postDate).toBe("2026-12-17");
  });

  it("parses MAHAGENCO career advertisement cards with relative PDF URLs", () => {
    const html = `
      <div class="row">
        <span class="item fw-500">MSEBHCL ADVT. NO. 12/2026 : ADVERTISEMENT FOR EXECUTIVE DIRECTOR</span>
        <a href="/uploade/MSEBHCL_Advt_12_2026_2026113017573011.pdf">Download</a>
      </div>
    `;
    const rows = parseMahagencoHtml(
      html,
      {
        id: "mahagenco",
        name: "महानिर्मिती (MAHAGENCO)",
        subCategory: "StatePSU",
        location: "महाराष्ट्र",
        url: "https://www.mahagenco.in/career-advertisement",
        officialUrl: "https://www.mahagenco.in/career-advertisement",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].advtNo).toBe("12/2026");
    expect(rows[0].postDate).toBe("2026-11-30");
    expect(rows[0].pdfUrl).toBe(
      "https://www.mahagenco.in/uploade/MSEBHCL_Advt_12_2026_2026113017573011.pdf"
    );
  });

  it("parses MMRDA recruitment table", () => {
    const html = `
      <tbody><tr>
        <td>1</td>
        <td>MMMOCL Recruitment : Appointment for Chief Security Officer</td>
        <td><a href="/sites/default/files/2026-10/cso-advt.pdf">PDF</a></td>
      </tr></tbody>
    `;
    const rows = parseMmrdaHtml(
      html,
      {
        id: "mmrda",
        name: "MMRDA मुंबई",
        subCategory: "StatePSU",
        location: "मुंबई, महाराष्ट्र",
        url: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
        officialUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].pdfUrl).toBe("https://mmrda.maharashtra.gov.in/sites/default/files/2026-10/cso-advt.pdf");
  });

  it("parses Google News RSS and collapses near-duplicate Maharashtra agency alerts", () => {
    const xml = `
      <rss><channel>
        <item>
          <title>MSRTC Recruitment 2027: एसटी महामंडळात 12 हजार चालक भरती - Navarashtra</title>
          <link>https://news.google.com/rss/articles/1</link>
          <pubDate>Tue, 29 Dec 2026 08:00:00 GMT</pubDate>
          <source>Navarashtra</source>
        </item>
        <item>
          <title>MSRTC News: 12 हजार चालक-वाहक मेगा भरती 2027 - Lokmat</title>
          <link>https://news.google.com/rss/articles/2</link>
          <pubDate>Wed, 30 Dec 2026 08:00:00 GMT</pubDate>
          <source>Lokmat</source>
        </item>
        <item>
          <title>कोतवाल भरती सराव पेपर क्र. 6 - TestSite</title>
          <link>https://news.google.com/rss/articles/3</link>
          <pubDate>Wed, 30 Dec 2026 08:00:00 GMT</pubDate>
          <source>TestSite</source>
        </item>
      </channel></rss>
    `;
    const parsed = parseGoogleNewsRss(
      xml,
      {
        id: "rss-mh-mr",
        name: "महाराष्ट्र राज्य भरती अलर्ट",
        subCategory: "StatePSU",
        location: "महाराष्ट्र",
        url: "https://news.google.com/rss",
        officialUrl: "https://mpsc.gov.in",
      },
      FIXED_NOW
    );
    expect(parsed).toHaveLength(2);
    const deduped = mergeAndDeduplicateUpdates(parsed, FIXED_NOW);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].officialUrl).toBe("https://msrtc.maharashtra.gov.in/");
    expect(deduped[0].posts).toBe("12,000+");
  });

  it("drops stale RSS alerts older than 30 days and old expired notices", () => {
    expect(
      isFreshEnough({ sourceType: "rss", postDate: "2026-11-15" }, FIXED_NOW)
    ).toBe(false);
    expect(
      isFreshEnough({ sourceType: "official", lastDate: "2026-10-01" }, FIXED_NOW)
    ).toBe(false);
    expect(
      isFreshEnough({ sourceType: "official", lastDate: "2027-01-10" }, FIXED_NOW)
    ).toBe(true);
  });
});
