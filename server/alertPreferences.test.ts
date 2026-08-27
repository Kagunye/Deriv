import { describe, expect, it } from "vitest";
import {
  parseAlertPreferences,
  serializeAlertPreferences,
  updateAlertPreferences,
} from "../shared/alertPreferences";
import { AlertPreferences } from "../shared/marketAnalysis";

const baseAlert: AlertPreferences = {
  enabled: false,
  market: "Volatility 75 Index",
  signal: "LONG",
  priceThreshold: 4821.65,
  thresholdDirection: "above",
  channel: "in-app",
};

describe("alert preferences", () => {
  it("updates every configurable notification field without mutating the original", () => {
    const updated = updateAlertPreferences(baseAlert, {
      enabled: true,
      signal: "ANY",
      priceThreshold: 5000,
      thresholdDirection: "below",
      channel: "email",
    });

    expect(baseAlert.enabled).toBe(false);
    expect(updated).toEqual({
      enabled: true,
      market: "Volatility 75 Index",
      signal: "ANY",
      priceThreshold: 5000,
      thresholdDirection: "below",
      channel: "email",
    });
  });

  it("round-trips a saved preference and rejects malformed storage values", () => {
    const saved = serializeAlertPreferences({ ...baseAlert, enabled: true, signal: "SHORT" });

    expect(parseAlertPreferences(saved)).toEqual({ ...baseAlert, enabled: true, signal: "SHORT" });
    expect(parseAlertPreferences(null)).toBeNull();
    expect(parseAlertPreferences("not-json")).toBeNull();
    expect(parseAlertPreferences(JSON.stringify({ enabled: true, market: "EURUSD" }))).toBeNull();
  });
});
