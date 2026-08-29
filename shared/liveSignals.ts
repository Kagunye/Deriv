import { calculateDynamicSignalLevels } from "./marketAnalysis";
import type { SignalContractType } from "./marketAnalysis";
import type { DerivMarketAvailability } from "./derivDiscovery";

export type LiveSignalStatus = "ACTIVE" | "WAIT";
export type LiveContractFilter = "ALL" | "BUY" | "SELL";
export const LIVE_QUOTE_MAX_AGE_SECONDS = 120;

export function isLiveQuoteFresh(epoch: number, nowEpoch = Math.floor(Date.now() / 1000), maxAgeSeconds = LIVE_QUOTE_MAX_AGE_SECONDS) {
  return Number.isFinite(epoch) && epoch > 0 && epoch <= nowEpoch && nowEpoch - epoch <= maxAgeSeconds;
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
