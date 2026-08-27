import { DERIV_STREAM_SYMBOLS, MARKETS, MarketDefinition } from "./marketAnalysis";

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
    const derivSymbol = match?.underlying_symbol ?? match?.symbol;
    if (!derivSymbol) return [];
    return [{ ...market, name: match?.underlying_symbol_name || match?.display_name || market.name, quote: derivSymbol, precision: decimalPlaces(match?.pip_size ?? match?.pip, market.precision), derivSymbol }];
  });

  if (!discovered.length) return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol })), source: "FALLBACK_CATALOG" };
  return { markets: discovered, source: "DERIV_ACTIVE_SYMBOLS" };
}

export function fallbackDiscoveredMarkets(fallback: MarketDefinition[] = MARKETS): DiscoveredMarkets {
  return { markets: fallback.map((market) => ({ ...market, derivSymbol: DERIV_STREAM_SYMBOLS[market.symbol] ?? market.symbol })), source: "FALLBACK_CATALOG" };
}
