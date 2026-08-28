import { describe, expect, it } from "vitest";
import { evaluateBrowserAlerts, isEntryHit, normalizeBrowserPermission, parseBrowserAlerts, serializeBrowserAlerts, shouldTriggerBrowserAlert, upsertBrowserAlert, BrowserAlert } from "../shared/browserAlerts";

const baseAlert: BrowserAlert = {
  symbol: "EURUSD",
  derivSymbol: "frxEURUSD",
  marketName: "Euro / US Dollar",
  direction: "LONG",
  entry: 1.0842,
  enabled: true,
  triggered: false,
  createdAt: "2026-08-27T18:00:00.000Z",
};

describe("browser signal alerts", () => {
  it("normalizes granted, denied, default, and unsupported permission states", () => {
    expect(normalizeBrowserPermission(true, "granted")).toBe("granted");
    expect(normalizeBrowserPermission(true, "denied")).toBe("denied");
    expect(normalizeBrowserPermission(true, "unknown")).toBe("default");
    expect(normalizeBrowserPermission(false)).toBe("unsupported");
  });

  it("matches entry prices inside the configured tolerance", () => {
    expect(isEntryHit(1.08425, 1.0842, 0.0001)).toBe(true);
    expect(isEntryHit(1.085, 1.0842, 0.0001)).toBe(false);
    expect(shouldTriggerBrowserAlert(baseAlert, 1.08425, 0.0001)).toBe(true);
    expect(shouldTriggerBrowserAlert({ ...baseAlert, triggered: true }, 1.08425, 0.0001)).toBe(false);
  });

  it("triggers once across repeated polls and suppresses later matches", () => {
    const firstPoll = shouldTriggerBrowserAlert(baseAlert, 1.08425, 0.0001);
    const triggeredAlert = { ...baseAlert, triggered: firstPoll };
    const secondPoll = shouldTriggerBrowserAlert(triggeredAlert, 1.08421, 0.0001);

    expect(firstPoll).toBe(true);
    expect(triggeredAlert.triggered).toBe(true);
    expect(secondPoll).toBe(false);
  });

  it("requires the canonical Deriv symbol when evaluating an alert", () => {
    const canonical = { ...baseAlert, derivSymbol: "1HZ75V" };
    const mismatched = evaluateBrowserAlerts([canonical], [{ symbol: "EURUSD", derivSymbol: "R_75", currentPrice: "1.0842" }]);
    const matched = evaluateBrowserAlerts([canonical], [{ symbol: "EURUSD", derivSymbol: "1HZ75V", currentPrice: "1.0842" }]);
    expect(mismatched.triggered).toHaveLength(0);
    expect(matched.triggered).toHaveLength(1);
  });

  it("evaluates successive live-signal snapshots and suppresses a fired alert", () => {
    const outside = evaluateBrowserAlerts([baseAlert], [{ symbol: "EURUSD", derivSymbol: "frxEURUSD", currentPrice: "1.0855" }]);
    const inside = evaluateBrowserAlerts(outside.nextAlerts, [{ symbol: "EURUSD", derivSymbol: "frxEURUSD", currentPrice: "1.08425" }]);
    const later = evaluateBrowserAlerts(inside.nextAlerts, [{ symbol: "EURUSD", derivSymbol: "frxEURUSD", currentPrice: "1.08421" }]);

    expect(outside.triggered).toHaveLength(0);
    expect(inside.triggered).toHaveLength(1);
    expect(inside.nextAlerts[0]?.triggered).toBe(true);
    expect(later.triggered).toHaveLength(0);
    expect(later.nextAlerts).toEqual(inside.nextAlerts);
  });

  it("does not evaluate legacy alerts without a canonical Deriv symbol", () => {
    const legacy = { ...baseAlert, derivSymbol: undefined };
    const result = evaluateBrowserAlerts([legacy], [{ symbol: "EURUSD", derivSymbol: "frxEURUSD", currentPrice: "1.0842" }]);
    expect(result.triggered).toHaveLength(0);
  });

  it("does not trigger from a stale canonical quote row", () => {
    const stale = evaluateBrowserAlerts([baseAlert], [{ symbol: "EURUSD", derivSymbol: "frxEURUSD", currentPrice: "1.0842", updatedAt: "2026-08-28T10:00:00.000Z" }], Date.parse("2026-08-28T10:03:00.000Z"));
    expect(stale.triggered).toHaveLength(0);
  });

  it("round-trips canonical Deriv symbols and rejects invalid metadata", () => {
    const canonicalAlert = { ...baseAlert, derivSymbol: "frxEURUSD", marketName: "EUR/USD" };
    expect(parseBrowserAlerts(serializeBrowserAlerts([canonicalAlert]))).toEqual([canonicalAlert]);
    expect(parseBrowserAlerts(JSON.stringify([{ ...canonicalAlert, derivSymbol: 123 }]))).toEqual([]);
  });

  it("round-trips valid persisted alerts and ignores malformed storage", () => {
    expect(parseBrowserAlerts(serializeBrowserAlerts([baseAlert]))).toEqual([baseAlert]);
    expect(parseBrowserAlerts(serializeBrowserAlerts([{ ...baseAlert, derivSymbol: undefined }]))).toEqual([]);
    expect(parseBrowserAlerts("not-json")).toEqual([]);
    expect(parseBrowserAlerts(JSON.stringify([{ symbol: "EURUSD" }]))).toEqual([]);
  });

  it("updates one alert per market without duplicating rows", () => {
    const updated = upsertBrowserAlert([baseAlert], { ...baseAlert, enabled: false, triggered: true });
    expect(updated).toHaveLength(1);
    expect(updated[0]?.enabled).toBe(false);
    expect(updated[0]?.triggered).toBe(true);
  });
});
