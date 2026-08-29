import { describe, expect, it } from "vitest";
import { buildSignalHistory } from "./signalHistory";
import { buildEquityCurve, calculateResearchMetrics, calculateSignalAccuracy, getSignalHistoryViewState } from "../shared/signalHistory";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("signal history", () => {
  it("calculates transparent demo accuracy and outcome counts", () => {
    const history = buildSignalHistory("Volatility 75 Index");

    expect(history.demoMode).toBe(true);
    expect(history.symbol).toBe("Volatility 75 Index");
    expect(history.total).toBe(8);
    expect(history.wins).toBe(5);
    expect(history.losses).toBe(2);
    expect(history.open).toBe(1);
    expect(history.accuracy).toBe(71);
    expect(history.records.every((record) => record.symbol === "Volatility 75 Index")).toBe(true);
    expect(history.records[0]?.closedAt).toBe("2026-08-26T00:00:00.000Z");
    expect(history.records.every((record) => record.contractType === (record.direction === "LONG" ? "BUY" : "SELL"))).toBe(true);
    expect(buildSignalHistory("Volatility 75 Index")).toEqual(history);
  });

  it("uses dynamic discovered market context instead of falling back to V75", () => {
    const history = buildSignalHistory("deriv:cryBTCUSD", { symbol: "deriv:cryBTCUSD", name: "Bitcoin / US Dollar", group: "Cryptocurrencies", quote: "cryBTCUSD", price: 77371.807, change: 0, precision: 3, accent: "violet" });
    expect(history.symbol).toBe("deriv:cryBTCUSD");
    expect(history.records[0]?.marketName).toBe("Bitcoin / US Dollar");
    expect(history.records[0]?.entry).not.toContain("4821");
  });

  it("keeps market identity on every historical signal record", () => {
    const history = buildSignalHistory("XAUUSD");
    expect(history.records).toHaveLength(8);
    expect(history.records.every((record) => record.marketName === "Gold / US Dollar")).toBe(true);
    expect(history.records.every((record) => record.symbol === "XAUUSD")).toBe(true);
  });

  it("segments closed performance by transparent market condition labels", () => {
    const records = buildSignalHistory("EURUSD").records;
    const metrics = calculateResearchMetrics(records);
    expect(metrics.byCondition.map((metric) => metric.condition)).toEqual(["Trending", "Ranging"]);
    expect(metrics.byCondition.every((metric) => metric.closed >= 0 && metric.winRate >= 0 && metric.winRate <= 100)).toBe(true);
    expect(metrics.regimeNote).toContain("not live-validated");
  });

  it("keeps accuracy based only on closed signals", () => {
    const records = buildSignalHistory("EURUSD").records;
    const summary = calculateSignalAccuracy(records);

    expect(summary.accuracy).toBe(Math.round((summary.wins / (summary.wins + summary.losses)) * 100));
    expect(summary.open).toBe(1);
  });

  it("switches history market context", () => {
    const history = buildSignalHistory("XAUUSD");

    expect(history.records[0]?.marketName).toBe("Gold / US Dollar");
    expect(history.records[0]?.contractType).toBe("SELL");
    expect(history.records[1]?.contractType).toBe("BUY");
    expect(history.records[0]?.entry).not.toBe(history.records[0]?.takeProfit);
  });

  it("filters history through the market procedure", async () => {
    const ctx = { user: undefined, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] };
    const history = await appRouter.createCaller(ctx).market.history({ symbol: "GBPJPY" });

    expect(history.symbol).toBe("GBPJPY");
    expect(history.records.every((record) => record.symbol === "GBPJPY")).toBe(true);
  });

  it("builds an ordered cumulative equity curve and treats open signals as flat", () => {
    const records = buildSignalHistory("EURUSD").records;
    const curve = buildEquityCurve(records);

    expect(curve).toHaveLength(records.length);
    expect(curve[0]?.date).toBe("2026-08-19T00:00:00.000Z");
    expect(curve[0]?.cumulativeR).toBe(2.1);
    expect(curve[3]?.resultR).toBe(null);
    expect(curve[3]?.cumulativeR).toBe(curve[2]?.cumulativeR);
    expect(curve.at(-1)?.cumulativeR).toBe(8.5);
  });

  it("distinguishes loading, error, empty, and ready states", () => {
    const history = buildSignalHistory("EURUSD");
    expect(getSignalHistoryViewState({ isLoading: true, hasError: false })).toBe("loading");
    expect(getSignalHistoryViewState({ isLoading: false, hasError: true })).toBe("error");
    expect(getSignalHistoryViewState({ isLoading: false, hasError: false, history: { ...history, records: [], total: 0 } })).toBe("empty");
    expect(getSignalHistoryViewState({ isLoading: false, hasError: false, history })).toBe("ready");
  });
});
