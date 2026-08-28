import {
  ChartPoint,
  contractTypeForDirection,
  EconomicEvent,
  findMarket,
  MarketSnapshot,
  MarketDefinition,
  NewsItem,
  Signal,
  calculateDynamicSignalLevels,
  Timeframe,
  TIMEFRAMES,
} from "../shared/marketAnalysis";

const timeframeLabels: Record<Timeframe, string> = {
  "5m": "5 minute",
  "15m": "15 minute",
  "1h": "1 hour",
  "4h": "4 hour",
  "1D": "Daily",
};

function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function createChart(basePrice: number, precision: number, timeframe: Timeframe): ChartPoint[] {
  const seedByTimeframe: Record<Timeframe, number> = {
    "5m": 0.7,
    "15m": 1.3,
    "1h": 2.1,
    "4h": 3.7,
    "1D": 6.4,
  };
  const amplitude = Math.max(basePrice * 0.0022, precision > 3 ? 0.00018 : 0.08);
  const points: ChartPoint[] = [];
  let last = basePrice - amplitude * 1.4;

  for (let index = 0; index < 52; index += 1) {
    const wave = Math.sin(index / 4.2 + seedByTimeframe[timeframe]) * amplitude * 0.56;
    const trend = index * amplitude * 0.022;
    const pullback = index > 34 ? Math.cos(index / 2.6) * amplitude * 0.24 : 0;
    const close = round(basePrice + wave + trend + pullback, precision);
    last = close;
    const ema9 = round(basePrice + Math.sin(index / 5 + 0.4) * amplitude * 0.35 + index * amplitude * 0.018, precision);
    const ema21 = round(basePrice - amplitude * 0.35 + Math.sin(index / 7) * amplitude * 0.22 + index * amplitude * 0.012, precision);
    const vwap = round(basePrice - amplitude * 0.13 + index * amplitude * 0.015, precision);
    const rsi = round(53 + Math.sin(index / 5.2) * 8 + (index > 36 ? 3 : 0), 1);
    const volume = Math.round(32 + Math.abs(Math.sin(index / 2.4)) * 46 + (index % 9 === 0 ? 24 : 0));
    const minutesAgo = (51 - index) * (timeframe === "1D" ? 1440 : timeframe === "4h" ? 240 : timeframe === "1h" ? 60 : timeframe === "15m" ? 15 : 5);
    const date = new Date(Date.now() - minutesAgo * 60_000);
    points.push({
      time: date.toISOString(),
      shortTime: date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
      price: close,
      ema9,
      ema21,
      vwap,
      rsi,
      volume,
    });
  }

  // Keep the last candle anchored to the selected market quote for a useful demo.
  const delta = round(basePrice - last, precision);
  return points.map((point) => ({
    ...point,
    price: round(point.price + delta, precision),
    ema9: round(point.ema9 + delta, precision),
    ema21: round(point.ema21 + delta, precision),
    vwap: round(point.vwap + delta, precision),
  }));
}

function createSignal(symbol: string, price: number, precision: number, timeframe: Timeframe): Signal {
  const isShort = symbol.includes("Crash") || symbol === "GBPJPY" || symbol === "BRENT";
  const confidence = isShort ? 74 : symbol.includes("Volatility") ? 82 : 78;
  const direction = confidence >= 70 ? (isShort ? "SHORT" : "LONG") : "WAIT";
  const levels = calculateDynamicSignalLevels(price, precision, direction);
  const entry = levels?.entry ?? round(price, precision).toFixed(precision);
  const target = levels?.takeProfit ?? entry;
  const stop = levels?.stopLoss ?? entry;

  return {
    direction,
    contractType: contractTypeForDirection(direction),
    label: confidence >= 70 ? (isShort ? "Bearish continuation" : "Trend continuation") : "No clean setup",
    confidence,
    horizon: timeframe === "5m" || timeframe === "15m" ? "Next 2–6 candles" : "Next 1–3 sessions",
    entry: `${entry} · on confirmation`,
    target,
    stop,
    takeProfit: target,
    stopLoss: stop,
    strength: confidence,
    advice: isShort
      ? "Wait for a retest and rejection before entry; keep risk defined at the stop and avoid chasing momentum."
      : "Wait for a confirmed close above structure before entry; size to the stop and avoid chasing an extended candle.",
    riskReward: "1 : 2.1",
    thesis: isShort
      ? "Lower highs remain intact while momentum rolls over beneath the session VWAP. Wait for a clean retest before considering continuation."
      : "Price is holding above the fast EMA with constructive momentum. A close above the local range keeps continuation pressure in control.",
    checklist: isShort
      ? ["Lower-high structure is valid", "RSI below 50 on the signal candle", "Do not chase an extended red candle"]
      : ["Fast EMA above slow EMA", "Momentum is positive but not overextended", "Prefer a close above the range high"],
  };
}

