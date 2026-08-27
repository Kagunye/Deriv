import { describe, expect, it } from "vitest";
import { buildMarketSnapshot } from "./marketAnalysis";
import { MARKETS } from "../shared/marketAnalysis";

describe("market analysis snapshot", () => {
  it("returns a transparent demo snapshot for the default market", () => {
    const snapshot = buildMarketSnapshot(MARKETS[0].symbol, "1h");

    expect(snapshot.demoMode).toBe(true);
    expect(snapshot.market.symbol).toBe(MARKETS[0].symbol);
    expect(snapshot.timeframe).toBe("1h");
    expect(snapshot.chart.length).toBe(52);
    expect(snapshot.signal.confidence).toBeGreaterThanOrEqual(0);
    expect(snapshot.signal.confidence).toBeLessThanOrEqual(100);
    expect(snapshot.news.length).toBeGreaterThan(0);
    expect(snapshot.events.length).toBeGreaterThan(0);
  });

  it("switches market context without exposing live credentials", () => {
    const snapshot = buildMarketSnapshot("XAUUSD", "4h");

    expect(snapshot.market.name).toBe("Gold / US Dollar");
    expect(snapshot.timeframe).toBe("4h");
    expect(snapshot.signal.entry).toContain("on confirmation");
    expect(JSON.stringify(snapshot)).not.toContain("Kiburu");
    expect(JSON.stringify(snapshot)).not.toContain("25305222");
  });
});
