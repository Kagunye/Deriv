import { describe, expect, it } from "vitest";
import { evaluateBrowserAlerts, isEntryHit, normalizeBrowserPermission, parseBrowserAlerts, serializeBrowserAlerts, shouldTriggerBrowserAlert, upsertBrowserAlert, BrowserAlert } from "../shared/browserAlerts";

const baseAlert: BrowserAlert = {
  symbol: "EURUSD",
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

  it("evaluates successive live-signal snapshots and suppresses a fired alert", () => {
    const outside = evaluateBrowserAlerts([baseAlert], [{ symbol: "EURUSD", currentPrice: "1.0855" }]);
    const inside = evaluateBrowserAlerts(outside.nextAlerts, [{ symbol: "EURUSD", currentPrice: "1.08425" }]);
    const later = evaluateBrowserAlerts(inside.nextAlerts, [{ symbol: "EURUSD", currentPrice: "1.08421" }]);

    expect(outside.triggered).toHaveLength(0);
    expect(inside.triggered).toHaveLength(1);
    expect(inside.nextAlerts[0]?.triggered).toBe(true);
    expect(later.triggered).toHaveLength(0);
    expect(later.nextAlerts).toEqual(inside.nextAlerts);
  });

  it("round-trips valid persisted alerts and ignores malformed storage", () => {
    expect(parseBrowserAlerts(serializeBrowserAlerts([baseAlert]))).toEqual([baseAlert]);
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
