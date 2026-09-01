import { describe, expect, it } from "vitest";
import { buildLiveSignals } from "./liveSignals";
import { applyLiveLevelsToRow, applyLiveQuoteToRow, applyMarketAvailabilityToRow, completedLiveSignalToHistory, countActiveLiveSignalFilters, evaluateLiveSignalOutcome, filterLiveSignals, getLiveSignalFilterBadgeText, getLiveSignalIdentity, getLiveSignalProximity, isLiveQuoteFresh, isLiveSignalEligible, resolveLiveMarketStatus, sortLiveSignals } from "../shared/liveSignals";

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

  it("overlays ATR-based levels and falls back to fixed distance when ATR is unavailable", () => {
    const row = buildLiveSignals().rows.find((candidate) => candidate.direction === "LONG");
    expect(row).toBeDefined();
    if (!row) return;
    const atrRow = applyLiveLevelsToRow(row, 5000, 2, 100);
    expect(atrRow.currentPrice).toBe("5000.00");
    expect(atrRow.entry).toBe("5000.00");
    expect(atrRow.takeProfit).toBe("5210.00");
    expect(atrRow.stopLoss).toBe("4900.00");
    const fallbackRow = applyLiveLevelsToRow(row, 5000, 2);
    expect(fallbackRow.takeProfit).toBe("5031.50");
    expect(fallbackRow.stopLoss).toBe("4985.00");
  });

  it("promotes unknown catalog status only for a fresh exact live quote", () => {
    expect(resolveLiveMarketStatus("UNKNOWN", { hasCanonicalQuote: true, feedConnected: true, quoteFresh: true })).toBe("OPEN");
    expect(resolveLiveMarketStatus("UNKNOWN", { hasCanonicalQuote: false, feedConnected: true, quoteFresh: true })).toBe("UNKNOWN");
    expect(resolveLiveMarketStatus("CLOSED", { hasCanonicalQuote: true, feedConnected: true, quoteFresh: true })).toBe("CLOSED");
    expect(resolveLiveMarketStatus("SUSPENDED", { hasCanonicalQuote: true, feedConnected: true, quoteFresh: true })).toBe("SUSPENDED");
  });

  it("requires a fresh canonical quote and open connected market for live eligibility", () => {
    expect(isLiveQuoteFresh(1_000, 1_100, 120)).toBe(true);
    expect(isLiveQuoteFresh(900, 1_100, 120)).toBe(false);
    expect(isLiveQuoteFresh(1_101, 1_100, 120)).toBe(false);
    expect(isLiveSignalEligible({ marketStatus: "OPEN", hasCanonicalQuote: true, feedConnected: true, quoteFresh: true })).toBe(true);
    expect(isLiveSignalEligible({ marketStatus: "CLOSED", hasCanonicalQuote: true, feedConnected: true, quoteFresh: true })).toBe(false);
    expect(isLiveSignalEligible({ marketStatus: "OPEN", hasCanonicalQuote: true, feedConnected: true, quoteFresh: false })).toBe(false);
    expect(isLiveSignalEligible({ marketStatus: "OPEN", hasCanonicalQuote: false, feedConnected: true, quoteFresh: true })).toBe(false);
  });

  it("downgrades closed, suspended, and unknown markets from active signals", () => {
    const row = buildLiveSignals().rows[0];
    expect(row).toBeDefined();
    if (!row) return;
    for (const status of ["CLOSED", "SUSPENDED", "UNKNOWN"] as const) {
      const guarded = applyMarketAvailabilityToRow({ ...row, status: "ACTIVE" }, status);
      expect(guarded.status).toBe("WAIT");
      expect(guarded.marketStatus).toBe(status);
    }
    expect(applyMarketAvailabilityToRow({ ...row, status: "ACTIVE" }, "OPEN").status).toBe("ACTIVE");
  });

  it("color-bands live prices approaching fixed TP or SL levels", () => {
    const longRow = { direction: "LONG" as const, entry: "100.00", takeProfit: "110.00", stopLoss: "95.00" };
    const shortRow = { direction: "SHORT" as const, entry: "100.00", takeProfit: "90.00", stopLoss: "105.00" };
    expect(getLiveSignalProximity(longRow, 108)).toBe("NEAR_TP");
    expect(getLiveSignalProximity(longRow, 96)).toBe("NEAR_SL");
    expect(getLiveSignalProximity(shortRow, 92)).toBe("NEAR_TP");
    expect(getLiveSignalProximity(shortRow, 104)).toBe("NEAR_SL");
    expect(getLiveSignalProximity(longRow, 103)).toBe("NEUTRAL");
    expect(getLiveSignalProximity(longRow, Number.NaN)).toBe("NEUTRAL");
  });

  it("moves a long signal to history at TP and keeps completion identity stable", () => {
    const row = { ...buildLiveSignals().rows.find((candidate) => candidate.direction === "LONG")!, entry: "100.00", takeProfit: "110.00", stopLoss: "95.00", symbol: "TEST-LONG", marketName: "Test Long", currentPrice: "110.00" };
    expect(evaluateLiveSignalOutcome(row, 110)).toBe("TP hit");
    expect(evaluateLiveSignalOutcome(row, 94)).toBe("SL hit");
    expect(evaluateLiveSignalOutcome(row, 105)).toBe(null);
    const history = completedLiveSignalToHistory(row, "TP hit", "2026-08-29T12:00:00.000Z");
    expect(history.outcome).toBe("TP hit");
    expect(history.resultR).toBe(1);
    expect(history.marketName).toBe("Test Long");
    expect(getLiveSignalIdentity(row)).toBe(getLiveSignalIdentity(history));
  });

  it("detects a short signal reaching SL and records a loss", () => {
    const row = { ...buildLiveSignals().rows.find((candidate) => candidate.direction === "SHORT")!, entry: "100.00", takeProfit: "90.00", stopLoss: "105.00", symbol: "TEST-SHORT", marketName: "Test Short", currentPrice: "105.00" };
    expect(evaluateLiveSignalOutcome(row, 105)).toBe("SL hit");
    const history = completedLiveSignalToHistory(row, "SL hit", "2026-08-29T12:00:00.000Z");
    expect(history.resultR).toBe(-1);
    expect(history.direction).toBe("SHORT");
  });

  it("keeps research levels stable while refreshing only the live quote", () => {
    const row = buildLiveSignals().rows[0];
    expect(row).toBeDefined();
    if (!row) return;
    const refreshed = applyLiveQuoteToRow(row, 5000, 2);
    expect(refreshed.currentPrice).toBe("5000.00");
    expect(refreshed.entry).toBe(row.entry);
    expect(refreshed.takeProfit).toBe(row.takeProfit);
    expect(refreshed.stopLoss).toBe(row.stopLoss);
  });

  it("keeps the original row when the live price is invalid", () => {
    const row = buildLiveSignals().rows[0];
    expect(applyLiveLevelsToRow(row!, Number.NaN, 2, 100)).toEqual(row);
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
