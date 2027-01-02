import { describe, expect, it } from "vitest";
import {
  buildSafeUpiUrl,
  cleanWhatsAppPhone,
  isPlaceholderUpiId,
  isValidUpiId,
  sanitizeUpiText,
} from "../src/utils/upiHelpers";

describe("upiHelpers", () => {
  it("rejects placeholder and malformed UPI IDs and accepts real VPAs", () => {
    expect(isValidUpiId("yourshop@upi")).toBe(false);
    expect(isPlaceholderUpiId("yourshop@upi")).toBe(true);
    expect(isValidUpiId("example@upi")).toBe(false);
    expect(isValidUpiId("not-an-upi")).toBe(false);
    expect(isValidUpiId("")).toBe(false);

    expect(isValidUpiId("8007682488@ybl")).toBe(true);
    expect(isValidUpiId("akshay.print@okhdfcbank")).toBe(true);
    expect(isValidUpiId("Q12345678@ybl")).toBe(true);
    expect(isPlaceholderUpiId("8007682488@ybl")).toBe(false);
  });

  it("sanitizes special characters like & from Payee Name and Note for PhonePe compatibility", () => {
    expect(sanitizeUpiText("AFD Cyber Cafe & Print Hub")).toBe(
      "AFD Cyber Cafe and Print Hub"
    );
    expect(sanitizeUpiText("Photo + Sign (2027)!")).toBe("Photo Sign 2027");
  });

  it("builds NPCI-safe upi://pay URLs and blocks fake placeholder UPI IDs", () => {
    expect(
      buildSafeUpiUrl({
        upiId: "yourshop@upi",
        payeeName: "AFD Cyber Cafe & Print Hub",
        amount: 200,
        note: "Wallet Topup",
      })
    ).toBe("");

    const url = buildSafeUpiUrl({
      upiId: "8007682488@ybl",
      payeeName: "AFD Cyber Cafe & Print Hub",
      amount: 200,
      note: "Wallet Topup #1",
    });
    expect(url).toContain("upi://pay?");
    expect(url).toContain("pa=8007682488%40ybl");
    expect(url).toContain("am=200.00");
    expect(url).toContain("cu=INR");
    expect(url).not.toContain("%26");

    const staticQr = buildSafeUpiUrl({
      upiId: "8007682488@ybl",
      payeeName: "AFD Print Hub",
      includeAmount: false,
    });
    expect(staticQr).toContain("pa=8007682488%40ybl");
    expect(staticQr).not.toContain("am=");
  });

  it("normalizes Indian WhatsApp numbers cleanly", () => {
    expect(cleanWhatsAppPhone("8007682488")).toBe("918007682488");
    expect(cleanWhatsAppPhone("+91 80076 82488")).toBe("918007682488");
    expect(cleanWhatsAppPhone("")).toBe("918007682488");
  });
});
