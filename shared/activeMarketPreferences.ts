import type { ActiveMarketGroupFilter, ActiveMarketSort } from "./derivDiscovery";
import { MARKET_GROUPS } from "./marketAnalysis";
import type { LiveContractFilter } from "./liveSignals";

export const ACTIVE_MARKET_PREFERENCES_STORAGE_KEY = "derivscope.active-market-preferences.v1";

export type ActiveMarketPreferences = {
  query: string;
  group: ActiveMarketGroupFilter;
  sort: ActiveMarketSort;
  liveContractFilter: LiveContractFilter;
};

export const DEFAULT_ACTIVE_MARKET_PREFERENCES: ActiveMarketPreferences = {
  query: "",
  group: "all",
  sort: "default",
  liveContractFilter: "ALL",
};

const SORT_OPTIONS: ActiveMarketSort[] = ["default", "name-asc", "price-desc", "change-desc"];

function isGroup(value: unknown): value is ActiveMarketGroupFilter {
  return value === "all" || (typeof value === "string" && MARKET_GROUPS.includes(value as (typeof MARKET_GROUPS)[number]));
}

function isSort(value: unknown): value is ActiveMarketSort {
  return typeof value === "string" && SORT_OPTIONS.includes(value as ActiveMarketSort);
}

function isLiveContractFilter(value: unknown): value is LiveContractFilter {
  return value === "ALL" || value === "BUY" || value === "SELL";
}

export function parseActiveMarketPreferences(raw: string | null | undefined): ActiveMarketPreferences {
  if (!raw) return { ...DEFAULT_ACTIVE_MARKET_PREFERENCES };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_ACTIVE_MARKET_PREFERENCES };
    const candidate = parsed as Record<string, unknown>;
    return {
      query: typeof candidate.query === "string" ? candidate.query.slice(0, 80) : DEFAULT_ACTIVE_MARKET_PREFERENCES.query,
      group: isGroup(candidate.group) ? candidate.group : DEFAULT_ACTIVE_MARKET_PREFERENCES.group,
      sort: isSort(candidate.sort) ? candidate.sort : DEFAULT_ACTIVE_MARKET_PREFERENCES.sort,
      liveContractFilter: isLiveContractFilter(candidate.liveContractFilter) ? candidate.liveContractFilter : DEFAULT_ACTIVE_MARKET_PREFERENCES.liveContractFilter,
    };
  } catch {
    return { ...DEFAULT_ACTIVE_MARKET_PREFERENCES };
  }
}

export function serializeActiveMarketPreferences(preferences: ActiveMarketPreferences) {
  return JSON.stringify({
    query: preferences.query.slice(0, 80),
    group: preferences.group,
    sort: preferences.sort,
    liveContractFilter: preferences.liveContractFilter,
  });
}

export function readActiveMarketPreferences(read: (() => string | null) | null | undefined): ActiveMarketPreferences {
  try {
    return parseActiveMarketPreferences(read?.() ?? null);
  } catch {
    return { ...DEFAULT_ACTIVE_MARKET_PREFERENCES };
  }
}

export function writeActiveMarketPreferences(preferences: ActiveMarketPreferences, write: ((key: string, value: string) => void) | null | undefined) {
  try {
    write?.(ACTIVE_MARKET_PREFERENCES_STORAGE_KEY, serializeActiveMarketPreferences(preferences));
    return true;
  } catch {
    return false;
  }
}
