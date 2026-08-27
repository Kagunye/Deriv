import { MARKETS, TIMEFRAMES } from "../shared/marketAnalysis";
import { LiveSignalRow, LiveSignalsSnapshot, sortLiveSignals } from "../shared/liveSignals";
import { buildMarketSnapshot } from "./marketAnalysis";

export function buildLiveSignals(refreshAt = Date.now()): LiveSignalsSnapshot {
  const timeframe = "1h" as const;
  const generatedAt = new Date(refreshAt).toISOString();
  const refreshCycle = Math.floor(refreshAt / 15000);
  const rows = MARKETS.map((market) => {
    const snapshot = buildMarketSnapshot(market.symbol, timeframe);
    const signal = snapshot.signal;
    const status: LiveSignalRow["status"] = signal.direction === "WAIT" ? "WAIT" : "ACTIVE";
    return {
      symbol: market.symbol,
      marketName: market.name,
      group: market.group,
      currentPrice: (market.price * (1 + Math.sin(refreshCycle * 0.71 + MARKETS.indexOf(market)) * 0.00085)).toFixed(market.precision),
      direction: signal.direction,
      contractType: signal.contractType,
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
