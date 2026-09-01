import { calculateDynamicSignalLevels } from "./marketAnalysis";
import type { SignalContractType } from "./marketAnalysis";
import type { DerivMarketAvailability } from "./derivDiscovery";
import type { HistoricalSignal, SignalOutcome } from "./signalHistory";

export type LiveSignalStatus = "ACTIVE" | "WAIT";
export type LiveContractFilter = "ALL" | "BUY" | "SELL";
export const LIVE_QUOTE_MAX_AGE_SECONDS = 120;

export function isLiveQuoteFresh(epoch: number, nowEpoch = Math.floor(Date.now() / 1000), maxAgeSeconds = LIVE_QUOTE_MAX_AGE_SECONDS) {
  return Number.isFinite(epoch) && epoch > 0 && epoch <= nowEpoch && nowEpoch - epoch <= maxAgeSeconds;
}

export function resolveLiveMarketStatus(status: DerivMarketAvailability | undefined, { hasCanonicalQuote, feedConnected, quoteFresh }: { hasCanonicalQuote: boolean; feedConnected: boolean; quoteFresh: boolean }): DerivMarketAvailability | undefined {
  if (status === "UNKNOWN" && hasCanonicalQuote && feedConnected && quoteFresh) return "OPEN";
  return status;
}

export function isLiveSignalEligible({ marketStatus, hasCanonicalQuote, feedConnected, quoteFresh }: { marketStatus?: DerivMarketAvailability; hasCanonicalQuote: boolean; feedConnected: boolean; quoteFresh: boolean }) {
  return marketStatus === "OPEN" && hasCanonicalQuote && feedConnected && quoteFresh;
}

export type LiveSignalRow = {
  symbol: string;
  marketName: string;
  group: string;
  currentPrice: string;
  direction: "LONG" | "SHORT" | "WAIT";
  contractType: SignalContractType;
  entry: string;
  takeProfit: string;
  stopLoss: string;
  strength: number;
  timeframe: string;
  status: LiveSignalStatus;
  updatedAt: string;
  derivSymbol?: string;
  priceSource?: "LIVE_DERIV" | "DEMO_FALLBACK";
  marketStatus?: DerivMarketAvailability;
};

export type LiveSignalsSnapshot = {
  demoMode: boolean;
  sourceStatus: "DEMO_DATA" | "LIVE_READY";
  generatedAt: string;
  rows: LiveSignalRow[];
};

export function applyMarketAvailabilityToRow(row: LiveSignalRow, marketStatus: DerivMarketAvailability): LiveSignalRow {
  return { ...row, marketStatus, status: marketStatus === "OPEN" ? row.status : "WAIT" };
}

export function applyLiveQuoteToRow(row: LiveSignalRow, livePrice: number, precision: number): LiveSignalRow {
  if (!Number.isFinite(livePrice) || livePrice <= 0) return row;
  return { ...row, currentPrice: livePrice.toFixed(Math.max(0, Math.min(Math.floor(precision), 8))) };
}

export function applyLiveLevelsToRow(row: LiveSignalRow, livePrice: number, precision: number, riskDistance?: number): LiveSignalRow {
  const levels = calculateDynamicSignalLevels(livePrice, precision, row.direction, riskDistance);
  if (!levels) return row;
  return { ...row, currentPrice: levels.entry, entry: levels.entry, takeProfit: levels.takeProfit, stopLoss: levels.stopLoss };
}

export function getLiveSignalIdentity(row: Pick<LiveSignalRow, "symbol" | "direction" | "entry" | "takeProfit" | "stopLoss">) {
  return [row.symbol, row.direction, row.entry, row.takeProfit, row.stopLoss].join("|");
}

export type LiveSignalProximity = "NEUTRAL" | "NEAR_TP" | "NEAR_SL";

export function getLiveSignalProximity(row: Pick<LiveSignalRow, "direction" | "entry" | "takeProfit" | "stopLoss">, livePrice: number, threshold = 0.25): LiveSignalProximity {
  if (!Number.isFinite(livePrice) || livePrice <= 0 || row.direction === "WAIT" || !Number.isFinite(threshold) || threshold <= 0) return "NEUTRAL";
  const entry = Number(row.entry);
  const takeProfit = Number(row.takeProfit);
  const stopLoss = Number(row.stopLoss);
  if (![entry, takeProfit, stopLoss].every(Number.isFinite)) return "NEUTRAL";
  const targetDistance = Math.abs(takeProfit - entry);
  const stopDistance = Math.abs(entry - stopLoss);
  if (targetDistance <= 0 || stopDistance <= 0) return "NEUTRAL";
  const toTarget = row.direction === "LONG" ? (takeProfit - livePrice) / targetDistance : (livePrice - takeProfit) / targetDistance;
  const toStop = row.direction === "LONG" ? (livePrice - stopLoss) / stopDistance : (stopLoss - livePrice) / stopDistance;
  const nearTarget = toTarget >= 0 && toTarget <= threshold;
  const nearStop = toStop >= 0 && toStop <= threshold;
  if (nearTarget && !nearStop) return "NEAR_TP";
  if (nearStop && !nearTarget) return "NEAR_SL";
  return "NEUTRAL";
}

export function evaluateLiveSignalOutcome(row: LiveSignalRow, livePrice: number): Exclude<SignalOutcome, "Open"> | null {
  if (!Number.isFinite(livePrice) || livePrice <= 0 || row.direction === "WAIT") return null;
  const takeProfit = Number(row.takeProfit);
  const stopLoss = Number(row.stopLoss);
  if (!Number.isFinite(takeProfit) || !Number.isFinite(stopLoss)) return null;
  if (row.direction === "LONG") {
    if (livePrice >= takeProfit) return "TP hit";
    if (livePrice <= stopLoss) return "SL hit";
  } else {
    if (livePrice <= takeProfit) return "TP hit";
    if (livePrice >= stopLoss) return "SL hit";
  }
  return null;
}

export function completedLiveSignalToHistory(row: LiveSignalRow, outcome: Exclude<SignalOutcome, "Open">, closedAt: string): HistoricalSignal {
  return { id: `live-${getLiveSignalIdentity(row)}-${closedAt}`, symbol: row.symbol, marketName: row.marketName, timeframe: row.timeframe, closedAt, direction: row.direction as "LONG" | "SHORT", contractType: row.contractType, entry: row.entry, takeProfit: row.takeProfit, stopLoss: row.stopLoss, strength: row.strength, outcome, resultR: outcome === "TP hit" ? 1 : -1, condition: row.strength >= 75 ? "Trending" : "Ranging" };
}

export function sortLiveSignals(rows: LiveSignalRow[]) {
  return [...rows].sort((a, b) => b.strength - a.strength || a.marketName.localeCompare(b.marketName));
}

export function filterLiveSignals(rows: LiveSignalRow[], contractFilter: LiveContractFilter) {
  return sortLiveSignals(contractFilter === "ALL" ? rows : rows.filter((row) => row.contractType === contractFilter));
}

export function countActiveLiveSignalFilters(contractFilter: LiveContractFilter) {
  return contractFilter === "ALL" ? 0 : 1;
}

export function getLiveSignalFilterBadgeText(contractFilter: LiveContractFilter) {
  const count = countActiveLiveSignalFilters(contractFilter);
  return `${count} active ${count === 1 ? "filter" : "filters"}`;
}
