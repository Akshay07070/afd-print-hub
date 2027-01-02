import { describe, expect, it } from "vitest";
import {
  cleanTranslatedMarathiTitle,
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
  parseIbpsHtml,
  parseIndianDateToIso,
  parseIsroHtml,
  parseMahadiscomHtml,
  parseMahagencoHtml,
  parseMmrdaHtml,
  parseS3WaasHtml,
  sanitizeRssHeadline,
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
    expect(parseIndianDateToIso("23-Dec-26")).toBe("2026-12-23");
    expect(parseIndianDateToIso("Wed, 30 Dec 2026 12:23:15 GMT")).toBe("2026-12-30");
  });

  it("classifies Bharti, HallTicket, and Result sections accurately", () => {
    expect(detectSection("MPSC State Service Recruitment 2027 Advertisement")).toBe("Bharti");
    expect(detectSection("108th Professional Examination to be held on 30-Jan-2027")).toBe(
      "HallTicket"
    );
    expect(detectSection("MPSC Group C Admit Card / Hall Ticket Out")).toBe("HallTicket");
    expect(detectSection("RRB Exam Calendar 2027-28 Released")).toBe("HallTicket");
    expect(detectSection("Final Selection and Waiting List for Medical Officer")).toBe("Result");
    expect(detectSection("Result of 113th Proficiency Exam for Accounts Cadre")).toBe("Result");
    expect(detectSection("CISF Constable Driver Marks 2026 released for 1,512 posts")).toBe(
      "Result"
    );
    expect(detectSection("Provisional Allotment under Reserve List for CRP-RRBs-XIV")).toBe(
      "Result"
    );
  });

  it("extracts advt numbers, vacancy counts, and apply URLs", () => {
    expect(extractAdvtNo("MSEBHCL ADVT. NO. 12/2026 : Director Post")).toBe("12/2026");
    expect(extractAdvtNo("ADVT NO. ISRO:ICRB:01(A-JPA):2026 Selection Panels")).toBe(
      "ISRO:ICRB:01(A-JPA):2026"
    );
    expect(extractPostCount("MAHATRANSCO Recruitment for 355 Posts")).toBe("355");
    expect(extractPostCount("MSRTC मध्ये 12 हजार चालक भरती")).toBe("12,000+");
    expect(extractPostCount("OICL Recruitment of 596 Administrative Officers")).toBe("596");
    expect(extractPostCount("RRB Group D Recruitment 2027 - 35,600 Level 1 Vacancies")).toBe(
      "35,600"
    );
    expect(extractPostCount("UPSC Extends Last Date for NDA, CDS for 845 Defence Vacancies")).toBe(
      "845"
    );
    expect(
      extractApplyUrlFromText("Apply online at https://kotwalcsn.recruitonline.in/ before closing.")
    ).toBe("https://kotwalcsn.recruitonline.in/");
  });

  it("filters out non-recruitment notices and crime/board/noise RSS headlines", () => {
    expect(isRelevantOfficialNotice("Public Notice for Fair Price Shop Licenses")).toBe(false);
    expect(
      isRelevantOfficialNotice("Allocation of works under DPDC/SCP Scheme", "", "mahadiscom")
    ).toBe(false);
    expect(
      isRelevantOfficialNotice("MSEDCL Advt. No. 04/2026 Direct Recruitment", "", "mahadiscom")
    ).toBe(true);

    expect(isRelevantRssAlert("बनावट क्रीडा प्रमाणपत्र मिळवुन भरती झालेल्या ९ पोलीस बडतर्फ")).toBe(
      false
    );
    expect(isRelevantRssAlert("कोतवाल भरती सराव पेपर क्र. 6")).toBe(false);
    expect(isRelevantRssAlert("Over Rs 92 crore siphoned in Bank of Maharashtra cyber fraud")).toBe(
      false
    );
    expect(
      isRelevantRssAlert("MAHATRANSCO Recruitment 2027 Notification Out for 355 AE Posts")
    ).toBe(true);

    // National noise filters (school boards, MBA entrance, clickbait, other state PSCs)
    expect(
      isRelevantRssAlert(
        "Maharashtra Board SSC, HSC Hall Ticket 2027: Classes 10, 12 Admit Card",
        "Shiksha",
        "Central"
      )
    ).toBe(false);
    expect(isRelevantRssAlert("XAT 2027 admit card likely to be out today", "", "Defence")).toBe(
      false
    );
    expect(
      isRelevantRssAlert(
        "Know The Difference Between BSF, CISF And CRPF; Check Their Salaries",
        "",
        "Defence"
      )
    ).toBe(false);
    expect(
      isRelevantRssAlert(
        "Bank of Maharashtra Recruitment Strategy 2027: important books & courses",
        "",
        "Banking"
      )
    ).toBe(false);
    expect(
      isRelevantRssAlert(
        "Agniveer Recruitment 2027: New Vacancies May Be Paused or Reduced",
        "",
        "Defence"
      )
    ).toBe(false);
    expect(isRelevantRssAlert("OSSSC CRE 2025 Skill Test Admit Card Out", "", "Central")).toBe(
      false
    );

    // Genuine national alerts across Central, Banking, Defence & Railway
    expect(
      isRelevantRssAlert(
        "Indian Navy SSC Officer Recruitment 2027 Notification Out for 270 Posts",
        "",
        "Defence"
      )
    ).toBe(true);
    expect(
      isRelevantRssAlert("SBI to recruit for 17,000 posts in FY27", "Indian Express", "Banking")
    ).toBe(true);
    expect(
      isRelevantRssAlert(
        "RRB NTPC Undergraduate (UG) Admit Card 2026-27 Out for 2 January Exam",
        "",
        "Railway"
      )
    ).toBe(true);
    expect(
      isRelevantRssAlert("DRDO Recruitment 2027 Notification Out for 144 Posts", "", "Central")
    ).toBe(true);
  });

  it("maps Maharashtra, Central, Banking, Army/Agniveer, and Railway alerts to official portals without misclassification", () => {
    expect(mapOfficialPortalForAlert("MPSC Combined Prelims 2027 Notification").officialUrl).toBe(
      "https://mpsc.gov.in"
    );
    expect(mapOfficialPortalForAlert("MAHATRANSCO AE Bharti 2027").officialUrl).toBe(
      "https://www.mahatransco.in"
    );
    expect(mapOfficialPortalForAlert("Maharashtra Police Bharti 2027").officialUrl).toBe(
      "https://www.mahapolice.gov.in/police-recruitment/"
    );

    // Indian Navy SSC = Short Service Commission (Defence), NOT Staff Selection Commission (Central)
    const navySsc = mapOfficialPortalForAlert(
      "Indian Navy SSC Officer Recruitment 2027 Notification Out for 270 Posts",
      "Central"
    );
    expect(navySsc.category).toBe("Defence");
    expect(navySsc.officialUrl).toBe("https://www.joinindiannavy.gov.in");

    // UPSC NDA / CDS -> Defence
    const ndaCds = mapOfficialPortalForAlert("UPSC CDS & NDA/NA Exam 2027 Notification", "Central");
    expect(ndaCds.category).toBe("Defence");
    expect(ndaCds.officialUrl).toBe("https://upsc.gov.in");

    // Army & Air Force Agniveer -> Defence
    expect(mapOfficialPortalForAlert("Indian Army Agniveer Bharti 2027").category).toBe("Defence");
    expect(mapOfficialPortalForAlert("Indian Army Agniveer Bharti 2027").officialUrl).toBe(
      "https://joinindianarmy.nic.in"
    );
    expect(
      mapOfficialPortalForAlert("IAF Agniveer Vayu Intake 02/2027 Admit Card").officialUrl
    ).toBe("https://agnipathvayu.cdac.in");

    // Bank of Maharashtra -> Banking (not Maharashtra district/state)
    const bom = mapOfficialPortalForAlert("Bank of Maharashtra Recruitment 2027 for 500 posts");
    expect(bom.category).toBe("Banking");
    expect(bom.officialUrl).toBe("https://bankofmaharashtra.in/current-openings");

    // Central & Railway
    expect(mapOfficialPortalForAlert("SSC CHSL Admit Card 2027").category).toBe("Central");
    expect(mapOfficialPortalForAlert("SSC CHSL Admit Card 2027").officialUrl).toBe(
      "https://ssc.gov.in"
    );
    expect(mapOfficialPortalForAlert("RRB Group D 35,600 Vacancies 2027").category).toBe("Railway");
    expect(mapOfficialPortalForAlert("RRB Group D 35,600 Vacancies 2027").officialUrl).toBe(
      "https://www.rrbapply.gov.in"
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

  it("infers post-specific Marathi age limits and qualifications across all government sectors", () => {
    expect(inferAgeLimitMarathi("Age limit 21 to 42 years for Officer")).toContain(
      "21 ते 42 वर्षे"
    );
    expect(inferAgeLimitMarathi("Police Patil Recruitment 2026")).toContain("25 ते 45 वर्षे");
    expect(inferAgeLimitMarathi("Revenue Servant (Kotwal) Recruitment")).toContain("18 ते 40 वर्षे");
    expect(inferAgeLimitMarathi("Maharashtra Police Bharti Constable")).toContain("18 ते 28 वर्षे");
    expect(inferAgeLimitMarathi("Zilla Parishad Contractual Medical Officer")).toContain("45–65 वर्षे");

    // Defence, Banking, Railway, Central age limits
    expect(inferAgeLimitMarathi("Indian Army Agniveer Recruitment 2027")).toContain(
      "17.5 ते 21 वर्षे"
    );
    expect(inferAgeLimitMarathi("UPSC NDA I 2027 Notification")).toContain("16.5 ते 19.5 वर्षे");
    expect(inferAgeLimitMarathi("Indian Navy SSC Officer Recruitment 2027")).toContain(
      "19 ते 25 वर्षे"
    );
    expect(inferAgeLimitMarathi("CRPF Paramedical Staff Recruitment 2027")).toContain(
      "18 ते 25 वर्षे"
    );
    expect(inferAgeLimitMarathi("SBI Clerk Recruitment 2027")).toContain("20 ते 28/30 वर्षे");
    expect(inferAgeLimitMarathi("NABARD Grade A Recruitment 2027")).toContain("21 ते 30 वर्षे");
    expect(inferAgeLimitMarathi("RRB Group D Recruitment 2027")).toContain("18 ते 33/36 वर्षे");
    expect(inferAgeLimitMarathi("India Post GDS Recruitment 2027")).toContain("18 ते 40 वर्षे");
    expect(inferAgeLimitMarathi("SSC CGL Notification 2027")).toContain("18 ते 27/30 वर्षे");

    // Qualifications
    expect(inferQualificationMarathi("Laboratory Technician Recruitment")).toContain("DMLT");
    expect(inferQualificationMarathi("Police Patil Recruitment")).toContain("10वी");
    expect(inferQualificationMarathi("Indian Army Agniveer Recruitment")).toContain("10वी / 12वी");
    expect(inferQualificationMarathi("IBPS PO Recruitment 2027")).toContain("पदवी");
    expect(inferQualificationMarathi("RRB ALP Recruitment 2027")).toContain("ITI");
  });

  it("detects Marathi text and translates English recruitment titles cleanly in offline fallback mode", async () => {
    expect(isMostlyMarathi("महाराष्ट्र शासन भरती जाहिरात 2027")).toBe(true);
    expect(isMostlyMarathi("Zilla Parishad Dharashiv Medical Officer Recruitment")).toBe(false);
    const fb = fallbackTranslateToMarathi(
      "Indian Army Agniveer Recruitment Notification and Admit Card"
    );
    expect(fb).toContain("भारतीय लष्कर");
    expect(fb).toContain("अग्निवीर");
    expect(fb).toContain("भरती");
    expect(fb).toContain("प्रवेशपत्र");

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

  it("strips clickbait phrases and third-party CTAs via sanitizeRssHeadline and normalizes Marathi terms", () => {
    expect(
      sanitizeRssHeadline(
        "Good news: A massive recruitment drive for 17,000 positions will take place at SBI in 2027.",
        { section: "Bharti", posts: "17,000" }
      )
    ).toBe("Recruitment for 17,000 positions at SBI in 2027.");

    expect(
      sanitizeRssHeadline(
        "NABARD Grade A Recruitment 2027: Apply for 158 Assistant Manager posts at nabard.org, direct link to register here",
        { section: "Bharti", posts: "158" }
      )
    ).toBe("NABARD Grade A Recruitment 2027: Apply for 158 Assistant Manager posts");

    expect(
      sanitizeRssHeadline(
        "BSF ASI Steno Result 2026 OUT: 4,534 Candidates Shortlisted for Skill Test, Download PDF at rectt.bsf.gov.in",
        { section: "Result" }
      )
    ).toBe("BSF ASI Steno Result 2026 Declared: 4,534 Candidates Shortlisted for Skill Test");

    expect(
      sanitizeRssHeadline(
        "Bank of Maharashtra Recruitment 2027: Only 3 days left to apply for 500 posts",
        { section: "Bharti", posts: "500" }
      )
    ).toBe("Bank of Maharashtra Recruitment 2027: 500 Posts");

    expect(
      sanitizeRssHeadline(
        "Airforce Agniveer result 2027: IAF Intake 02/2027 result expected soon at iafrecruitment.edcil.co.in; che",
        { section: "Result" }
      )
    ).toBe("Airforce Agniveer result 2027: IAF Intake 02/2027 result expected soon");

    expect(
      sanitizeRssHeadline(
        "MPSC Exam Exclusive: स्पर्धा परीक्षार्थींना मोठा दिलासा! २०२७ चे वेळापत्रक डिसेंबरअखेरीस",
        { section: "HallTicket" }
      )
    ).toBe("MPSC २०२७ चे वेळापत्रक डिसेंबरअखेरीस");

    expect(cleanTranslatedMarathiTitle("CRPF भर्ती 2027 ॲडमिट कार्ड बाहेर")).toBe(
      "CRPF भरती 2027 प्रवेशपत्र जाहीर"
    );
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
        category: "Maharashtra",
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
        category: "Maharashtra",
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
        category: "Maharashtra",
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
        category: "Maharashtra",
        name: "MMRDA मुंबई",
        subCategory: "StatePSU",
        location: "मुंबई, महाराष्ट्र",
        url: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
        officialUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].pdfUrl).toBe(
      "https://mmrda.maharashtra.gov.in/sites/default/files/2026-10/cso-advt.pdf"
    );
  });

  it("parses official ISRO Careers HTML rows into Central Govt records", () => {
    const html = `
      <table>
        <tr><td class="news"><a href="URSCRecruitment13.html"><strong>Computer Based Test (CBT) for recruitment of Technician B against advertisement No. URSC:04:2026 dated 24.10.2026 is scheduled on 31st December 2026.</strong></a></td></tr>
        <tr><td class="news"><a href="DOSRecruitment10.html"><strong>Advt No : A.26011/1/2025-I dated 16.12.2026 - Extension of last date of vacancy notification for Group-A and Group-B posts</strong></a></td></tr>
        <tr><td class="news"><a href="ICRB_13.html"><strong>Advt No. ISRO:ICRB:03:2026 - No candidates are qualified as per guidelines</strong></a></td></tr>
      </table>
    `;
    const rows = parseIsroHtml(
      html,
      {
        id: "isro-official",
        category: "Central",
        subCategory: "CentralPSU",
        name: "ISRO (भारतीय अंतराळ संशोधन संस्था)",
        location: "संपूर्ण भारत",
        url: "https://www.isro.gov.in/Careers.html",
        officialUrl: "https://www.isro.gov.in/Careers.html",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].category).toBe("Central");
    expect(rows[0].section).toBe("HallTicket");
    expect(rows[0].advtNo).toBe("URSC:04:2026");
    expect(rows[0].postDate).toBe("2026-10-24");
    expect(rows[1].section).toBe("Bharti");
    expect(rows[1].postDate).toBe("2026-12-16");
    expect(rows[1].officialUrl).toBe("https://www.isro.gov.in/DOSRecruitment10.html");
  });

  it("parses official IBPS HTML portal links into Banking records and skips CSR/policy nav links", () => {
    const html = `
      <nav>
        <a href="https://www.ibps.in/index.php/policies-rules-guidelines/">Policies, Rules &amp; Guidelines</a>
        <a href="https://www.ibps.in/index.php/csr/">IBPS Social Responsibility</a>
      </nav>
      <main>
        <a href="https://www.ibps.in/wp-content/uploads/1.ADVERTISEMENT_FOR_PROFESSOR.pdf">Advertisement for Direct Recruitment of Professor &amp; Deputy Manager in IBPS</a>
        <a href="https://ibpsreg.ibps.in/oiclaoapr26/">OICL Recruitment of 596 Administrative Officers (Scale-I) Registration From 29-Dec-2026</a>
        <a href="https://www.ibps.in/index.php/rural-bank-xiv/">Provisional Allotment under Reserve List for CRP-RRBs–XIV -Office Assistants (Multipurpose)</a>
      </main>
    `;
    const rows = parseIbpsHtml(
      html,
      {
        id: "ibps-official",
        category: "Banking",
        subCategory: "Banking",
        name: "IBPS (बँकिंग कार्मिक निवड संस्था)",
        location: "संपूर्ण भारत",
        url: "https://www.ibps.in/",
        officialUrl: "https://www.ibps.in/",
      },
      FIXED_NOW
    );
    expect(rows).toHaveLength(3);
    expect(rows[0].category).toBe("Banking");
    expect(rows[0].pdfUrl).toContain("1.ADVERTISEMENT_FOR_PROFESSOR.pdf");
    expect(rows[1].applyUrl).toBe("https://ibpsreg.ibps.in/oiclaoapr26/");
    expect(rows[1].posts).toBe("596");
    expect(rows[1].startDate).toBe("2026-12-29");
    expect(rows[2].section).toBe("Result");
  });

  it("parses Google News RSS and collapses near-duplicate agency alerts", () => {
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
        category: "Maharashtra",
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

  it("preserves Central, Banking, Defence, and Railway items via balanced category reservation", () => {
    const records = [];
    for (let i = 0; i < 40; i += 1) {
      records.push({
        id: `mh-${i}`,
        category: "Maharashtra",
        subCategory: "District",
        title: `Maharashtra District Recruitment Notice ${i}`,
        officialUrl: "https://nagpur.gov.in",
        sourceType: "official",
        tag: "Active",
        createdAt: FIXED_NOW - i * 1000,
      });
    }
    for (const cat of ["Central", "Banking", "Defence", "Railway"]) {
      records.push({
        id: `${cat.toLowerCase()}-1`,
        category: cat,
        subCategory: cat,
        title: `${cat} Major Recruitment 2027`,
        officialUrl: "https://ssc.gov.in",
        sourceType: "rss",
        tag: "Active",
        postDate: "2026-12-30",
        createdAt: FIXED_NOW - 100000,
      });
    }
    const merged = mergeAndDeduplicateUpdates(records, FIXED_NOW, 20);
    expect(merged).toHaveLength(20);
    expect(merged.some((x) => x.category === "Central")).toBe(true);
    expect(merged.some((x) => x.category === "Banking")).toBe(true);
    expect(merged.some((x) => x.category === "Defence")).toBe(true);
    expect(merged.some((x) => x.category === "Railway")).toBe(true);
    expect(merged.some((x) => x.category === "Maharashtra")).toBe(true);
  });

  it("drops stale RSS alerts older than 30 days and old expired notices", () => {
    expect(isFreshEnough({ sourceType: "rss", postDate: "2026-11-15" }, FIXED_NOW)).toBe(false);
    expect(isFreshEnough({ sourceType: "official", lastDate: "2026-10-01" }, FIXED_NOW)).toBe(
      false
    );
    expect(isFreshEnough({ sourceType: "official", lastDate: "2027-01-10" }, FIXED_NOW)).toBe(true);
  });
});
