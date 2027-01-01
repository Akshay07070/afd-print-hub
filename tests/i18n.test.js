import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGS, t } from "../src/utils/i18n";

describe("i18n", () => {
  it("provides HI, MR, and EN translations", () => {
    expect(SUPPORTED_LANGS.map((l) => l.id)).toEqual(["hi", "mr", "en"]);
    expect(t("en", "logout")).toBe("Logout");
    expect(t("mr", "logout")).toBe("बाहेर पडा");
    expect(t("hi", "navHome")).toContain("Home");
  });

  it("falls back to Hinglish or key for unknown inputs", () => {
    expect(t("xx", "logout")).toBe("Logout");
    expect(t("en", "nonExistentKey")).toBe("nonExistentKey");
  });
});
