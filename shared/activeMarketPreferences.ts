import type { ActiveMarketGroupFilter, ActiveMarketSort } from "./derivDiscovery";
import { MARKET_GROUPS } from "./marketAnalysis";

export const ACTIVE_MARKET_PREFERENCES_STORAGE_KEY = "derivscope.active-market-preferences.v1";

export type ActiveMarketPreferences = {
  query: string;
  group: ActiveMarketGroupFilter;
  sort: ActiveMarketSort;
};

export const DEFAULT_ACTIVE_MARKET_PREFERENCES: ActiveMarketPreferences = {
  query: "",
  group: "all",
  sort: "default",
};

const SORT_OPTIONS: ActiveMarketSort[] = ["default", "name-asc", "price-desc", "change-desc"];

function isGroup(value: unknown): value is ActiveMarketGroupFilter {
  return value === "all" || (typeof value === "string" && MARKET_GROUPS.includes(value as (typeof MARKET_GROUPS)[number]));
}

function isSort(value: unknown): value is ActiveMarketSort {
  return typeof value === "string" && SORT_OPTIONS.includes(value as ActiveMarketSort);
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
