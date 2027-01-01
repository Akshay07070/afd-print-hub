import { describe, expect, it } from "vitest";
import {
  cleanShopKey,
  deduplicateOrders,
  markOrderDeleted,
} from "../src/utils/cloudBridge";

describe("cloudBridge helpers", () => {
  it("normalizes shop keys to last 10 digits or default", () => {
    expect(cleanShopKey("+91 98765-43210")).toBe("9876543210");
    expect(cleanShopKey("123")).toBe("default");
    expect(cleanShopKey("")).toBe("default");
  });

  it("deduplicates, sorts newest first, and hides deleted orders", () => {
    markOrderDeleted("ord-deleted");
    const result = deduplicateOrders([
      { id: "ord-1", createdAt: 100 },
      { id: "ord-2", createdAt: 300 },
      { id: "ord-1", createdAt: 150 },
      { id: "ord-deleted", createdAt: 500 },
    ]);
    expect(result.map((o) => o.id)).toEqual(["ord-2", "ord-1"]);
  });
});
