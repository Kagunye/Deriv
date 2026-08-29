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
  condition: "Trending" | "Ranging";
};

export type EquityPoint = {
  date: string;
  label: string;
  cumulativeR: number;
  resultR: number | null;
};

export type SignalHistoryViewState = "loading" | "error" | "empty" | "ready";

export type ConditionResearchMetric = { condition: "Trending" | "Ranging"; closed: number; wins: number; losses: number; winRate: number; resultR: number };
export type SignalHistoryMetrics = {
  maxDrawdownR: number;
  maxLossStreak: number;
  closedWinRate: number;
  regimeNote: string;
  byCondition: ConditionResearchMetric[];
};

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
  metrics: SignalHistoryMetrics;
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

export function calculateResearchMetrics(records: HistoricalSignal[]): SignalHistoryMetrics {
  let equity = 0;
  let peak = 0;
  let maxDrawdownR = 0;
  let lossStreak = 0;
  let maxLossStreak = 0;
  for (const record of [...records].sort((a, b) => a.closedAt.localeCompare(b.closedAt))) {
    if (record.resultR === null) continue;
    equity = Math.round((equity + record.resultR) * 100) / 100;
    peak = Math.max(peak, equity);
    maxDrawdownR = Math.max(maxDrawdownR, Math.round((peak - equity) * 100) / 100);
    lossStreak = record.resultR < 0 ? lossStreak + 1 : 0;
    maxLossStreak = Math.max(maxLossStreak, lossStreak);
  }
  const closed = records.filter((record) => record.resultR !== null);
  const wins = closed.filter((record) => (record.resultR ?? 0) > 0).length;
  const byCondition = (["Trending", "Ranging"] as const).map((condition) => {
    const segment = records.filter((record) => record.condition === condition && record.resultR !== null);
    const segmentWins = segment.filter((record) => (record.resultR ?? 0) > 0).length;
    return { condition, closed: segment.length, wins: segmentWins, losses: segment.length - segmentWins, winRate: segment.length ? Math.round((segmentWins / segment.length) * 100) : 0, resultR: Math.round(segment.reduce((sum, record) => sum + (record.resultR ?? 0), 0) * 100) / 100 };
  });
  return { maxDrawdownR, maxLossStreak, closedWinRate: closed.length ? Math.round((wins / closed.length) * 100) : 0, regimeNote: "Demo sample; condition labels are not live-validated.", byCondition };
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
