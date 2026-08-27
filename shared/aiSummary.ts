export type MarketImpact = "bullish" | "bearish" | "mixed" | "limited";

export type AiMarketSummary = {
  headline: string;
  impact: MarketImpact;
  impactScore: number;
  summary: string;
  catalysts: string[];
  watchouts: string[];
  horizon: string;
};

const impactValues: MarketImpact[] = ["bullish", "bearish", "mixed", "limited"];

export function parseAiMarketSummary(value: string): AiMarketSummary {
  const parsed = JSON.parse(value) as Partial<AiMarketSummary>;
  if (
    typeof parsed.headline !== "string" ||
    !impactValues.includes(parsed.impact as MarketImpact) ||
    typeof parsed.impactScore !== "number" ||
    typeof parsed.summary !== "string" ||
    !Array.isArray(parsed.catalysts) ||
    !Array.isArray(parsed.watchouts) ||
    typeof parsed.horizon !== "string"
  ) {
    throw new Error("AI summary response did not match the expected shape");
  }

  return {
    headline: parsed.headline.trim(),
    impact: parsed.impact as MarketImpact,
    impactScore: Math.max(0, Math.min(100, Math.round(parsed.impactScore))),
    summary: parsed.summary.trim(),
    catalysts: parsed.catalysts.filter((item): item is string => typeof item === "string").slice(0, 3),
    watchouts: parsed.watchouts.filter((item): item is string => typeof item === "string").slice(0, 3),
    horizon: parsed.horizon.trim(),
  };
}

export function summaryFallback(symbol: string, impact: MarketImpact = "limited"): AiMarketSummary {
  return {
    headline: `Event impact is ${impact} for ${symbol}`,
    impact,
    impactScore: impact === "limited" ? 25 : 50,
    summary: "No live AI summary is available in this demo snapshot. Review the event timing and technical structure together before making any decision.",
    catalysts: ["Recent events are illustrative", "No live feed is connected"],
    watchouts: ["Demo data may not reflect current conditions", "High-impact releases can change quickly"],
    horizon: "Next session",
  };
}
