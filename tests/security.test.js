import { describe, expect, it } from "vitest";
import { hashSecret, isHashedSecret, verifySecret } from "../src/utils/security";

describe("security hashing", () => {
  it("hashes secrets with sha256 prefix and verifies correctly", async () => {
    const h = await hashSecret("test1234", "9876543210");
    expect(isHashedSecret(h)).toBe(true);
    expect(h).not.toContain("test1234");
    expect(await verifySecret("test1234", h, "9876543210")).toBe(true);
    expect(await verifySecret("wrong", h, "9876543210")).toBe(false);
    expect(await verifySecret("test1234", h, "1111111111")).toBe(false);
  });

  it("remains compatible with legacy plaintext secrets", async () => {
    expect(await verifySecret("1234", "1234", "afd-admin")).toBe(true);
    expect(await verifySecret("9999", "1234", "afd-admin")).toBe(false);
  });
});
