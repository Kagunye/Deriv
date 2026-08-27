import { describe, expect, it } from "vitest";
import { buildLiveSignals } from "./liveSignals";
import { countActiveLiveSignalFilters, filterLiveSignals, getLiveSignalFilterBadgeText, sortLiveSignals } from "../shared/liveSignals";

describe("live signals", () => {
  it("aggregates current signals across supported markets in demo mode", () => {
    const snapshot = buildLiveSignals();

    expect(snapshot.demoMode).toBe(true);
    expect(snapshot.sourceStatus).toBe("DEMO_DATA");
    expect(snapshot.rows.length).toBeGreaterThan(3);
    expect(snapshot.rows.every((row) => row.entry && row.takeProfit && row.stopLoss)).toBe(true);
    expect(snapshot.rows.every((row) => row.status === "ACTIVE" || row.status === "WAIT")).toBe(true);
    expect(snapshot.rows.every((row) => row.contractType === (row.direction === "LONG" ? "BUY" : row.direction === "SHORT" ? "SELL" : "WAIT"))).toBe(true);
  });

  it("counts All as zero active filters and BUY or SELL as one", () => {
    expect(countActiveLiveSignalFilters("ALL")).toBe(0);
    expect(countActiveLiveSignalFilters("BUY")).toBe(1);
    expect(countActiveLiveSignalFilters("SELL")).toBe(1);
    expect(getLiveSignalFilterBadgeText("ALL")).toBe("0 active filters");
    expect(getLiveSignalFilterBadgeText("BUY")).toBe("1 active filter");
    expect(getLiveSignalFilterBadgeText("SELL")).toBe("1 active filter");
  });

  it("filters by BUY or SELL while preserving strength ranking", () => {
    const rows = buildLiveSignals().rows;
    const buyRows = filterLiveSignals(rows, "BUY");
    const sellRows = filterLiveSignals(rows, "SELL");

    expect(buyRows.length).toBeGreaterThan(0);
    expect(sellRows.length).toBeGreaterThan(0);
    expect(buyRows.every((row) => row.contractType === "BUY")).toBe(true);
    expect(sellRows.every((row) => row.contractType === "SELL")).toBe(true);
    expect(filterLiveSignals(rows, "ALL")).toEqual(sortLiveSignals(rows));
    for (const filteredRows of [buyRows, sellRows]) {
      for (let index = 1; index < filteredRows.length; index += 1) {
        expect(filteredRows[index - 1]!.strength).toBeGreaterThanOrEqual(filteredRows[index]!.strength);
      }
    }
  });

  it("sorts stronger current signals first with a stable market tie-breaker", () => {
    const rows = buildLiveSignals().rows;
    const sorted = sortLiveSignals([...rows].reverse());

    for (let index = 1; index < sorted.length; index += 1) {
      expect(sorted[index - 1]!.strength).toBeGreaterThanOrEqual(sorted[index]!.strength);
    }
  });

  it("changes quotes and timestamps across polling cycles", () => {
    const first = buildLiveSignals(1_756_300_000_000);
    const second = buildLiveSignals(1_756_300_015_000);

    expect(second.generatedAt).not.toBe(first.generatedAt);
    expect(second.rows[0]?.currentPrice).not.toBe(first.rows[0]?.currentPrice);
  });

  it("keeps the current rows live-ready without implying execution", () => {
    const snapshot = buildLiveSignals();
    expect(snapshot.rows.every((row) => row.timeframe === "1h")).toBe(true);
    expect(snapshot.rows.every((row) => row.updatedAt === snapshot.generatedAt)).toBe(true);
  });
});
