import { DERIV_STREAM_SYMBOLS, MARKETS, MarketDefinition, MarketGroup, Timeframe } from "./marketAnalysis";

export type DerivActiveSymbol = {
  symbol?: string;
  display_name?: string;
  market_display_name?: string;
  submarket_display_name?: string;
  underlying_symbol?: string;
  underlying_symbol_name?: string;
  underlying_symbol_type?: string;
  market?: string;
  submarket?: string;
  subgroup?: string;
  pip?: number;
  pip_size?: number;
  exchange_is_open?: number | boolean;
  is_trading_suspended?: number | boolean;
};

export type DerivMarketAvailability = "OPEN" | "CLOSED" | "SUSPENDED" | "UNKNOWN";

export type DiscoveredMarket = MarketDefinition & {
  derivSymbol: string;
  availability: DerivMarketAvailability;
};

export type DiscoveredMarkets = {
  markets: DiscoveredMarket[];
  source: "DERIV_ACTIVE_SYMBOLS" | "FALLBACK_CATALOG";
};

export type DiscoveredLiveQuote = { price: number; epoch?: number; derivSymbol?: string };

export type ActiveMarketGroupFilter = "all" | MarketGroup;
export type ActiveMarketSort = "default" | "name-asc" | "price-desc" | "change-desc";

function normalize(value: string | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function decimalPlaces(pip: number | undefined, fallback: number) {
  if (!pip || !Number.isFinite(pip) || pip >= 1) return fallback;
  return Math.max(0, Math.ceil(-Math.log10(pip)));
}

export function normalizeActiveSymbols(activeSymbols: DerivActiveSymbol[], fallback: MarketDefinition[] = MARKETS): DiscoveredMarkets {
  const usedDerivSymbols = new Set<string>();
  const discovered = fallback.flatMap((market) => {
    const aliases = [normalize(market.name), normalize(market.symbol), normalize(market.quote), normalize(DERIV_STREAM_SYMBOLS[market.symbol])].filter(Boolean);
    const rankedMatches = activeSymbols
      .map((item) => {
        const derivSymbol = activeSymbolOf(item);
        if (!derivSymbol || usedDerivSymbols.has(derivSymbol)) return undefined;
        const names = [item.display_name, item.market_display_name, item.submarket_display_name, item.underlying_symbol_name, item.symbol, item.underlying_symbol].map(normalize).filter(Boolean);
        const score = names.reduce((best, name) => Math.max(best, ...aliases.map((alias) => name === alias ? 100 : name.includes(alias) || alias.includes(name) ? 60 : 0)), 0);
        return score ? { item, derivSymbol, score } : undefined;
      })
      .filter((match): match is { item: DerivActiveSymbol; derivSymbol: string; score: number } => Boolean(match))
      .sort((left, right) => right.score - left.score || left.derivSymbol.localeCompare(right.derivSymbol));
    const best = rankedMatches[0];
    if (!best || best.score < 60 || rankedMatches[1]?.score === best.score) return [];
    usedDerivSymbols.add(best.derivSymbol);
    return [{ ...market, name: best.item.underlying_symbol_name || best.item.display_name || market.name, quote: best.derivSymbol, precision: decimalPlaces(best.item.pip_size ?? best.item.pip, market.precision), derivSymbol: best.derivSymbol, availability: getDerivMarketAvailability(best.item) }];
  });

  if (!discovered.length) return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol, availability: "UNKNOWN" as const })), source: "FALLBACK_CATALOG" };
  return { markets: discovered, source: "DERIV_ACTIVE_SYMBOLS" };
}

export function getDerivMarketAvailability(item: DerivActiveSymbol): DerivMarketAvailability {
  if (item.is_trading_suspended === 1 || item.is_trading_suspended === true) return "SUSPENDED";
  if (item.exchange_is_open === 0 || item.exchange_is_open === false) return "CLOSED";
  if (item.exchange_is_open === 1 || item.exchange_is_open === true) return "OPEN";
  return "UNKNOWN";
}

function activeSymbolOf(item: DerivActiveSymbol) {
  return item.symbol ?? item.underlying_symbol;
}

function categoryForActiveSymbol(item: DerivActiveSymbol): MarketGroup {
  const raw = normalize(item.market || item.underlying_symbol_type || item.submarket);
  if (raw.includes("synthetic") || raw.includes("derived") || raw.includes("volatility") || raw.includes("crash") || raw.includes("boom")) return "Synthetic indices";
  if (raw.includes("crypto") || raw.includes("digital")) return "Cryptocurrencies";
  if (raw.includes("forex") || raw.includes("currency")) return "Forex";
  if (raw.includes("commodit") || raw.includes("metal") || raw.includes("oil")) return "Commodities";
  if (raw.includes("stock") || raw.includes("equity") || raw.includes("share")) return "Stocks";
  if (raw.includes("index") || raw.includes("indices")) return "Stock indices";
  if (raw.includes("etf")) return "ETFs";
  if (raw.includes("basket")) return "Basket indices";
  return "Other markets";
}

