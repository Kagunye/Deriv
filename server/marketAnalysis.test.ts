import { describe, expect, it } from "vitest";
import { buildMarketSnapshot } from "./marketAnalysis";
import { calculateDynamicSignalLevels, contractTypeForDirection, MARKETS } from "../shared/marketAnalysis";

describe("market analysis snapshot", () => {
  it("maps directions to contract types without turning WAIT into an order", () => {
    expect(contractTypeForDirection("LONG")).toBe("BUY");
    expect(contractTypeForDirection("SHORT")).toBe("SELL");
    expect(contractTypeForDirection("WAIT")).toBe("WAIT");
  });
  it("calculates direction-aware live TP and SL levels with market precision", () => {
    expect(calculateDynamicSignalLevels(100, 2, "LONG")).toEqual({ entry: "100.00", takeProfit: "100.63", stopLoss: "99.70" });
    expect(calculateDynamicSignalLevels(100, 2, "SHORT")).toEqual({ entry: "100.00", takeProfit: "99.37", stopLoss: "100.30" });
    expect(calculateDynamicSignalLevels(100, 2, "WAIT")).toBeUndefined();
    expect(calculateDynamicSignalLevels(Number.NaN, 2, "LONG")).toBeUndefined();
  });

  it("returns a transparent demo snapshot for the default market", () => {
    const snapshot = buildMarketSnapshot(MARKETS[0].symbol, "1h");

    expect(snapshot.demoMode).toBe(true);
    expect(snapshot.market.symbol).toBe(MARKETS[0].symbol);
    expect(snapshot.timeframe).toBe("1h");
    expect(snapshot.chart.length).toBe(52);
    expect(snapshot.signal.confidence).toBeGreaterThanOrEqual(0);
    expect(snapshot.signal.confidence).toBeLessThanOrEqual(100);
    expect(snapshot.signal.direction).toBe("LONG");
    expect(snapshot.signal.contractType).toBe("BUY");
    expect(snapshot.news.length).toBeGreaterThan(0);
    expect(snapshot.events.length).toBeGreaterThan(0);
  });

  it("exposes explicit trade levels and advice for a short signal", () => {
    const snapshot = buildMarketSnapshot("GBPJPY", "1h");

    expect(snapshot.signal.direction).toBe("SHORT");
    expect(snapshot.signal.contractType).toBe("SELL");
    expect(snapshot.signal.entry).toContain("on confirmation");
    expect(snapshot.signal.takeProfit).toBe(snapshot.signal.target);
    expect(snapshot.signal.stopLoss).toBe(snapshot.signal.stop);
    expect(snapshot.signal.strength).toBe(snapshot.signal.confidence);
    expect(snapshot.signal.advice).toContain("retest");
  });

  it("switches market context without exposing live credentials", () => {
    const snapshot = buildMarketSnapshot("XAUUSD", "4h");

    expect(snapshot.market.name).toBe("Gold / US Dollar");
    expect(snapshot.timeframe).toBe("4h");
    expect(snapshot.signal.entry).toContain("on confirmation");
    expect(snapshot.signal.takeProfit).toBe(snapshot.signal.target);
    expect(snapshot.signal.stopLoss).toBe(snapshot.signal.stop);
    expect(snapshot.signal.strength).toBe(snapshot.signal.confidence);
    expect(snapshot.signal.advice.length).toBeGreaterThan(20);
    expect(JSON.stringify(snapshot)).not.toContain("Kiburu");
    expect(JSON.stringify(snapshot)).not.toContain("25305222");
  });
});
