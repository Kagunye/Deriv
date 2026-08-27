import { MARKETS, TIMEFRAMES } from "../shared/marketAnalysis";
import { LiveSignalRow, LiveSignalsSnapshot, sortLiveSignals } from "../shared/liveSignals";
import { buildMarketSnapshot } from "./marketAnalysis";

export function buildLiveSignals(): LiveSignalsSnapshot {
  const timeframe = "1h" as const;
  const generatedAt = "2026-08-27T18:00:00.000Z";
  const rows = MARKETS.map((market) => {
    const snapshot = buildMarketSnapshot(market.symbol, timeframe);
    const signal = snapshot.signal;
    const status: LiveSignalRow["status"] = signal.direction === "WAIT" ? "WAIT" : "ACTIVE";
    return {
      symbol: market.symbol,
      marketName: market.name,
      group: market.group,
      direction: signal.direction,
      entry: signal.entry.split(" ·")[0] ?? signal.entry,
      takeProfit: signal.takeProfit,
      stopLoss: signal.stopLoss,
      strength: signal.strength,
      timeframe,
      status,
      updatedAt: generatedAt,
    };
  });

  return { demoMode: true, sourceStatus: "DEMO_DATA", generatedAt, rows: sortLiveSignals(rows) };
}
