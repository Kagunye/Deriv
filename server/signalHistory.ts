import { contractTypeForDirection, findMarket } from "../shared/marketAnalysis";
import type { MarketDefinition } from "../shared/marketAnalysis";
import { buildEquityCurve, calculateResearchMetrics, calculateSignalAccuracy, HistoricalSignal, SignalHistory } from "../shared/signalHistory";

export function buildSignalHistory(symbol: string, marketOverride?: MarketDefinition): SignalHistory {
  const market = marketOverride?.symbol === symbol ? marketOverride : findMarket(symbol);
  const referencePrice = market.price > 0 ? market.price : 1;
  const unit = Math.max(referencePrice * 0.003, market.precision > 3 ? 0.00042 : 0.14);
  const isShortMarket = market.symbol === "GBPJPY" || market.symbol === "BRENT" || market.symbol.includes("Crash");
  const outcomes: Array<HistoricalSignal["outcome"]> = ["TP hit", "TP hit", "SL hit", "TP hit", "Open", "TP hit", "SL hit", "TP hit"];
  const demoHistoryAnchor = Date.parse("2026-08-27T00:00:00.000Z");
  const strengths = [84, 78, 71, 86, 74, 80, 68, 82];

  const records = outcomes.map((outcome, index) => {
    const direction = (isShortMarket ? index % 2 === 0 : index % 3 === 0) ? "SHORT" : "LONG";
    const reference = referencePrice + (index - 3) * unit * 0.38;
    const entry = reference;
    const takeProfit = direction === "LONG" ? entry + unit * 2.1 : entry - unit * 2.1;
    const stopLoss = direction === "LONG" ? entry - unit : entry + unit;
    const resultR = outcome === "TP hit" ? 2.1 : outcome === "SL hit" ? -1 : null;
    return {
      id: `${market.symbol}-${index + 1}`,
      symbol: market.symbol,
      marketName: market.name,
      timeframe: index % 2 === 0 ? "1h" : "4h",
      closedAt: new Date(demoHistoryAnchor - (index + 1) * 86_400_000).toISOString(),
      direction,
      contractType: contractTypeForDirection(direction),
      entry: entry.toFixed(market.precision),
      takeProfit: takeProfit.toFixed(market.precision),
      stopLoss: stopLoss.toFixed(market.precision),
      strength: strengths[index],
      outcome,
      resultR,
      condition: index % 3 === 0 ? "Ranging" : "Trending",
    } satisfies HistoricalSignal;
  });

  return { demoMode: true, symbol: market.symbol, ...calculateSignalAccuracy(records), records, equityCurve: buildEquityCurve(records), metrics: calculateResearchMetrics(records) };
}
