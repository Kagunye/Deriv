import type { SignalContractType } from "./marketAnalysis";

export type SignalOutcome = "TP hit" | "SL hit" | "Open";

export type HistoricalSignal = {
  id: string;
  symbol: string;
  marketName: string;
  timeframe: string;
  closedAt: string;
  direction: "LONG" | "SHORT";
  contractType: SignalContractType;
  entry: string;
  takeProfit: string;
  stopLoss: string;
  strength: number;
  outcome: SignalOutcome;
  resultR: number | null;
};

export type EquityPoint = {
  date: string;
  label: string;
  cumulativeR: number;
  resultR: number | null;
};

export type SignalHistoryViewState = "loading" | "error" | "empty" | "ready";

export type SignalHistory = {
  demoMode: true;
  symbol: string;
  accuracy: number;
  wins: number;
  losses: number;
  open: number;
  total: number;
  records: HistoricalSignal[];
  equityCurve: EquityPoint[];
};

export function getSignalHistoryViewState({ isLoading, hasError, history }: { isLoading: boolean; hasError: boolean; history?: SignalHistory }): SignalHistoryViewState {
  if (isLoading) return "loading";
  if (hasError) return "error";
  if (!history || history.records.length === 0) return "empty";
  return "ready";
}

export function buildEquityCurve(records: HistoricalSignal[]): EquityPoint[] {
  let cumulativeR = 0;
  return [...records]
    .sort((a, b) => a.closedAt.localeCompare(b.closedAt))
    .map((record) => {
      cumulativeR = Math.round((cumulativeR + (record.resultR ?? 0)) * 100) / 100;
      return {
        date: record.closedAt,
        label: new Date(record.closedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        cumulativeR,
        resultR: record.resultR,
      };
    });
}

export function calculateSignalAccuracy(records: HistoricalSignal[]) {
  const closed = records.filter((record) => record.outcome !== "Open");
  const wins = closed.filter((record) => record.outcome === "TP hit").length;
  const losses = closed.filter((record) => record.outcome === "SL hit").length;
  return {
    accuracy: closed.length ? Math.round((wins / closed.length) * 100) : 0,
    wins,
    losses,
    open: records.length - closed.length,
    total: records.length,
  };
}
