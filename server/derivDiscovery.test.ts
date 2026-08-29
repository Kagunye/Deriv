import { describe, expect, it } from "vitest";
import { filterAndSortDiscoveredMarkets, fallbackDiscoveredMarkets, getDerivChartsInterval, getDerivChartsUrl, getDerivMarketAvailability, normalizeActiveSymbols, normalizeAllActiveSymbols, resolveDiscoveredMarketPrice } from "../shared/derivDiscovery";
import { parseDerivActiveSymbolsMessage } from "../client/src/lib/derivStream";
import { MARKETS } from "../shared/marketAnalysis";

describe("Deriv active-symbol discovery", () => {
  it("parses the active_symbols response and maps supported markets", () => {
    const symbols = parseDerivActiveSymbolsMessage(JSON.stringify({ msg_type: "active_symbols", active_symbols: [
      { symbol: "1HZ75V", underlying_symbol: "R_75", underlying_symbol_name: "Volatility 75 (1s) Index", pip_size: 0.01 },
      { underlying_symbol: "frxEURUSD", underlying_symbol_name: "EUR/USD", pip_size: 0.00001 },
      { underlying_symbol: "1HZ75V", underlying_symbol_name: "Duplicate Volatility 75", pip_size: 0.01 },
      { underlying_symbol: "CRASH500", underlying_symbol_name: "Crash 500 Index", pip_size: 0.01 },
      { underlying_symbol: "frxGBPJPY", underlying_symbol_name: "GBP/JPY", pip_size: 0.001 },
      { underlying_symbol: "frxXAUUSD", underlying_symbol_name: "Gold/USD", pip_size: 0.01 },
    ] }));
    expect(symbols).toHaveLength(6);
    const normalized = normalizeActiveSymbols(symbols ?? [], MARKETS);
    expect(normalized.source).toBe("DERIV_ACTIVE_SYMBOLS");
    expect(normalized.markets.map((market) => market.symbol)).toEqual(["Volatility 75 Index", "Crash 500 Index", "EURUSD", "GBPJPY", "XAUUSD"]);
    expect(normalized.markets.find((market) => market.symbol === "Volatility 75 Index")?.group).toBe("Synthetic indices");
    expect(normalized.markets.find((market) => market.symbol === "EURUSD")?.group).toBe("Forex");
    expect(normalized.markets.find((market) => market.symbol === "XAUUSD")?.group).toBe("Commodities");
    expect(normalized.markets[0]?.derivSymbol).toBe("1HZ75V");
    expect(normalized.markets[0]?.quote).toBe("1HZ75V");
    expect(normalized.markets.find((market) => market.symbol === "EURUSD")?.precision).toBe(5);
  });

  it("normalizes the full official active-symbol universe and keeps dynamic categories", () => {
    const normalized = normalizeAllActiveSymbols([
      { underlying_symbol: "frxEURUSD", underlying_symbol_name: "EUR/USD", underlying_symbol_type: "forex", market: "forex", pip_size: 0.00001 },
      { underlying_symbol: "cryBTCUSD", underlying_symbol_name: "Bitcoin / US Dollar", underlying_symbol_type: "cryptocurrency", market: "cryptocurrency", pip_size: 0.01 },
      { underlying_symbol: "OTC_FAKE", underlying_symbol_name: "Unsupported Example", underlying_symbol_type: "other", market: "other", pip_size: 0.1 },
      { underlying_symbol: "cryBTCUSD", underlying_symbol_name: "Duplicate Bitcoin", underlying_symbol_type: "cryptocurrency", market: "cryptocurrency", pip_size: 0.01 },
    ], MARKETS);
    expect(normalized.source).toBe("DERIV_ACTIVE_SYMBOLS");
    expect(normalized.markets.map((market) => market.derivSymbol)).toEqual(["frxEURUSD", "cryBTCUSD", "OTC_FAKE"]);
    expect(normalized.markets.find((market) => market.derivSymbol === "frxEURUSD")?.symbol).toBe("EURUSD");
    expect(normalized.markets.find((market) => market.derivSymbol === "cryBTCUSD")?.group).toBe("Cryptocurrencies");
    expect(normalized.markets.find((market) => market.derivSymbol === "OTC_FAKE")?.price).toBe(0);
  });

  it("falls back to the curated catalog when the response has no supported markets", () => {
    const normalized = normalizeActiveSymbols([{ underlying_symbol: "UNKNOWN", underlying_symbol_name: "Unsupported market" }], MARKETS);
    expect(normalized.source).toBe("FALLBACK_CATALOG");
    expect(normalized.markets).toHaveLength(MARKETS.length);
    expect(normalized.markets[0]?.derivSymbol).toBe("R_75");
  });

  it("maps Deriv exchange and suspension fields to safe market availability states", () => {
    expect(getDerivMarketAvailability({ exchange_is_open: 1, is_trading_suspended: 0 })).toBe("OPEN");
    expect(getDerivMarketAvailability({ exchange_is_open: 0, is_trading_suspended: 0 })).toBe("CLOSED");
    expect(getDerivMarketAvailability({ exchange_is_open: 1, is_trading_suspended: 1 })).toBe("SUSPENDED");
    expect(getDerivMarketAvailability({})).toBe("UNKNOWN");
  });

  it("resolves a discovered live price only through the internal key and exact canonical Deriv symbol", () => {
    const discovered = normalizeActiveSymbols([{ symbol: "1HZ75V", underlying_symbol: "R_75", underlying_symbol_name: "Volatility 75 (1s) Index", pip_size: 0.01 }], MARKETS).markets[0];
    expect(discovered).toBeDefined();
    if (!discovered) return;
    expect(resolveDiscoveredMarketPrice(discovered, { [discovered.symbol]: { price: 6333.67, derivSymbol: discovered.derivSymbol } })).toBe(6333.67);
    expect(resolveDiscoveredMarketPrice(discovered, { [discovered.symbol]: { price: 6333.67 } })).toBe(discovered.price);
    expect(resolveDiscoveredMarketPrice(discovered, { [discovered.symbol]: { price: 4821.65, derivSymbol: "R_75" } })).toBe(discovered.price);
  });

  it("resolves live Deriv prices by market symbol and falls back safely", () => {
    const market = fallbackDiscoveredMarkets(MARKETS).markets[0];
    expect(market).toBeDefined();
    if (!market) return;
    expect(resolveDiscoveredMarketPrice(market, { [market.symbol]: { price: 4822.12, derivSymbol: market.derivSymbol } })).toBe(4822.12);
    expect(resolveDiscoveredMarketPrice(market, { [market.symbol]: { price: 4822.12 } })).toBe(market.price);
    expect(resolveDiscoveredMarketPrice(market, { [market.symbol]: { price: 4822.12, derivSymbol: "WRONG_SYMBOL" } })).toBe(market.price);
    expect(resolveDiscoveredMarketPrice(market, { [market.symbol]: { price: Number.NaN, derivSymbol: market.derivSymbol } })).toBe(market.price);
    expect(resolveDiscoveredMarketPrice(market)).toBe(market.price);
  });

  it("does not reuse one active Deriv symbol for multiple internal markets", () => {
    const normalized = normalizeActiveSymbols([
      { symbol: "1HZ75V", underlying_symbol_name: "Volatility 75 Index", pip_size: 0.01 },
      { symbol: "1HZ75V", underlying_symbol_name: "Volatility 75 (1s) Index", pip_size: 0.01 },
    ], MARKETS);
    expect(new Set(normalized.markets.map((market) => market.derivSymbol)).size).toBe(normalized.markets.length);
  });

  it("builds Deriv Charts links from the canonical symbol", () => {
    const discovered = normalizeActiveSymbols([{ symbol: "1HZ75V", underlying_symbol: "R_75", underlying_symbol_name: "Volatility 75 (1s) Index", pip_size: 0.01 }], MARKETS).markets[0];
    expect(discovered).toBeDefined();
    if (!discovered) return;
    expect(getDerivChartsInterval("5m")).toBe("5");
    expect(getDerivChartsInterval("15m")).toBe("15");
    expect(getDerivChartsInterval("1h")).toBe("60");
    expect(getDerivChartsInterval("4h")).toBe("240");
    expect(getDerivChartsInterval("1D")).toBe("D");
    expect(getDerivChartsUrl(discovered, "4h")).toBe("https://charts.deriv.com/deriv?symbol=1HZ75V&interval=240");
    expect(getDerivChartsUrl(fallbackDiscoveredMarkets(MARKETS).markets[0]!, "5m")).toBe("https://charts.deriv.com/deriv?symbol=R_75&interval=5");
  });

  it("filters by market metadata and sorts results deterministically", () => {
    const markets = fallbackDiscoveredMarkets(MARKETS).markets;
    expect(filterAndSortDiscoveredMarkets(markets, "all", "frxeurusd", "default").map((market) => market.symbol)).toEqual(["EURUSD"]);
    expect(filterAndSortDiscoveredMarkets(markets, "Forex", "", "name-asc").map((market) => market.symbol)).toEqual(["EURUSD", "GBPJPY", "USDJPY"]);
    expect(filterAndSortDiscoveredMarkets(markets, "all", "", "price-desc")[0]?.symbol).toBe("Volatility 75 Index");
    expect(filterAndSortDiscoveredMarkets(markets, "all", "", "change-desc")[0]?.symbol).toBe("Volatility 75 Index");
  });
});