function createIndicators(symbol: string): MarketSnapshot["indicators"] {
  const bearish = symbol.includes("Crash") || symbol === "GBPJPY" || symbol === "BRENT";
  return {
    trend: bearish ? "Bearish · aligned" : "Bullish · aligned",
    momentum: bearish ? "Cooling" : "Constructive",
    volatility: symbol.includes("Volatility") ? "Elevated" : "Balanced",
    structure: bearish ? "Lower highs" : "Higher lows",
    adx: bearish ? 27.4 : 31.8,
    rsi: bearish ? 46.2 : 58.7,
    atr: symbol.includes("Volatility") ? "1.82%" : "0.64%",
  };
}

function createNews(symbol: string): NewsItem[] {
  const isSynthetic = symbol.includes("Index") || symbol.includes("Crash") || symbol.includes("Boom") || symbol === "Step Index";
  return isSynthetic
    ? [
        { source: "Deriv desk", time: "12 min ago", title: "Synthetic momentum remains directional", summary: "The current impulse is holding above its short-term trend filter; watch the next pullback for confirmation.", tone: "positive" },
        { source: "Signal wire", time: "38 min ago", title: "Range expansion raises execution risk", summary: "Wider candles are rewarding patience. Confirmation entries are preferred over market chasing.", tone: "caution" },
        { source: "Market context", time: "1 hr ago", title: "No scheduled macro releases", summary: "Synthetic markets are currently driven by their own generated price action rather than a macro calendar.", tone: "neutral" },
      ]
    : [
        { source: "Macro wire", time: "18 min ago", title: "Dollar basket steadies ahead of data", summary: "Major FX pairs are consolidating as traders wait for the next high-impact macro catalyst.", tone: "neutral" },
        { source: "Rates monitor", time: "44 min ago", title: "Front-end yields remain the key driver", summary: "Short-dated rate expectations continue to shape intraday moves across USD majors.", tone: "caution" },
        { source: "Flow desk", time: "1 hr ago", title: "Liquidity is strongest through London overlap", summary: "Execution quality may improve during the overlap; use the calendar to manage event exposure.", tone: "positive" },
      ];
}

function createEvents(symbol: string): EconomicEvent[] {
  const isSynthetic = symbol.includes("Index") || symbol.includes("Crash") || symbol.includes("Boom") || symbol === "Step Index";
  if (isSynthetic) {
    return [
      { time: "Now", event: "Synthetic market session", region: "Deriv", impact: "low", note: "Price action is generated continuously; no macro catalyst." },
      { time: "14:00", event: "US Consumer Confidence", region: "USD", impact: "high", note: "Potential risk sentiment spillover for correlated FX context." },
      { time: "16:30", event: "Crude Oil Inventories", region: "USD", impact: "medium", note: "Relevant for broader risk and commodity sentiment." },
    ];
  }
  return [
    { time: "14:00", event: "US Consumer Confidence", region: "USD", impact: "high", note: "Watch for volatility around the release." },
    { time: "15:30", event: "Fed speaker", region: "USD", impact: "medium", note: "Rates commentary may influence dollar pairs." },
    { time: "Tomorrow", event: "Eurozone CPI flash", region: "EUR", impact: "high", note: "Keep risk smaller into the print." },
  ];
}

export function buildMarketSnapshot(symbol: string, timeframe: Timeframe, marketOverride?: MarketDefinition): MarketSnapshot {
  const market = marketOverride?.symbol === symbol ? marketOverride : findMarket(symbol);
  const safeTimeframe = TIMEFRAMES.includes(timeframe) ? timeframe : "1h";
  return {
    demoMode: true,
    generatedAt: new Date().toISOString(),
    market,
    timeframe: safeTimeframe,
    chart: createChart(market.price, market.precision, safeTimeframe),
    signal: createSignal(market.symbol, market.price, market.precision, safeTimeframe),
    indicators: createIndicators(market.symbol),
    news: createNews(market.symbol),
    events: createEvents(market.symbol),
  };
}
