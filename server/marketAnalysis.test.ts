import { describe, expect, it } from "vitest";
import { buildMarketSnapshot } from "./marketAnalysis";
import { applyLiveLevelsToSignal, applyLiveSignalContext, calculateAtr, calculateDynamicSignalLevels, contractTypeForDirection, MARKETS } from "../shared/marketAnalysis";

describe("market analysis snapshot", () => {
  it("maps directions to contract types without turning WAIT into an order", () => {
    expect(contractTypeForDirection("LONG")).toBe("BUY");
    expect(contractTypeForDirection("SHORT")).toBe("SELL");
    expect(contractTypeForDirection("WAIT")).toBe("WAIT");
  });
  it("calculates direction-aware live TP and SL levels with market precision", () => {
    const candles = Array.from({ length: 15 }, (_, index) => ({ epoch: index, open: 100, high: 102, low: 99, close: 100 }));
    expect(calculateAtr(candles)).toBe(3);
    expect(calculateAtr(candles.slice(0, 14))).toBeUndefined();
    expect(calculateDynamicSignalLevels(100, 2, "LONG", 3)).toEqual({ entry: "100.00", takeProfit: "106.30", stopLoss: "97.00" });
    expect(calculateDynamicSignalLevels(100, 2, "SHORT", 3)).toEqual({ entry: "100.00", takeProfit: "93.70", stopLoss: "103.00" });
    expect(calculateDynamicSignalLevels(100, 2, "WAIT")).toBeUndefined();
    expect(calculateDynamicSignalLevels(Number.NaN, 2, "LONG")).toBeUndefined();
  });

  it("overlays live ATR levels on a selected signal and preserves fallback on invalid prices", () => {
    const original = buildMarketSnapshot(MARKETS[0].symbol, "1h").signal;
    const live = applyLiveLevelsToSignal(original, 5000, 2, 100);
    expect(live.entry).toBe("5000.00 · on confirmation");
    expect(live.takeProfit).toBe("5210.00");
    expect(live.stopLoss).toBe("4900.00");
    const liveWithoutAtr = applyLiveLevelsToSignal(original, 5000, 2);
    expect(liveWithoutAtr.entry).toBe("5000.00 · on confirmation");
    expect(liveWithoutAtr.takeProfit).toBe("5031.50");
    expect(liveWithoutAtr.stopLoss).toBe("4985.00");
    expect(applyLiveLevelsToSignal(original, Number.NaN, 2, 100)).toEqual(original);
  });

  it("updates live signal strength from price without moving fixed levels", () => {
    const original = buildMarketSnapshot(MARKETS[0].symbol, "1h").signal;
    const entry = Number(original.entry.split(" ·")[0]);
    const movedUp = applyLiveSignalContext(original, entry + 100);
    const movedDown = applyLiveSignalContext(original, entry - 100);
    expect(movedUp.strength).toBeGreaterThan(original.strength);
    expect(movedDown.strength).toBeLessThan(original.strength);
    expect(movedUp.entry).toBe(original.entry);
    expect(movedUp.takeProfit).toBe(original.takeProfit);
    expect(movedUp.stopLoss).toBe(original.stopLoss);
    expect(movedDown.entry).toBe(original.entry);
    expect(movedDown.takeProfit).toBe(original.takeProfit);
    expect(movedDown.stopLoss).toBe(original.stopLoss);
    expect(applyLiveSignalContext(original, Number.NaN)).toEqual(original);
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
