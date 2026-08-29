export const MARKET_GROUPS = ["Synthetic indices", "Forex", "Commodities", "Cryptocurrencies", "Stock indices", "Stocks", "ETFs", "Basket indices", "Other markets"] as const;
export type MarketGroup = (typeof MARKET_GROUPS)[number];

export const TIMEFRAMES = ["5m", "15m", "1h", "4h", "1D"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export type MarketDefinition = {
  symbol: string;
  name: string;
  group: MarketGroup;
  quote: string;
  price: number;
  change: number;
  precision: number;
  accent: string;
};

export const MARKETS: MarketDefinition[] = [
  {
    symbol: "Volatility 75 Index",
    name: "Volatility 75",
    group: "Synthetic indices",
    quote: "V75",
    price: 4821.65,
    change: 1.84,
    precision: 2,
    accent: "violet",
  },
  {
    symbol: "Crash 500 Index",
    name: "Crash 500",
    group: "Synthetic indices",
    quote: "C500",
    price: 731.92,
    change: -0.64,
    precision: 2,
    accent: "coral",
  },
  {
    symbol: "Boom 1000 Index",
    name: "Boom 1000",
    group: "Synthetic indices",
    quote: "B1000",
    price: 1298.4,
    change: 0.92,
    precision: 2,
    accent: "lime",
  },
  {
    symbol: "Step Index",
    name: "Step Index",
    group: "Synthetic indices",
    quote: "STEP",
    price: 923.18,
    change: 0.28,
    precision: 2,
    accent: "blue",
  },
  {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    group: "Forex",
    quote: "EURUSD",
    price: 1.08462,
    change: 0.37,
    precision: 5,
    accent: "blue",
  },
  {
    symbol: "GBPJPY",
    name: "Sterling / Yen",
    group: "Forex",
    quote: "GBPJPY",
    price: 192.46,
    change: -0.18,
    precision: 3,
    accent: "coral",
  },
  {
    symbol: "USDJPY",
    name: "US Dollar / Yen",
    group: "Forex",
    quote: "USDJPY",
    price: 147.21,
    change: 0.12,
    precision: 3,
    accent: "lime",
  },
  {
    symbol: "XAUUSD",
    name: "Gold / US Dollar",
    group: "Commodities",
    quote: "XAUUSD",
    price: 2384.8,
    change: 0.73,
    precision: 2,
    accent: "gold",
  },
  {
    symbol: "BRENT",
    name: "Brent Crude Oil",
    group: "Commodities",
    quote: "BRENT",
    price: 84.72,
    change: -0.41,
    precision: 2,
    accent: "coral",
  },
];

export type ChartPoint = {
  time: string;
  shortTime: string;
  price: number;
  ema9: number;
  ema21: number;
  vwap: number;
  rsi: number;
  volume: number;
};

export type SignalDirection = "LONG" | "SHORT" | "WAIT";
export type SignalContractType = "BUY" | "SELL" | "WAIT";

export function contractTypeForDirection(direction: SignalDirection): SignalContractType {
  if (direction === "LONG") return "BUY";
  if (direction === "SHORT") return "SELL";
  return "WAIT";
}

export type OhlcCandle = {
  epoch: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export function calculateAtr(candles: OhlcCandle[], period = 14): number | undefined {
  if (!Number.isInteger(period) || period <= 0) return undefined;
  const ordered = candles.filter((candle) => [candle.epoch, candle.open, candle.high, candle.low, candle.close].every((value) => Number.isFinite(value))).sort((left, right) => left.epoch - right.epoch);
  if (ordered.length <= period) return undefined;
  const trueRanges = ordered.slice(1).map((candle, index) => {
    const previousClose = ordered[index]?.close ?? candle.close;
    return Math.max(candle.high - candle.low, Math.abs(candle.high - previousClose), Math.abs(candle.low - previousClose));
  });
  if (trueRanges.length < period) return undefined;
  let atr = trueRanges.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  for (const trueRange of trueRanges.slice(period)) atr = ((atr * (period - 1)) + trueRange) / period;
  return Number.isFinite(atr) && atr > 0 ? atr : undefined;
}

export type DynamicSignalLevels = {
  entry: string;
  takeProfit: string;
  stopLoss: string;
};

export function calculateDynamicSignalLevels(price: number, precision: number, direction: SignalDirection, riskDistance?: number): DynamicSignalLevels | undefined {
  if (!Number.isFinite(price) || price <= 0 || direction === "WAIT") return undefined;
  const safePrecision = Math.max(0, Math.min(Math.floor(precision), 8));
  const fallbackUnit = Math.max(price * 0.003, safePrecision > 3 ? 0.00042 : 0.14);
  const unit = typeof riskDistance === "number" && Number.isFinite(riskDistance) && riskDistance > 0 ? riskDistance : fallbackUnit;
  const target = direction === "SHORT" ? price - unit * 2.1 : price + unit * 2.1;
  const stop = direction === "SHORT" ? price + unit : price - unit;
  return {
    entry: price.toFixed(safePrecision),
    takeProfit: target.toFixed(safePrecision),
    stopLoss: stop.toFixed(safePrecision),
  };
}

export function applyLiveLevelsToSignal(signal: Signal, price: number, precision: number, riskDistance?: number): Signal {
  const levels = calculateDynamicSignalLevels(price, precision, signal.direction, riskDistance);
  if (!levels) return signal;
  return { ...signal, entry: `${levels.entry} · on confirmation`, target: levels.takeProfit, stop: levels.stopLoss, takeProfit: levels.takeProfit, stopLoss: levels.stopLoss };
}

export function applyLiveSignalContext(signal: Signal, livePrice: number): Signal {
  if (!Number.isFinite(livePrice) || livePrice <= 0 || signal.direction === "WAIT") return signal;
  const entry = Number(signal.entry.split(" ·")[0]);
  const target = Number(signal.takeProfit);
  const stop = Number(signal.stopLoss);
  const rewardDistance = Math.abs(target - entry);
  if (![entry, target, stop, rewardDistance].every(Number.isFinite) || rewardDistance <= 0) return signal;
  const progress = signal.direction === "LONG" ? (livePrice - entry) / rewardDistance : (entry - livePrice) / rewardDistance;
  const liveStrength = Math.round(Math.max(0, Math.min(100, signal.strength + progress * 18)));
  return { ...signal, strength: liveStrength, confidence: liveStrength };
}

export type Signal = {
  direction: SignalDirection;
  contractType: SignalContractType;
  label: string;
  confidence: number;
  horizon: string;
  entry: string;
  target: string;
  stop: string;
  takeProfit: string;
  stopLoss: string;
  strength: number;
  advice: string;
  riskReward: string;
  thesis: string;
  checklist: string[];
};

export type IndicatorSummary = {
  trend: string;
  momentum: string;
  volatility: string;
  structure: string;
  adx: number;
  rsi: number;
  atr: string;
};

export type NewsItem = {
  source: string;
  time: string;
  title: string;
  summary: string;
  tone: "positive" | "neutral" | "caution";
};

export type EconomicEvent = {
  time: string;
  event: string;
  region: string;
  impact: "high" | "medium" | "low";
  note: string;
};

export type MarketSnapshot = {
  demoMode: true;
  generatedAt: string;
  market: MarketDefinition;
  timeframe: Timeframe;
  chart: ChartPoint[];
  signal: Signal;
  indicators: IndicatorSummary;
  news: NewsItem[];
  events: EconomicEvent[];
};

export type AlertPreferences = {
  enabled: boolean;
  market: string;
  signal: "LONG" | "SHORT" | "ANY";
  priceThreshold: number;
  thresholdDirection: "above" | "below";
  channel: "in-app" | "email";
};

export function findMarket(symbol: string) {
  return MARKETS.find((market) => market.symbol === symbol) ?? MARKETS[0];
}

export function formatPrice(value: number, precision: number) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}


export const DERIV_STREAM_SYMBOLS: Record<string, string> = {
  "Volatility 75 Index": "R_75",
  "Crash 500 Index": "C_500",
  "Boom 1000 Index": "B_1000",
  "Step Index": "stpRNG",
  EURUSD: "frxEURUSD",
  GBPJPY: "frxGBPJPY",
  USDJPY: "frxUSDJPY",
  XAUUSD: "frxXAUUSD",
  "Brent Crude Oil": "frxUKOIL",
};
