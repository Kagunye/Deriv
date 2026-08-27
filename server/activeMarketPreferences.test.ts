import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACTIVE_MARKET_PREFERENCES,
  parseActiveMarketPreferences,
  readActiveMarketPreferences,
  serializeActiveMarketPreferences,
  writeActiveMarketPreferences,
} from "../shared/activeMarketPreferences";

describe("active market preferences", () => {
  it("returns defaults for empty or malformed storage values", () => {
    expect(parseActiveMarketPreferences(null)).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
    expect(parseActiveMarketPreferences("not-json")).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
    expect(parseActiveMarketPreferences(JSON.stringify(["unexpected"]))).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
  });

  it("keeps valid preferences and safely repairs unknown fields", () => {
    expect(parseActiveMarketPreferences(JSON.stringify({ query: " EURUSD ", group: "Forex", sort: "change-desc" }))).toEqual({ query: " EURUSD ", group: "Forex", sort: "change-desc" });
    expect(parseActiveMarketPreferences(JSON.stringify({ query: 42, group: "Crypto", sort: "random" }))).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
  });

  it("round-trips preferences and caps oversized search text", () => {
    const preferences = { query: "a".repeat(120), group: "Commodities" as const, sort: "price-desc" as const };
    const parsed = parseActiveMarketPreferences(serializeActiveMarketPreferences(preferences));
    expect(parsed.query).toHaveLength(80);
    expect(parsed.group).toBe("Commodities");
    expect(parsed.sort).toBe("price-desc");
  });

  it("falls back safely when browser storage is blocked", () => {
    const throwingRead = () => { throw new Error("storage blocked"); };
    const throwingWrite = () => { throw new Error("storage blocked"); };
    expect(readActiveMarketPreferences(throwingRead)).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
    expect(readActiveMarketPreferences(null)).toEqual(DEFAULT_ACTIVE_MARKET_PREFERENCES);
    expect(writeActiveMarketPreferences(DEFAULT_ACTIVE_MARKET_PREFERENCES, throwingWrite)).toBe(false);
    expect(writeActiveMarketPreferences(DEFAULT_ACTIVE_MARKET_PREFERENCES, null)).toBe(true);
  });
});
