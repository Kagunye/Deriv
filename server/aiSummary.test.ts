import { describe, expect, it } from "vitest";
import { parseAiMarketSummary } from "../shared/aiSummary";

describe("AI market summary", () => {
  it("normalizes a structured asset-impact response", () => {
    const summary = parseAiMarketSummary(JSON.stringify({
      headline: "Macro backdrop is mildly supportive",
      impact: "bullish",
      impactScore: 118,
      summary: "Rates expectations may support the selected asset, but the signal remains conditional.",
      catalysts: ["Rates repricing", "Supportive flow"],
      watchouts: ["High-impact release"],
      horizon: "Next session",
      eventScores: [{ event: "US Consumer Confidence", score: 101 }],
    }));

    expect(summary.impact).toBe("bullish");
    expect(summary.impactScore).toBe(100);
    expect(summary.catalysts).toHaveLength(2);
    expect(summary.watchouts).toEqual(["High-impact release"]);
    expect(summary.eventScores).toEqual([{ event: "US Consumer Confidence", score: 100 }]);
  });

  it("rejects responses that are missing required context fields", () => {
    expect(() => parseAiMarketSummary(JSON.stringify({ headline: "Incomplete" }))).toThrow("expected shape");
    expect(() => parseAiMarketSummary("not-json")).toThrow();
  });
});