function accentForCategory(group: MarketGroup, index: number) {
  const accents = group === "Synthetic indices" ? ["violet", "coral", "lime", "blue"] : group === "Forex" ? ["blue", "coral", "lime"] : group === "Commodities" ? ["gold", "coral", "lime"] : ["blue", "violet", "gold", "coral", "lime"];
  return accents[index % accents.length] ?? "blue";
}

export function normalizeAllActiveSymbols(activeSymbols: DerivActiveSymbol[], fallback: MarketDefinition[] = MARKETS): DiscoveredMarkets {
  const known = normalizeActiveSymbols(activeSymbols, fallback).markets;
  const knownByDerivSymbol = new Map(known.map((market) => [market.derivSymbol, market]));
  const seen = new Set<string>();
  const markets: DiscoveredMarket[] = [];
  activeSymbols.forEach((item, index) => {
    const derivSymbol = activeSymbolOf(item);
    if (!derivSymbol || seen.has(derivSymbol)) return;
    seen.add(derivSymbol);
    const knownMarket = knownByDerivSymbol.get(derivSymbol);
    if (knownMarket) {
      markets.push(knownMarket);
      return;
    }
    const name = item.underlying_symbol_name || item.display_name || derivSymbol;
    const group = categoryForActiveSymbol(item);
    const precision = decimalPlaces(item.pip_size ?? item.pip, 5);
    markets.push({ symbol: `deriv:${derivSymbol}`, name, group, quote: derivSymbol, price: 0, change: 0, precision, accent: accentForCategory(group, index), derivSymbol, availability: getDerivMarketAvailability(item) });
  });
  return markets.length ? { markets, source: "DERIV_ACTIVE_SYMBOLS" } : fallbackDiscoveredMarkets(fallback);
}

export function fallbackDiscoveredMarkets(fallback: MarketDefinition[] = MARKETS): DiscoveredMarkets {
  return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol, availability: "UNKNOWN" as const })), source: "FALLBACK_CATALOG" };
}

export function resolveMatchingDiscoveredQuote(market: DiscoveredMarket, liveQuotes: Record<string, DiscoveredLiveQuote> = {}) {
  const liveQuote = liveQuotes[market.symbol];
  return liveQuote && liveQuote.derivSymbol === market.derivSymbol && Number.isFinite(liveQuote.price) ? liveQuote : undefined;
}

export function resolveDiscoveredMarketPrice(market: DiscoveredMarket, liveQuotes: Record<string, DiscoveredLiveQuote> = {}) {
  return resolveMatchingDiscoveredQuote(market, liveQuotes)?.price ?? market.price;
}

const DERIV_CHART_INTERVALS: Record<Timeframe, string> = {
  "5m": "5",
  "15m": "15",
  "1h": "60",
  "4h": "240",
  "1D": "D",
};

export function getDerivChartsInterval(timeframe: Timeframe) {
  return DERIV_CHART_INTERVALS[timeframe];
}

export function getDerivChartsUrl(market: DiscoveredMarket | MarketDefinition, timeframe: Timeframe = "1h") {
  const derivSymbol = "derivSymbol" in market ? market.derivSymbol : market.symbol;
  const params = new URLSearchParams({ symbol: derivSymbol, interval: getDerivChartsInterval(timeframe) });
  return `https://charts.deriv.com/deriv?${params.toString()}`;
}

export function filterAndSortDiscoveredMarkets(markets: DiscoveredMarket[], group: ActiveMarketGroupFilter, query: string, sort: ActiveMarketSort): DiscoveredMarket[] {
  const normalizedQuery = normalize(query.trim());
  const filtered = markets.filter((market) => {
    if (group !== "all" && market.group !== group) return false;
    if (!normalizedQuery) return true;
    return [market.name, market.symbol, market.quote, market.derivSymbol].some((value) => normalize(value).includes(normalizedQuery));
  });

  if (sort === "default") return filtered;

  return [...filtered].sort((left, right) => {
    if (sort === "name-asc") {
      return left.name.localeCompare(right.name) || left.quote.localeCompare(right.quote);
    }
    if (sort === "price-desc") {
      return right.price - left.price || left.name.localeCompare(right.name);
    }
    return right.change - left.change || left.name.localeCompare(right.name);
  });
}
