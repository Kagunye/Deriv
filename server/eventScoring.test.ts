import { describe, expect, it } from "vitest";
import { scoreAndSortEvents } from "../shared/eventScoring";
import { EconomicEvent } from "../shared/marketAnalysis";

const events: EconomicEvent[] = [
  { time: "14:00", event: "US Consumer Confidence", region: "USD", impact: "high", note: "Release" },
  { time: "15:30", event: "Fed speaker", region: "USD", impact: "medium", note: "Commentary" },
  { time: "Tomorrow", event: "Eurozone CPI flash", region: "EUR", impact: "high", note: "Print" },
];

describe("event impact scoring", () => {
  it("uses AI scores when available and fallback scores otherwise", () => {
    const scored = scoreAndSortEvents(events, [{ event: "US Consumer Confidence", score: 91 }], "all", "high");

    expect(scored[0]).toMatchObject({ event: "US Consumer Confidence", aiScore: 91, scoreSource: true });
    expect(scored[1]).toMatchObject({ event: "Eurozone CPI flash", aiScore: 82, scoreSource: false });
    expect(scored[2]).toMatchObject({ event: "Fed speaker", aiScore: 56, scoreSource: false });
  });

  it("filters by minimum score and supports lowest-first sorting", () => {
    const filtered = scoreAndSortEvents(events, [
      { event: "US Consumer Confidence", score: 91 },
      { event: "Fed speaker", score: 44 },
      { event: "Eurozone CPI flash", score: 63 },
    ], "50", "low");

    expect(filtered.map((event) => event.event)).toEqual(["Eurozone CPI flash", "US Consumer Confidence"]);
    expect(filtered.every((event) => event.aiScore >= 50)).toBe(true);
  });
});
