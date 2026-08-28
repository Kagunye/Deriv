import { DERIV_STREAM_SYMBOLS, MARKETS, MarketDefinition, MarketGroup, Timeframe } from "./marketAnalysis";

export type DerivActiveSymbol = {
  symbol?: string;
  display_name?: string;
  market_display_name?: string;
  submarket_display_name?: string;
  underlying_symbol?: string;
  underlying_symbol_name?: string;
  pip?: number;
  pip_size?: number;
};

export type DiscoveredMarket = MarketDefinition & {
  derivSymbol: string;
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
  const discovered = fallback.flatMap((market) => {
    const aliases = [normalize(market.name), normalize(market.symbol), normalize(market.quote)].filter(Boolean);
    const match = activeSymbols.find((item) => {
      const names = [item.display_name, item.market_display_name, item.submarket_display_name, item.underlying_symbol_name, item.underlying_symbol].map(normalize).filter(Boolean);
      return Boolean(item.symbol ?? item.underlying_symbol) && names.some((name) => aliases.some((alias) => name.includes(alias) || alias.includes(name)));
    });
    const derivSymbol = match?.symbol ?? match?.underlying_symbol;
    if (!derivSymbol) return [];
    return [{ ...market, name: match?.underlying_symbol_name || match?.display_name || market.name, quote: derivSymbol, precision: decimalPlaces(match?.pip_size ?? match?.pip, market.precision), derivSymbol }];
  });

  if (!discovered.length) return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol })), source: "FALLBACK_CATALOG" };
  return { markets: discovered, source: "DERIV_ACTIVE_SYMBOLS" };
}

export function fallbackDiscoveredMarkets(fallback: MarketDefinition[] = MARKETS): DiscoveredMarkets {
  return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol })), source: "FALLBACK_CATALOG" };
}

export function resolveMatchingDiscoveredQuote(market: DiscoveredMarket, liveQuotes: Record<string, DiscoveredLiveQuote> = {}) {
  const liveQuote = liveQuotes[market.symbol];
  return liveQuote && (!liveQuote.derivSymbol || liveQuote.derivSymbol === market.derivSymbol) && Number.isFinite(liveQuote.price) ? liveQuote : undefined;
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
