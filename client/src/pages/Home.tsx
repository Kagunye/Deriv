import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { connectDerivCandleStream, connectDerivTickStream, discoverDerivActiveSymbols, selectCandleSubscriptions } from "@/lib/derivStream";
import type { DerivStreamStatus } from "@/lib/derivStream";
import { fallbackDiscoveredMarkets, filterAndSortDiscoveredMarkets, getDerivChartsUrl, normalizeAllActiveSymbols, resolveDiscoveredMarketPrice, resolveMatchingDiscoveredQuote } from "../../../shared/derivDiscovery";
import type { ActiveMarketGroupFilter, ActiveMarketSort, DiscoveredMarket } from "../../../shared/derivDiscovery";
import { ACTIVE_MARKET_PREFERENCES_STORAGE_KEY, readActiveMarketPreferences, writeActiveMarketPreferences } from "../../../shared/activeMarketPreferences";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BellRing,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  ExternalLink,
  Gauge,
  LineChart,
  Lightbulb,
  LockKeyhole,
  Menu,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertPreferences,
  applyLiveSignalContext,
  calculateAtr,
  formatPrice,
  MarketDefinition,
  MarketGroup,
  MARKETS,
  TIMEFRAMES,
  Timeframe,
} from "../../../shared/marketAnalysis";
import {
  ALERT_STORAGE_KEY,
  parseAlertPreferences,
  serializeAlertPreferences,
  updateAlertPreferences,
} from "../../../shared/alertPreferences";
import type { AiMarketSummary } from "../../../shared/aiSummary";
import { buildEquityCurve, calculateResearchMetrics, calculateSignalAccuracy, getSignalHistoryViewState } from "../../../shared/signalHistory";
import { calculatePositionSize } from "../../../shared/riskManagement";
import type { SignalHistory } from "../../../shared/signalHistory";
import { applyLiveLevelsToRow, applyLiveQuoteToRow, applyMarketAvailabilityToRow, completedLiveSignalToHistory, countActiveLiveSignalFilters, evaluateLiveSignalOutcome, filterLiveSignals, getLiveSignalFilterBadgeText, getLiveSignalIdentity, getLiveSignalProximity, isLiveQuoteFresh, isLiveSignalEligible, resolveLiveMarketStatus } from "../../../shared/liveSignals";
import type { LiveContractFilter, LiveSignalsSnapshot, LiveSignalRow } from "../../../shared/liveSignals";
import { evaluateBrowserAlerts, LIVE_ALERTS_STORAGE_KEY, normalizeBrowserPermission, parseBrowserAlerts, serializeBrowserAlerts, upsertBrowserAlert } from "../../../shared/browserAlerts";
import type { BrowserAlert, BrowserPermission } from "../../../shared/browserAlerts";
import { scoreAndSortEvents } from "../../../shared/eventScoring";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";

const initialAlert: AlertPreferences = {
  enabled: false,
  market: MARKETS[0].symbol,
  signal: "LONG",
  priceThreshold: MARKETS[0].price,
  thresholdDirection: "above",
  channel: "in-app",
};

const navItems = [
  { label: "Overview", icon: LineChart, active: true },
  { label: "Watchlist", icon: Target, active: false },
  { label: "Alerts", icon: Bell, active: false },
];

const groupLabels: Record<string, string> = {
  "Synthetic indices": "Synthetic indices",
  Forex: "Forex majors",
  Commodities: "Commodities",
  "Cryptocurrencies": "Cryptocurrencies",
  "Stock indices": "Stock indices",
  Stocks: "Stocks",
  ETFs: "ETFs",
  "Basket indices": "Basket indices",
  "Other markets": "Other markets",
};

function formatDisplayPrice(value: number, precision: number) {
  return value > 0 && Number.isFinite(value) ? formatPrice(value, precision) : "Awaiting quote";
}

function formatCompactPrice(value: number, precision: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toFixed(Math.min(precision, 4));
}

function getToneClass(tone: "positive" | "neutral" | "caution") {
  if (tone === "positive") return "tone-positive";
  if (tone === "caution") return "tone-caution";
  return "tone-neutral";
}

function getMarketInitials(market: MarketDefinition) {
  if (market.symbol === "XAUUSD") return "AU";
  if (market.group === "Synthetic indices") return market.quote.slice(0, 2);
  return market.quote.slice(0, 2);
}

export default function Home() {
  const [symbol, setSymbol] = useState(MARKETS[0].symbol);
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const [activeNav, setActiveNav] = useState("Overview");
  const [alertOpen, setAlertOpen] = useState(false);
  const [alert, setAlert] = useState<AlertPreferences>(initialAlert);
  const [eventScoreFilter, setEventScoreFilter] = useState<"all" | "50" | "75">("all");
  const [eventSort, setEventSort] = useState<"high" | "low">("high");
  const [storedMarketPreferences] = useState(() => readActiveMarketPreferences(typeof window === "undefined" ? null : () => window.localStorage.getItem(ACTIVE_MARKET_PREFERENCES_STORAGE_KEY)));
  const [marketQuery, setMarketQuery] = useState(storedMarketPreferences.query);
  const [marketGroupFilter, setMarketGroupFilter] = useState<ActiveMarketGroupFilter>(storedMarketPreferences.group);
  const [marketSort, setMarketSort] = useState<ActiveMarketSort>(storedMarketPreferences.sort);
  const [liveContractFilter, setLiveContractFilter] = useState<LiveContractFilter>(storedMarketPreferences.liveContractFilter);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState("just now");
  const [liveAlerts, setLiveAlerts] = useState<BrowserAlert[]>([]);
  const [browserPermission, setBrowserPermission] = useState<BrowserPermission>("default");
  const [liveQuotes, setLiveQuotes] = useState<Record<string, { price: number; epoch: number; derivSymbol?: string }>>({});
  const [liveAtrBySymbol, setLiveAtrBySymbol] = useState<Record<string, number>>({});
  const livePlanByIdentity = useRef<Record<string, LiveSignalRow>>({});
  const [completedLiveHistory, setCompletedLiveHistory] = useState<import("../../../shared/signalHistory").HistoricalSignal[]>([]);
  const [liveFeedStatus, setLiveFeedStatus] = useState<DerivStreamStatus>("connecting");
  const [availableMarkets, setAvailableMarkets] = useState<DiscoveredMarket[]>(() => fallbackDiscoveredMarkets().markets);
  const [discoveryStatus, setDiscoveryStatus] = useState<DerivStreamStatus>("connecting");
  const [accountBalance, setAccountBalance] = useState(10000);
  const [riskPercent, setRiskPercent] = useState(1);

  const discoveredCurrentMarket = availableMarkets.find((market) => market.symbol === symbol);
  const queryInput = useMemo(() => ({ symbol, timeframe, market: discoveredCurrentMarket }), [discoveredCurrentMarket, symbol, timeframe]);
  const historyInput = useMemo(() => ({ symbol, market: discoveredCurrentMarket }), [discoveredCurrentMarket, symbol]);
  const snapshotQuery = trpc.market.snapshot.useQuery(queryInput);
  const historyQuery = trpc.market.history.useQuery(historyInput);
  const liveSignalsQuery = trpc.market.liveSignals.useQuery(undefined, { refetchInterval: 15000, staleTime: 0 });
  const liveCandidateRows = useMemo(() => {
    if (!liveSignalsQuery.data) return [];
    return liveSignalsQuery.data.rows.flatMap((row) => {
      const discoveredMarket = availableMarkets.find((market) => market.symbol === row.symbol);
      const liveQuote = liveQuotes[row.symbol];
      const quoteFresh = liveQuote ? isLiveQuoteFresh(liveQuote.epoch) : false;
      const matchesCanonicalSymbol = Boolean(discoveredMarket?.derivSymbol && liveQuote?.derivSymbol === discoveredMarket.derivSymbol);
      const resolvedMarketStatus = resolveLiveMarketStatus(discoveredMarket?.availability, { hasCanonicalQuote: matchesCanonicalSymbol, feedConnected: liveFeedStatus === "connected", quoteFresh });
      const canonicalRow = discoveredMarket ? applyMarketAvailabilityToRow({ ...row, marketName: discoveredMarket.name, group: discoveredMarket.group, derivSymbol: discoveredMarket.derivSymbol }, resolvedMarketStatus ?? discoveredMarket.availability) : row;
      const eligible = isLiveSignalEligible({ marketStatus: canonicalRow.marketStatus, hasCanonicalQuote: matchesCanonicalSymbol, feedConnected: liveFeedStatus === "connected", quoteFresh });
      if (!eligible) {
        return [];
      }
      const precision = discoveredMarket?.precision ?? 5;
      const planIdentity = getLiveSignalIdentity(canonicalRow);
      const fixedPlan = livePlanByIdentity.current[planIdentity] ?? applyLiveLevelsToRow(canonicalRow, liveQuote.price, precision, liveAtrBySymbol[row.symbol]);
      if (!livePlanByIdentity.current[planIdentity]) livePlanByIdentity.current[planIdentity] = fixedPlan;
      const liveRow = applyLiveQuoteToRow(fixedPlan, liveQuote.price, precision);
      return [{ ...liveRow, priceSource: "LIVE_DERIV" as const, updatedAt: new Date(liveQuote.epoch * 1000).toISOString() }];
    });
  }, [availableMarkets, liveAtrBySymbol, liveFeedStatus, liveQuotes, liveSignalsQuery.data]);
  useEffect(() => {
    if (!liveCandidateRows.length) return;
    const alreadyCompleted = new Set(completedLiveHistory.map((record) => getLiveSignalIdentity(record)));
    const completed = liveCandidateRows.flatMap((row) => {
      const outcome = evaluateLiveSignalOutcome(row, Number(row.currentPrice));
      const identity = getLiveSignalIdentity(row);
      if (!outcome || alreadyCompleted.has(identity)) return [];
      return [completedLiveSignalToHistory(row, outcome, row.updatedAt)];
    });
    if (!completed.length) return;
    setCompletedLiveHistory((current) => [...current, ...completed]);
    completed.forEach((record) => toast.success(`${record.marketName} moved to history`, { description: `${record.outcome} at ${record.closedAt ? new Date(record.closedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "live price"} · ${record.resultR && record.resultR > 0 ? "+" : ""}${record.resultR}R` }));
  }, [completedLiveHistory, liveCandidateRows]);
  const liveSignals = useMemo(() => {
    if (!liveSignalsQuery.data) return undefined;
    const completedIds = new Set(completedLiveHistory.map((record) => getLiveSignalIdentity(record)));
    return {
      ...liveSignalsQuery.data,
      demoMode: liveFeedStatus !== "connected",
      sourceStatus: liveFeedStatus === "connected" ? "LIVE_READY" as const : "DEMO_DATA" as const,
      rows: liveCandidateRows.filter((row) => !completedIds.has(getLiveSignalIdentity(row))),
    };
  }, [completedLiveHistory, liveCandidateRows, liveFeedStatus, liveSignalsQuery.data]);
  const historyWithLiveCompletions = useMemo(() => {
    if (!historyQuery.data || !completedLiveHistory.length) return historyQuery.data;
    const records = [...historyQuery.data.records, ...completedLiveHistory];
    const accuracy = calculateSignalAccuracy(records);
    return { ...historyQuery.data, ...accuracy, records, equityCurve: buildEquityCurve(records), metrics: calculateResearchMetrics(records) };
  }, [completedLiveHistory, historyQuery.data]);
  const aiSummaryQuery = trpc.market.aiSummary.useQuery(queryInput, { enabled: false, retry: 1 });
  const snapshot = snapshotQuery.data;
  const currentMarket = discoveredCurrentMarket ?? snapshot?.market ?? MARKETS[0];
  const selectedLiveQuote = discoveredCurrentMarket ? resolveMatchingDiscoveredQuote(discoveredCurrentMarket, liveQuotes) : liveQuotes[symbol];
  const selectedMarketPrecision = currentMarket.precision;
  const derivChartsUrl = getDerivChartsUrl(discoveredCurrentMarket ?? currentMarket, timeframe);
  const isLiveConnected = liveFeedStatus === "connected";
  const aiEventScores = aiSummaryQuery.data?.eventScores;
  const visibleEvents = useMemo(() => snapshot ? scoreAndSortEvents(snapshot.events, aiEventScores, eventScoreFilter, eventSort) : [], [aiEventScores, eventScoreFilter, eventSort, snapshot]);

  useEffect(() => {
    writeActiveMarketPreferences({ query: marketQuery, group: marketGroupFilter, sort: marketSort, liveContractFilter }, typeof window === "undefined" ? null : (key, value) => window.localStorage.setItem(key, value));
  }, [liveContractFilter, marketGroupFilter, marketQuery, marketSort]);

  useEffect(() => {
    const saved = parseAlertPreferences(window.localStorage.getItem(ALERT_STORAGE_KEY));
    if (saved) setAlert(saved);
    setLiveAlerts(parseBrowserAlerts(window.localStorage.getItem(LIVE_ALERTS_STORAGE_KEY)));
    setBrowserPermission(normalizeBrowserPermission("Notification" in window, "Notification" in window ? Notification.permission : undefined));
  }, []);

  useEffect(() => {
    const subscriptions = availableMarkets.map((market) => ({ internalSymbol: market.symbol, derivSymbol: market.derivSymbol }));
    const stream = connectDerivTickStream(subscriptions, (tick) => setLiveQuotes((current) => ({ ...current, [tick.symbol]: { price: tick.quote, epoch: tick.epoch, derivSymbol: tick.derivSymbol } })), setLiveFeedStatus);
    const candleSubscriptions = selectCandleSubscriptions(subscriptions, symbol);
    const candleStream = connectDerivCandleStream(candleSubscriptions, ({ symbol: marketSymbol, candles }) => setLiveAtrBySymbol((current) => ({ ...current, [marketSymbol]: calculateAtr(candles) ?? current[marketSymbol] })), () => undefined);
    return () => { stream.close(); candleStream.close(); };
  }, [availableMarkets, symbol]);

  useEffect(() => {
    const discovery = discoverDerivActiveSymbols((symbols) => {
      const normalized = normalizeAllActiveSymbols(symbols);
      setAvailableMarkets(normalized.markets);
      setDiscoveryStatus(normalized.source === "DERIV_ACTIVE_SYMBOLS" ? "connected" : "error");
    }, setDiscoveryStatus);
    return () => discovery.close();
  }, []);

  useEffect(() => {
    if (browserPermission !== "granted" || !liveSignals) return;
    const { triggered, nextAlerts } = evaluateBrowserAlerts(liveAlerts, liveSignals.rows);
    if (!triggered.length) return;
    setLiveAlerts(nextAlerts);
    window.localStorage.setItem(LIVE_ALERTS_STORAGE_KEY, serializeBrowserAlerts(nextAlerts));
    triggered.forEach((alert) => {
      const row = liveSignals?.rows.find((candidate) => candidate.symbol === alert.symbol);
      if (row && browserPermission === "granted" && "Notification" in window) new Notification(`Entry reached · ${row.marketName}`, { body: `${row.derivSymbol ?? row.symbol} · ${row.direction} setup is near ${row.entry}. Review TP ${row.takeProfit} and SL ${row.stopLoss}.` });
      toast.success(`Entry reached · ${alert.marketName}`, { description: `The ${alert.direction} signal is near its configured entry.` });
    });
  }, [browserPermission, liveAlerts, liveSignals]);

  useEffect(() => {
    setAlert((current) => updateAlertPreferences(current, { market: symbol, priceThreshold: current.market === symbol ? current.priceThreshold : selectedLiveQuote?.price ?? currentMarket.price }));
  }, [currentMarket.price, selectedLiveQuote?.price, symbol]);

  useEffect(() => {
    if (!snapshotQuery.isFetching) setLastRefreshed("just now");
  }, [snapshotQuery.isFetching, symbol, timeframe]);

  const chartDomain = useMemo(() => {
    const chart = snapshot?.chart ?? [];
    if (!chart.length) return [0, 1];
    const values = chart.map((point) => point.price);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = Math.max((max - min) * 0.38, currentMarket.price * 0.00042);
    return [min - pad, max + pad];
  }, [currentMarket.price, snapshot?.chart]);

  const handleMarketChange = (nextSymbol: string) => {
    setSymbol(nextSymbol);
    setAlertOpen(false);
  };

  const handleSaveAlert = () => {
    const nextAlert = updateAlertPreferences(alert, { market: symbol });
    setAlert(nextAlert);
    window.localStorage.setItem(ALERT_STORAGE_KEY, serializeAlertPreferences(nextAlert));
    setAlertOpen(false);
    toast.success(nextAlert.enabled ? "Alert preference saved" : "Alert preference paused", {
      description: "Stored locally for this demo workspace.",
    });
  };

  const handleEnableBrowserAlerts = async () => {
    if (!("Notification" in window)) {
      setBrowserPermission("unsupported");
      toast("Browser notifications are unavailable", { description: "Use the existing in-app alert controls instead." });
      return;
    }
    const permission = await Notification.requestPermission();
    setBrowserPermission(permission);
    toast(permission === "granted" ? "Browser alerts enabled" : "Browser alerts not enabled", { description: permission === "granted" ? "Entry-hit alerts can now appear for armed signals." : "Allow notifications in your browser settings or use in-app alerts." });
  };

  const handleToggleLiveAlert = (row: LiveSignalRow) => {
    if (browserPermission !== "granted") {
      void handleEnableBrowserAlerts();
      return;
    }
    const existing = liveAlerts.find((alert) => alert.symbol === row.symbol);
    const next: BrowserAlert = { symbol: row.symbol, derivSymbol: row.derivSymbol, marketName: row.marketName, direction: row.direction, entry: Number(row.entry), enabled: !existing?.enabled, triggered: false, createdAt: new Date().toISOString() };
    const nextAlerts = upsertBrowserAlert(liveAlerts, next);
    setLiveAlerts(nextAlerts);
    window.localStorage.setItem(LIVE_ALERTS_STORAGE_KEY, serializeBrowserAlerts(nextAlerts));
    toast.success(next.enabled ? `Entry alert armed · ${row.marketName}` : `Entry alert paused · ${row.marketName}`, { description: next.enabled ? `Watching ${row.derivSymbol ?? row.symbol} near ${row.entry} in this browser.` : "The signal remains visible in the table." });
  };

  const handleTestAlert = () => {
    toast("Demo alert preview", {
      description: `${currentMarket.name} is ${snapshot?.signal.direction ?? "LONG"} with ${snapshot?.signal.confidence ?? 78}% confidence.`,
      icon: <BellRing className="h-4 w-4" />,
    });
  };

  const handleRefresh = () => {
    snapshotQuery.refetch();
    setLastRefreshed("refreshing");
  };

  const marketGroups = useMemo(() => Array.from(new Set(availableMarkets.map((market) => market.group))).sort((left, right) => left.localeCompare(right)), [availableMarkets]);
  const groupedMarkets = marketGroups.map((group) => ({
    group,
    markets: availableMarkets.filter((market) => market.group === group),
  }));
  const filteredMarkets = useMemo(() => filterAndSortDiscoveredMarkets(availableMarkets, marketGroupFilter, marketQuery, marketSort), [availableMarkets, marketGroupFilter, marketQuery, marketSort]);

  if (!snapshot) {
    return (
      <div className="app-shell loading-shell">
        <div className="loading-mark"><Activity className="h-5 w-5" /></div>
        <p>Preparing your market workspace…</p>
      </div>
    );
  }

  const { signal: snapshotSignal, indicators } = snapshot;
  const selectedLiveAtr = liveAtrBySymbol[symbol];
  const closedSelectedRecord = completedLiveHistory.find((record) => record.symbol === symbol);
  const selectedLiveSignalRow = liveSignals?.rows.find((row) => row.symbol === symbol);
  const hasLiveActionableContext = Boolean(selectedLiveSignalRow && selectedLiveQuote && !closedSelectedRecord);
  const signal = closedSelectedRecord ? { ...snapshotSignal, direction: closedSelectedRecord.direction, contractType: closedSelectedRecord.contractType, entry: `${closedSelectedRecord.entry} · closed`, target: closedSelectedRecord.takeProfit, stop: closedSelectedRecord.stopLoss, takeProfit: closedSelectedRecord.takeProfit, stopLoss: closedSelectedRecord.stopLoss, strength: closedSelectedRecord.strength, confidence: closedSelectedRecord.strength } : selectedLiveQuote ? applyLiveSignalContext(snapshotSignal, selectedLiveQuote.price) : snapshotSignal;
  const isLong = signal.direction === "LONG";
  const isShort = signal.direction === "SHORT";

  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${mobileNavOpen ? "mobile-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><span>DA</span></div>
          <div>
            <p className="brand-name">Deriv<span>scope</span></p>
            <p className="brand-caption">Analysis workspace</p>
          </div>
          <button className="mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation"><X className="h-4 w-4" /></button>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          {navItems.map(({ label, icon: Icon, active }) => (
            <button
              key={label}
              className={`sidebar-nav-item ${activeNav === label && active ? "active" : ""}`}
              onClick={() => {
                setActiveNav(label);
                if (label !== "Overview") toast(`${label} view is coming next`, { description: "This prototype keeps the focus on the analysis workspace." });
                setMobileNavOpen(false);
              }}
            >
              <Icon className="h-[17px] w-[17px]" />
              <span>{label}</span>
              {label === "Alerts" && alert.enabled ? <span className="nav-dot" /> : null}
            </button>
          ))}
        </nav>

        <div className="sidebar-section-label sidebar-section-spaced">Tools</div>
        <nav className="sidebar-nav">
          <button className="sidebar-nav-item" onClick={() => toast("Playbook opened", { description: "A guided technical-analysis playbook is planned for the next release." })}>
            <BookOpen className="h-[17px] w-[17px]" />
            <span>Signal playbook</span>
          </button>
          <button className="sidebar-nav-item" onClick={() => setAlertOpen(true)}>
            <SlidersHorizontal className="h-[17px] w-[17px]" />
            <span>Alert rules</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="side-note">
            <div className="side-note-icon"><ShieldAlert className="h-4 w-4" /></div>
            <div>
              <p className="side-note-title">Risk-aware by design</p>
              <p className="side-note-copy">Signals are context, not instructions.</p>
            </div>
          </div>
          <button className="account-row" onClick={() => startLogin()}>
            <div className="account-avatar"><UserRound className="h-4 w-4" /></div>
            <div className="account-copy"><span>Sign in</span><small>Sync watchlists</small></div>
            <ChevronDown className="h-4 w-4 ml-auto" />
          </button>
        </div>
      </aside>

      {mobileNavOpen ? <button className="mobile-scrim" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" /> : null}

      <main className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
            <div>
              <p className="eyebrow">MARKET INTELLIGENCE / 01</p>
              <h1>Research & analysis workspace<span className="title-dot">.</span></h1>
            </div>
          </div>
          <div className="topbar-actions">
            <div className={`demo-pill ${isLiveConnected ? "live-connected-pill" : ""}`}><span className="pulse-dot" /><span className="pill-label">{isLiveConnected ? "Deriv live" : "Demo data"}</span><span className="pill-divider" /><span className="pill-status">Live UI</span></div>
            <button className="icon-button" onClick={() => toast("Workspace settings", { description: "Theme and connector settings will live here." })} aria-label="Workspace settings"><Settings2 className="h-[17px] w-[17px]" /></button>
            <button className="avatar-button" onClick={() => startLogin()} aria-label="Sign in"><span>JD</span></button>
          </div>
        </header>

        <div className={`demo-banner ${isLiveConnected ? "live-banner" : ""}`}>
          <div className="banner-icon"><Sparkles className="h-4 w-4" /></div>
          <div className="banner-copy">{isLiveConnected ? <><strong>Deriv live market data connected.</strong> <span className="banner-detail">Tick prices and timestamps are live from Deriv. Signals, news, and research history remain clearly labeled demo context.</span></> : <><strong>Research mode is on.</strong> <span className="banner-detail">Research signals, news, and history are illustrative. Connect Deriv market data to add live price context.</span></>}</div>
          <button className="banner-link" onClick={() => toast("Deriv public stream", { description: "Live quotes are connected without account access. Signal direction, news, and history remain research context and are not execution instructions." })}>How it works <ExternalLink className="h-3.5 w-3.5" /></button>
        </div>

        <section className="market-hero">
          <div className="market-selector-block">
            <div className="selector-label"><span className={`market-dot ${currentMarket.accent}`} /> Selected market</div>
            <div className="market-select-wrap">
              <select value={symbol} onChange={(event) => handleMarketChange(event.target.value)} aria-label="Select a market">
                {groupedMarkets.map(({ group, markets }) => (
                  <optgroup key={group} label={groupLabels[group]}>
                    {markets.map((market) => <option key={market.symbol} value={market.symbol}>{market.name} · {market.quote}</option>)}
                  </optgroup>
                ))}
              </select>
              <ChevronDown className="select-chevron h-4 w-4" />
            </div>
            <p className="market-subtitle">{currentMarket.symbol} <span className="subtle-divider">/</span> {currentMarket.group}</p>
          </div>
          <div className="hero-price">
            <div className="hero-price-label">{selectedLiveQuote ? "Live Deriv price" : "Indicative price"} <span className="price-live-dot" /></div>
            <div className="hero-price-value">{formatDisplayPrice(selectedLiveQuote?.price ?? currentMarket.price, selectedMarketPrecision)}</div>
            <div className={`hero-price-change ${selectedLiveQuote ? "positive" : currentMarket.change >= 0 ? "positive" : "negative"}`}>
              {selectedLiveQuote ? "Live quote · Deriv" : <>{currentMarket.change >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}{Math.abs(currentMarket.change).toFixed(2)}% <span>today</span></>}
            </div>
          </div>
          <div className="hero-meta">
            <div className="hero-meta-item"><span>{isLiveConnected ? "Last live tick" : "Last refresh"}</span><strong>{selectedLiveQuote?.epoch ? new Date(selectedLiveQuote.epoch * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : lastRefreshed}</strong></div>
            <div className="hero-actions"><a className="charts-link" href={derivChartsUrl} target="_blank" rel="noreferrer" aria-label={`Open ${currentMarket.name} in Deriv Charts with requested ${timeframe} interval`} title={`Open ${currentMarket.name} in Deriv Charts · requested ${timeframe}; Deriv Charts may use its saved/default interval`}><LineChart className="h-3.5 w-3.5" /> Charts <span className="charts-timeframe">{timeframe}</span></a><button className="refresh-button" onClick={handleRefresh} disabled={snapshotQuery.isFetching}><RefreshCw className={`h-4 w-4 ${snapshotQuery.isFetching ? "spin" : ""}`} /> Refresh</button></div>
          </div>
        </section>

        <section className="panel market-finder" aria-labelledby="market-finder-title">
          <div className="market-finder-header">
            <div>
              <div className="panel-kicker"><Search className="h-3.5 w-3.5" /> Active symbols</div>
              <h2 id="market-finder-title">Find a market</h2>
              <p>Search by name, quote, or Deriv symbol, then narrow the live universe.</p>
            </div>
            <div className="market-finder-meta"><span className="market-result-count">{filteredMarkets.length} of {availableMarkets.length} markets</span></div>
          </div>
          <div className="market-finder-controls">
            <label className="market-search-field">
              <Search className="h-3.5 w-3.5" />
              <span className="sr-only">Search active symbols</span>
              <input value={marketQuery} onChange={(event) => setMarketQuery(event.target.value)} placeholder="Search markets…" aria-label="Search active symbols" />
              {marketQuery ? <button type="button" onClick={() => setMarketQuery("")} aria-label="Clear market search"><X className="h-3.5 w-3.5" /></button> : null}
            </label>
            <label className="market-filter-select">
              <span>Group</span>
              <select value={marketGroupFilter} onChange={(event) => setMarketGroupFilter(event.target.value as ActiveMarketGroupFilter)} aria-label="Filter active symbols by market group">
                <option value="all">All groups</option>
                {marketGroups.map((group) => <option key={group} value={group}>{groupLabels[group] ?? group}</option>)}
              </select>
            </label>
            <label className="market-filter-select">
              <span>Sort</span>
              <select value={marketSort} onChange={(event) => setMarketSort(event.target.value as ActiveMarketSort)} aria-label="Sort active symbols">
                <option value="default">Recommended</option>
                <option value="name-asc">Name A–Z</option>
                <option value="price-desc">Price high → low</option>
                <option value="change-desc">Move high → low</option>
              </select>
            </label>
          </div>
          {filteredMarkets.length ? <><div className="market-finder-grid" role="list" aria-label="Filtered active symbols">
            {filteredMarkets.map((market) => <button type="button" className={`market-finder-card ${market.symbol === symbol ? "selected" : ""}`} key={market.symbol} onClick={() => handleMarketChange(market.symbol)} aria-pressed={market.symbol === symbol}>
              <span className={`market-finder-dot ${market.accent}`} />
              <span className="market-finder-copy"><strong>{market.name}</strong><small>{market.quote} · {market.group}</small></span>
              <span className="market-finder-price"><strong>{formatDisplayPrice(resolveDiscoveredMarketPrice(market, liveQuotes), market.precision)}</strong><small className={resolveMatchingDiscoveredQuote(market, liveQuotes) ? "long-text" : market.change >= 0 ? "long-text" : "short-text"}>{resolveMatchingDiscoveredQuote(market, liveQuotes) ? "Live Deriv" : `${market.change >= 0 ? "+" : ""}${market.change.toFixed(2)}%`}</small></span>
              <ArrowUpRight className="market-finder-arrow h-3.5 w-3.5" />
            </button>)}
                      </div><div className="market-swipe-hint" aria-hidden="true">Swipe cards to explore more <ArrowUpRight className="h-3 w-3" /></div></> : <div className="market-finder-empty"><Search className="h-4 w-4" /><div><strong>No markets match that search.</strong><span>Try a quote such as EURUSD or clear one of the filters.</span></div><button type="button" onClick={() => { setMarketQuery(""); setMarketGroupFilter("all"); setMarketSort("default"); }}>Reset filters</button></div>}
        </section>

        <section className="metric-grid">
          <div className="metric-card metric-card-accent"><div className="metric-label">Composite signal</div><div className="metric-value accent-value">{signal.direction}</div><div className="metric-foot"><span className="metric-icon"><Zap className="h-3.5 w-3.5" /></span>{signal.confidence}% confidence <span className="metric-foot-muted">· {signal.horizon}</span></div></div>
          <div className="metric-card"><div className="metric-label">Trend alignment</div><div className="metric-value">{indicators.adx} <span className="metric-unit">ADX</span></div><div className="metric-foot"><span className="status-dot green" />{indicators.trend}</div></div>
          <div className="metric-card"><div className="metric-label">Momentum</div><div className="metric-value">{indicators.rsi} <span className="metric-unit">RSI</span></div><div className="metric-foot"><span className="status-dot yellow" />{indicators.momentum} · 14 period</div></div>
          <div className="metric-card"><div className="metric-label">Volatility regime</div><div className="metric-value">{indicators.atr}</div><div className="metric-foot"><span className="status-dot coral" />{indicators.volatility} · ATR</div></div>
        </section>

        <LiveSignalsPanel snapshot={liveSignals} isLoading={liveSignalsQuery.isLoading} hasError={Boolean(liveSignalsQuery.error)} onRetry={() => liveSignalsQuery.refetch()} onSelectMarket={handleMarketChange} browserPermission={browserPermission} armedAlerts={liveAlerts} onEnableBrowserAlerts={handleEnableBrowserAlerts} onToggleAlert={handleToggleLiveAlert} contractFilter={liveContractFilter} onContractFilterChange={setLiveContractFilter} />

        <section className="analysis-layout">
          <div className="primary-column">
            <div className="panel chart-panel">
              <div className="panel-header chart-header">
                <div><div className="panel-kicker"><LineChart className="h-3.5 w-3.5" /> Price action</div><h2>{currentMarket.name} <span className="muted-slash">/</span> {timeframe}</h2></div>
                <div className="timeframe-tabs" role="tablist" aria-label="Chart timeframe">
                  {TIMEFRAMES.map((option) => <button key={option} className={timeframe === option ? "selected" : ""} onClick={() => setTimeframe(option)} role="tab" aria-selected={timeframe === option}>{option}</button>)}
                </div>
              </div>
              <div className="chart-legend"><span><i className="legend-line price-line" /> Price</span><span><i className="legend-line ema-fast" /> EMA 9</span><span><i className="legend-line ema-slow" /> EMA 21</span><span><i className="legend-line vwap-line" /> VWAP</span></div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={snapshot.chart} margin={{ top: 14, right: 6, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7d6cff" stopOpacity={0.22} /><stop offset="100%" stopColor="#7d6cff" stopOpacity={0.01} /></linearGradient>
                    </defs>
                    <CartesianGrid stroke="#ece9e2" strokeDasharray="2 5" vertical={false} />
                    <XAxis dataKey="shortTime" axisLine={false} tickLine={false} tick={{ fill: "#96918a", fontSize: 10, fontFamily: "DM Mono" }} interval={8} dy={9} />
                    <YAxis domain={chartDomain as [number, number]} axisLine={false} tickLine={false} tick={{ fill: "#96918a", fontSize: 10, fontFamily: "DM Mono" }} tickFormatter={(value) => formatCompactPrice(Number(value), selectedMarketPrecision)} width={54} />
                    <ReferenceLine y={currentMarket.price} stroke="#c7c1b8" strokeDasharray="4 5" />
                    <ChartTooltip content={<ChartTooltipContent precision={currentMarket.precision} />} cursor={{ stroke: "#bab4aa", strokeDasharray: "4 4" }} />
                    <Area type="monotone" dataKey="price" stroke="#7564f4" strokeWidth={2.2} fill="url(#priceFill)" activeDot={{ r: 4, fill: "#7564f4", stroke: "#fff", strokeWidth: 2 }} />
                    <Line type="monotone" dataKey="ema9" stroke="#b3ed62" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="ema21" stroke="#efaa67" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="vwap" stroke="#a9a4bd" strokeWidth={1.2} strokeDasharray="5 4" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-footer"><span><span className="green-bar" /> Above VWAP</span><span><span className="orange-bar" /> Volatility {indicators.atr}</span><span className="chart-footer-right">Source: demo snapshot · {new Date(snapshot.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
            </div>

            <div className="panel signal-panel">
              <div className="panel-header signal-header"><div><div className="panel-kicker"><Gauge className="h-3.5 w-3.5" /> Signal engine</div><h2>Actionable context</h2></div><div className="signal-header-status">{closedSelectedRecord ? <span className="signal-status-closed">Closed · {closedSelectedRecord.outcome}</span> : selectedLiveSignalRow && selectedLiveQuote ? <span className="signal-status-live"><i /> Live Deriv signal</span> : <span className="signal-status-research">Research context</span>}<div className="signal-confidence"><span className="confidence-ring" style={{ background: `conic-gradient(#b8ed63 ${signal.strength * 3.6}deg, #e9e7df 0deg)` }}><span>{signal.strength}</span></span><small>strength</small></div></div></div>
              {hasLiveActionableContext ? <>
              <div className="signal-main">
                <div className={`signal-bias ${isLong ? "long" : isShort ? "short" : "wait"}`}><div className="signal-bias-icon">{isLong ? <TrendingUp className="h-6 w-6" /> : isShort ? <TrendingDown className="h-6 w-6" /> : <Activity className="h-6 w-6" />}</div><div><span>Directional bias</span><strong>{signal.direction}</strong><small>{signal.label}</small></div><div className="signal-contract-chip"><span>Contract type</span><strong>{signal.contractType}</strong></div></div>
                <div className="signal-thesis"><span>Read on the setup</span><p>{signal.thesis}</p></div><div className="signal-reasoning"><span>Signal reasoning · four-factor confluence</span><div className="reasoning-grid"><div><small>Trend</small><strong>{indicators.trend}</strong></div><div><small>Momentum</small><strong>{indicators.momentum} · RSI {indicators.rsi}</strong></div><div><small>Volatility</small><strong>{indicators.volatility} · ATR {indicators.atr}</strong></div><div><small>Structure</small><strong>{indicators.structure}</strong></div></div><p>Bias is formed from trend alignment, momentum condition, volatility regime, and price structure; it is a research read, not an execution instruction.</p></div>
              </div>
              <div className="signal-details-grid"><div><span>{closedSelectedRecord ? "Original entry" : "Entry"}</span><strong>{signal.entry}</strong></div><div><span>TP · take profit</span><strong className="target-text">{signal.takeProfit}</strong></div><div><span>SL · stop loss</span><strong className="risk-text">{signal.stopLoss}</strong></div><div><span>Strength</span><strong>{signal.strength}%</strong></div></div><div className="signal-level-source">{closedSelectedRecord ? "Closed record · original levels retained" : selectedLiveSignalRow && selectedLiveQuote ? `Live Deriv quote · ${new Date(selectedLiveSignalRow.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · strength follows price` : selectedLiveAtr ? `Live ATR · ${formatPrice(selectedLiveAtr, selectedMarketPrecision)} risk distance` : selectedLiveQuote ? "Live quote · fallback risk distance" : "Demo snapshot levels"}</div>
              <div className="checklist"><span className="checklist-title">Confirmation checklist</span>{signal.checklist.map((item) => <div className="check-item" key={item}><span><Check className="h-3 w-3" /></span>{item}</div>)}</div>
              <div className="signal-advice"><Lightbulb className="h-4 w-4" /><span><strong>Research guidance</strong> — {signal.advice}</span></div><PositionSizePanel entry={Number.parseFloat(signal.entry)} stop={Number.parseFloat(signal.stopLoss)} balance={accountBalance} riskPercent={riskPercent} onBalanceChange={setAccountBalance} onRiskChange={setRiskPercent} /><div className="risk-note"><ShieldAlert className="h-4 w-4" /><span><strong>Risk note</strong> — A high-confidence read can still fail. Define risk before entry and avoid increasing size to recover losses.</span></div>
              </> : <div className="actionable-empty"><Activity className="h-5 w-5" /><div><strong>{closedSelectedRecord ? `Signal closed · ${closedSelectedRecord.outcome}` : "No verified live signal for this market"}</strong><span>{closedSelectedRecord ? `Original entry ${closedSelectedRecord.entry} · closed at ${new Date(closedSelectedRecord.closedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}. Review the complete record in Past Signal Review.` : "Entry, TP, SL, and actionable guidance appear here only after an eligible, fresh Live Deriv signal is verified."}</span></div></div>}
            </div>
          </div>

          <aside className="secondary-column">
            <div className="panel indicator-panel">
              <div className="panel-header compact-header"><div><div className="panel-kicker"><Activity className="h-3.5 w-3.5" /> Technicals</div><h2>Indicator readout</h2></div><button className="more-button" onClick={() => toast("Indicator details", { description: "The next release will expose full indicator settings." })}><CircleHelp className="h-4 w-4" /></button></div>
              <div className="indicator-list"><IndicatorRow label="Trend" value={indicators.trend} tone="green" /><IndicatorRow label="Structure" value={indicators.structure} tone="violet" /><IndicatorRow label="Momentum" value={indicators.momentum} tone="yellow" /><IndicatorRow label="Volatility" value={indicators.volatility} tone="coral" /></div>
              <div className="indicator-note"><LockKeyhole className="h-3.5 w-3.5" /> Multi-factor view · {timeframeLabels(timeframe)}</div>
            </div>

            <div className="panel news-panel">
              <div className="panel-header compact-header"><div><div className="panel-kicker"><Zap className="h-3.5 w-3.5" /> Market context</div><h2>News & events</h2></div><button className="more-button" onClick={() => toast("News feed", { description: "Demo context only. Live feeds will be connected separately." })}><ExternalLink className="h-4 w-4" /></button></div>
              <AiSummaryCard summary={aiSummaryQuery.data} isFetching={aiSummaryQuery.isFetching} error={aiSummaryQuery.error} onGenerate={() => aiSummaryQuery.refetch()} marketName={currentMarket.name} />
              <div className="news-list">{snapshot.news.map((item) => <article className="news-item" key={item.title}><div className={`news-tone ${getToneClass(item.tone)}`} /><div><div className="news-meta"><span>{item.source}</span><span>{item.time}</span></div><h3>{item.title}</h3><p>{item.summary}</p></div></article>)}</div>
              <div className="events-heading"><span className="events-heading-title"><Clock3 className="h-3.5 w-3.5" /> Coming up <small>{aiEventScores?.length ? "AI ranked" : "provisional score"}</small></span><div className="event-filters"><select aria-label="Filter events by AI impact score" value={eventScoreFilter} onChange={(event) => setEventScoreFilter(event.target.value as "all" | "50" | "75")}><option value="all">All scores</option><option value="50">50+ impact</option><option value="75">75+ impact</option></select><select aria-label="Sort events by AI impact score" value={eventSort} onChange={(event) => setEventSort(event.target.value as "high" | "low")}><option value="high">Highest first</option><option value="low">Lowest first</option></select></div></div>
              <div className="event-list">{visibleEvents.length ? visibleEvents.map((event) => <div className="event-row" key={`${event.time}-${event.event}`}><div className="event-time">{event.time}</div><div className="event-copy"><strong>{event.event}</strong><span>{event.region} · {event.note}</span></div><span className={`impact-tag impact-${event.impact}`}>{event.scoreSource ? "AI" : "EST."} {event.aiScore}</span></div>) : <div className="event-empty"><SlidersHorizontal className="h-3.5 w-3.5" /> No events meet this impact threshold.</div>}</div>
            </div>

            <div className={`panel alert-panel ${alert.enabled ? "alert-enabled" : ""}`}>
              <div className="alert-panel-header"><div className="alert-bell"><Bell className="h-4 w-4" /></div><div><div className="panel-kicker">Stay in the loop</div><h2>{alert.enabled ? "Alert is armed" : "Set an alert"}</h2></div><button className="more-button" onClick={() => setAlertOpen(!alertOpen)}><Settings2 className="h-4 w-4" /></button></div>
              {alert.enabled ? <div className="armed-copy">Watching <strong>{currentMarket.name}</strong> for a {alert.signal === "ANY" ? "signal" : alert.signal.toLowerCase()} setup {alert.thresholdDirection} <strong>{formatPrice(alert.priceThreshold, currentMarket.precision)}</strong>.</div> : <p className="alert-copy">Get a notification when this market matches your signal or price condition.</p>}
              <div className="alert-actions"><button className="alert-primary" onClick={() => setAlertOpen(true)}>{alert.enabled ? "Edit alert" : "Configure alert"} <ArrowUpRight className="h-3.5 w-3.5" /></button><button className="alert-test" onClick={handleTestAlert}><BellRing className="h-3.5 w-3.5" /> Test</button></div>
              {alertOpen ? <AlertEditor alert={alert} setAlert={setAlert} currentMarket={currentMarket} onSave={handleSaveAlert} onClose={() => setAlertOpen(false)} /> : null}
            </div>
          </aside>
        </section>

        <SignalHistoryPanel history={historyWithLiveCompletions} marketName={currentMarket.name} isLoading={historyQuery.isLoading} hasError={Boolean(historyQuery.error)} onRetry={() => historyQuery.refetch()} />

        <footer className="risk-footer"><div className="risk-footer-icon"><ShieldAlert className="h-4 w-4" /></div><div><strong>Risk disclaimer</strong><span>Derivscope is an informational analysis tool, not financial advice. Demo outputs are illustrative and do not guarantee future results. Trading derivatives carries a high level of risk; only trade with funds you can afford to lose.</span></div><span className="footer-badge">Educational use only</span></footer>
      </main>
    </div>
  );
}

function LiveSignalsPanel({ snapshot, isLoading, hasError, onRetry, onSelectMarket, browserPermission, armedAlerts, onEnableBrowserAlerts, onToggleAlert, contractFilter, onContractFilterChange }: { snapshot?: LiveSignalsSnapshot; isLoading: boolean; hasError: boolean; onRetry: () => void; onSelectMarket: (symbol: string) => void; browserPermission: BrowserPermission; armedAlerts: BrowserAlert[]; onEnableBrowserAlerts: () => void; onToggleAlert: (row: LiveSignalRow) => void; contractFilter: LiveContractFilter; onContractFilterChange: (filter: LiveContractFilter) => void }) {
  const filteredRows = snapshot ? filterLiveSignals(snapshot.rows, contractFilter) : [];
  const activeFilterCount = countActiveLiveSignalFilters(contractFilter);

  return <section className="panel live-signals-panel">
    <div className="panel-header live-signals-header"><div><div className="panel-kicker"><Activity className="h-3.5 w-3.5" /> Live signals</div><h2>Live Signals Table</h2><p>Verified open-market signals with fresh canonical Deriv quotes, stable levels, and live strength.</p></div><div className="live-header-actions"><button className={`browser-alert-button ${browserPermission === "granted" ? "enabled" : ""}`} onClick={onEnableBrowserAlerts}><Bell className="h-3.5 w-3.5" />{browserPermission === "granted" ? "Browser alerts on" : browserPermission === "denied" ? "Allow in settings" : "Enable browser alerts"}</button><div className="live-status"><span className="status-dot green" />{snapshot?.sourceStatus === "DEMO_DATA" ? "Demo feed" : "Live ready"}</div></div></div>
    <div className="live-filter-bar" role="group" aria-label="Filter live signals by contract type"><span className="live-filter-label">Contract type</span><div className="live-filter-tabs">{(["ALL", "BUY", "SELL"] as LiveContractFilter[]).map((filter) => <button type="button" key={filter} className={contractFilter === filter ? "selected" : ""} onClick={() => onContractFilterChange(filter)} aria-pressed={contractFilter === filter}>{filter === "ALL" ? "All" : filter}</button>)}</div><span className="live-filter-count">{filteredRows.length} {filteredRows.length === 1 ? "signal" : "signals"}</span><span className={`live-filter-badge ${activeFilterCount > 0 ? "active" : ""}`} aria-live="polite" aria-label={getLiveSignalFilterBadgeText(contractFilter)}><strong>{activeFilterCount}</strong>{activeFilterCount === 1 ? " active filter" : " active filters"}</span><button type="button" className="live-clear-filters" onClick={() => onContractFilterChange("ALL")} disabled={activeFilterCount === 0} aria-label="Clear active Live Signals filters">Clear filters</button></div>
    {isLoading ? <div className="history-loading">Refreshing current signal board…</div> : hasError ? <div className="history-state"><CircleHelp className="h-4 w-4" /><div><strong>Signal board is temporarily unavailable.</strong><span>Try refreshing the current market reads.</span></div><button onClick={onRetry}>Retry</button></div> : snapshot?.rows.length ? <><div className="live-signals-disclosure"><Zap className="h-3.5 w-3.5" /> {snapshot.demoMode && snapshot.sourceStatus !== "LIVE_READY" ? "No live signals are shown until the Deriv stream connects and returns fresh quotes." : "Only open markets with fresh canonical Deriv quotes are shown; analysis levels remain informational and no trade execution is connected."}</div><div className="live-signals-table" role="table" aria-label="Live Signals Table"><div className="live-signal-row live-signal-head" role="row"><span>Market</span><span>Live</span><span>Bias</span><span>Contract</span><span>Entry</span><span>TP</span><span>SL</span><span>Strength</span><span>Frame</span><span>Status</span><span>Alert</span></div>{filteredRows.map((row) => <div className="live-signal-row" role="row" key={row.symbol}><button className="live-market live-market-button" onClick={() => onSelectMarket(row.symbol)}><strong>{row.marketName}</strong><small>{row.group} · {row.derivSymbol ?? row.symbol}</small></button><span className={`live-quote ${row.priceSource === "LIVE_DERIV" ? "live-quote-live" : ""}`}><strong>{row.currentPrice}</strong><small>{row.priceSource === "LIVE_DERIV" ? `Live Deriv · ${new Date(row.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Research snapshot"}</small>{row.priceSource === "LIVE_DERIV" ? (() => { const proximity = getLiveSignalProximity(row, Number(row.currentPrice.replace(/,/g, ""))); return proximity === "NEAR_TP" ? <em className="live-proximity near-tp" title="Live price is close to Take Profit">Near TP</em> : proximity === "NEAR_SL" ? <em className="live-proximity near-sl" title="Live price is close to Stop Loss">Near SL</em> : null; })() : null}</span><span className={row.direction === "LONG" ? "long-text" : row.direction === "SHORT" ? "short-text" : "muted-text"}>{row.direction}</span><span className={row.contractType === "BUY" ? "long-text" : row.contractType === "SELL" ? "short-text" : "muted-text"}>{row.contractType}</span><span>{row.entry}</span><span className="target-text">{row.takeProfit}</span><span className="risk-text">{row.stopLoss}</span><span className="live-strength"><i style={{ width: `${row.strength}%` }} /><b>{row.strength}%</b></span><span>{row.timeframe}</span><span className={`live-status-tag ${row.marketStatus === "OPEN" && row.status === "ACTIVE" ? "active" : "waiting"}`}>{row.marketStatus === "CLOSED" ? "CLOSED" : row.marketStatus === "SUSPENDED" ? "SUSPENDED" : row.marketStatus === "UNKNOWN" ? "STATUS UNKNOWN" : row.status}</span><button type="button" disabled={row.marketStatus !== "OPEN"} className={`live-alert-toggle ${armedAlerts.some((alert) => alert.symbol === row.symbol && alert.enabled) ? "armed" : ""}`} onClick={() => onToggleAlert(row)} aria-pressed={armedAlerts.some((alert) => alert.symbol === row.symbol && alert.enabled)} aria-label={`${armedAlerts.some((alert) => alert.symbol === row.symbol && alert.enabled) ? "Disable" : "Enable"} entry alert for ${row.marketName}`}><Bell className="h-3 w-3" />{armedAlerts.some((alert) => alert.symbol === row.symbol && alert.enabled) ? "Armed" : "Alert"}</button></div>)}</div>{filteredRows.length ? null : <div className="live-filter-empty"><Activity className="h-4 w-4" /><div><strong>No {contractFilter === "ALL" ? "" : contractFilter + " "}contract signals right now.</strong><span>Switch the contract filter to see the full live signal board.</span></div><button type="button" onClick={() => onContractFilterChange("ALL")}>Show all</button></div>}<div className="live-signals-footer"><span>Only OPEN markets can be treated as active; closed or suspended rows remain research context.</span><span>Completed TP/SL signals move to Past Signal Review.</span><span>Last board update: {new Date(snapshot.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><span>Click a market name to open its full analysis</span></div></> : <div className="history-state"><Activity className="h-4 w-4" /><div><strong>No verified live signals available.</strong><span>Closed, suspended, stale, or quote-unavailable markets are hidden until a fresh Deriv quote is available.</span></div></div>}
  </section>;
}

function SignalHistoryPanel({ history, marketName, isLoading, hasError, onRetry }: { history?: SignalHistory; marketName: string; isLoading: boolean; hasError: boolean; onRetry: () => void }) {
  const viewState = getSignalHistoryViewState({ isLoading, hasError, history });
  return <section className="panel history-panel">
    <div className="panel-header history-header"><div><div className="panel-kicker"><BookOpen className="h-3.5 w-3.5" /> Signal history</div><h2>Past signal review</h2><p>Review prior demo signals with the market identity, entry plan, and outcome; accuracy is descriptive, not predictive.</p></div><span className="history-demo-chip">Demo backfill</span></div>
    {viewState === "loading" ? <div className="history-loading">Loading prior signal records…</div> : viewState === "error" ? <div className="history-state"><CircleHelp className="h-4 w-4" /><div><strong>History is temporarily unavailable.</strong><span>Try loading the demo records again.</span></div><button onClick={onRetry}>Retry</button></div> : viewState === "empty" ? <div className="history-state"><BookOpen className="h-4 w-4" /><div><strong>No prior signals yet.</strong><span>Historical outcomes will appear after the first completed signal.</span></div></div> : <>
      <div className="history-summary"><div className="history-accuracy"><span>Research win rate</span><strong>{history!.accuracy}%</strong><small>{history!.wins} wins · {history!.losses} losses · {history!.open} open</small></div><div className="history-stat"><span>Reviewed</span><strong>{history!.total}</strong><small>demo signals</small></div><div className="history-stat"><span>Avg result</span><strong>{formatResultR(history!.records)}</strong><small>closed R</small></div><div className="history-stat"><span>Max drawdown</span><strong>-{history!.metrics.maxDrawdownR.toFixed(1)}R</strong><small>sample peak-to-trough</small></div><div className="history-stat"><span>Loss streak</span><strong>{history!.metrics.maxLossStreak}</strong><small>consecutive losses</small></div><div className="history-note"><ShieldAlert className="h-3.5 w-3.5" /><span>Demo research sample only. Metrics are descriptive, not live-validated or predictive.</span></div></div><div className="condition-breakdown"><div className="condition-breakdown-head"><span className="panel-kicker">Condition lens</span><small>{history!.metrics.regimeNote}</small></div><div className="condition-breakdown-grid">{history!.metrics.byCondition.map((metric) => <div className="condition-card" key={metric.condition}><div><strong>{metric.condition}</strong><small>{metric.closed} closed · {metric.losses} losses</small></div><strong>{metric.winRate}%</strong><span>{metric.resultR > 0 ? "+" : ""}{metric.resultR.toFixed(1)}R</span></div>)}</div></div><div className="equity-wrap">
        <div className="equity-header"><div className="panel-kicker">Performance</div><h3>Cumulative equity curve</h3></div>
        <div className="equity-chart">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={history!.equityCurve} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b8ed63" stopOpacity={0.15} /><stop offset="100%" stopColor="#b8ed63" stopOpacity={0.01} /></linearGradient>
              </defs>
              <CartesianGrid stroke="#ece9e2" strokeDasharray="2 5" vertical={false} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#96918a", fontSize: 9, fontFamily: "DM Mono" }} dy={8} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: "#96918a", fontSize: 9, fontFamily: "DM Mono" }} tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}R`} />
              <ChartTooltip content={<EquityTooltip />} cursor={{ stroke: "#bab4aa", strokeDasharray: "4 4" }} />
              <ReferenceLine y={0} stroke="#d7d1c8" strokeWidth={1} />
              <Area type="monotone" dataKey="cumulativeR" stroke="#96bf4d" strokeWidth={2} fill="url(#equityFill)" activeDot={{ r: 4, fill: "#96bf4d", stroke: "#fff", strokeWidth: 2 }} />
              <Bar dataKey="resultR" barSize={4} radius={[2, 2, 0, 0]}>
                {history!.equityCurve.map((entry, index) => <Cell key={`bar-${index}`} fill={entry.resultR && entry.resultR > 0 ? "#b8ed63" : "#efaa67"} />)}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="history-table" role="table" aria-label={`Signal history for ${marketName}`}><div className="history-row history-head" role="row"><span>Market / signal</span><span>Contract</span><span>Entry</span><span>TP</span><span>SL</span><span>Strength</span><span>Outcome</span><span>Result</span></div>{history!.records.map((record) => <div className="history-row" role="row" key={record.id}><div className="history-signal"><strong className="history-market-name">{record.marketName}</strong><span className="history-market-symbol">{record.symbol}</span><strong className={record.direction === "LONG" ? "long-text" : "short-text"}>{record.direction}</strong><span>{formatHistoryDate(record.closedAt)} · {record.timeframe}</span></div><span className={record.contractType === "BUY" ? "long-text" : "short-text"}>{record.contractType}</span><span>{record.entry}</span><span className="target-text">{record.takeProfit}</span><span className="risk-text">{record.stopLoss}</span><span className="history-strength">{record.strength}%</span><span className={`history-outcome outcome-${record.outcome === "TP hit" ? "win" : record.outcome === "SL hit" ? "loss" : "open"}`}>{record.outcome}</span><span className={record.resultR !== null && record.resultR > 0 ? "long-text" : record.resultR !== null && record.resultR < 0 ? "short-text" : "muted-text"}>{record.resultR === null ? "—" : `${record.resultR > 0 ? "+" : ""}${record.resultR.toFixed(1)}R`}</span></div>)}</div>
    </>}
  </section>;
}

function formatHistoryDate(value: string) {
  return new Date(value).toLocaleDateString([], { month: "short", day: "numeric" });
}

function EquityTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number; dataKey?: string; payload: import("../../../shared/signalHistory").EquityPoint }>; label?: string }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="chart-tooltip"><span>{label}</span><strong>{point.cumulativeR > 0 ? "+" : ""}{point.cumulativeR.toFixed(2)}R</strong><small>Cumulative performance</small></div>;
}

function formatResultR(records: SignalHistory["records"]) {
  const closed = records.filter((record) => record.resultR !== null);
  if (!closed.length) return "—";
  const average = closed.reduce((sum, record) => sum + (record.resultR ?? 0), 0) / closed.length;
  return `${average > 0 ? "+" : ""}${average.toFixed(1)}R`;
}

function timeframeLabels(timeframe: Timeframe) {
  const labels: Record<Timeframe, string> = { "5m": "5 minute", "15m": "15 minute", "1h": "1 hour", "4h": "4 hour", "1D": "daily" };
  return labels[timeframe];
}

function IndicatorRow({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <div className="indicator-row"><span>{label}</span><div><i className={`status-dot ${tone}`} /> <strong>{value}</strong></div></div>;
}

function PositionSizePanel({ entry, stop, balance, riskPercent, onBalanceChange, onRiskChange }: { entry: number; stop: number; balance: number; riskPercent: number; onBalanceChange: (value: number) => void; onRiskChange: (value: number) => void }) {
  const result = calculatePositionSize({ balance, riskPercent, entry, stop });
  return <div className="position-size-panel"><div className="position-size-header"><span>Risk sizing calculator</span><small>1R at the defined stop</small></div><div className="position-size-inputs"><label><span>Account balance</span><input type="number" min="0" step="100" value={balance} onChange={(event) => onBalanceChange(Number(event.target.value))} /></label><label><span>Risk per idea</span><input type="number" min="0.1" max="100" step="0.1" value={riskPercent} onChange={(event) => onRiskChange(Number(event.target.value))} /></label></div>{result ? <div className="position-size-result"><div><small>Risk amount</small><strong>{result.riskAmount.toFixed(2)}</strong></div><div><small>Stop distance</small><strong>{result.stopDistance.toFixed(4)}</strong></div><div><small>Indicative units</small><strong>{result.units.toFixed(4)}</strong></div></div> : <div className="position-size-invalid">Enter a positive balance, risk percentage, and nonzero stop distance.</div>}<p>Educational estimate only. Contract specifications, tick values, leverage, and fees can change the actual size; confirm Deriv contract details before acting.</p></div>;
}

function AlertEditor({ alert, setAlert, currentMarket, onSave, onClose }: { alert: AlertPreferences; setAlert: React.Dispatch<React.SetStateAction<AlertPreferences>>; currentMarket: MarketDefinition; onSave: () => void; onClose: () => void }) {
  return <div className="alert-editor"><div className="editor-head"><span>Alert rule</span><button onClick={onClose} aria-label="Close alert editor"><X className="h-3.5 w-3.5" /></button></div><label className="switch-row"><span>Enable notification</span><button className={`switch ${alert.enabled ? "on" : ""}`} onClick={() => setAlert((current) => updateAlertPreferences(current, { enabled: !current.enabled }))} aria-pressed={alert.enabled}><span /></button></label><label><span>Signal bias</span><select value={alert.signal} onChange={(event) => setAlert((current) => updateAlertPreferences(current, { signal: event.target.value as AlertPreferences["signal"] }))}><option value="LONG">LONG</option><option value="SHORT">SHORT</option><option value="ANY">Any signal</option></select></label><label><span>Price {alert.thresholdDirection}</span><div className="threshold-input"><input type="number" value={alert.priceThreshold} step={currentMarket.precision > 3 ? "0.00001" : "0.01"} onChange={(event) => setAlert((current) => updateAlertPreferences(current, { priceThreshold: Number(event.target.value) }))} /><select value={alert.thresholdDirection} onChange={(event) => setAlert((current) => updateAlertPreferences(current, { thresholdDirection: event.target.value as AlertPreferences["thresholdDirection"] }))}><option value="above">above</option><option value="below">below</option></select></div></label><label><span>Delivery</span><select value={alert.channel} onChange={(event) => setAlert((current) => updateAlertPreferences(current, { channel: event.target.value as AlertPreferences["channel"] }))}><option value="in-app">In-app notification</option><option value="email">Email (future)</option></select></label><div className="editor-note"><Bell className="h-3.5 w-3.5" /> Demo mode stores this preference on this device. Live Deriv checks and delivery will be connected later.</div><button className="save-alert" onClick={onSave}><Check className="h-3.5 w-3.5" /> Save preference</button></div>;
}

function AiSummaryCard({ summary, isFetching, error, onGenerate, marketName }: { summary?: AiMarketSummary; isFetching: boolean; error: unknown; onGenerate: () => void; marketName: string }) {
  const impactClass = summary?.impact ?? "limited";
  return <div className={`ai-summary-card ${summary ? `impact-${impactClass}` : ""}`}>
    <div className="ai-summary-head"><div className="ai-summary-title"><span className="ai-spark"><Sparkles className="h-3.5 w-3.5" /></span><div><div className="ai-label">AI event read</div><strong>{summary ? summary.headline : "Understand the event impact"}</strong></div></div>{summary ? <span className={`ai-impact-badge impact-${impactClass}`}>{summary.impact} · {summary.impactScore}/100</span> : null}</div>
    {!summary && !isFetching && !error ? <><p className="ai-summary-intro">Generate a concise, asset-aware read on how the latest news and upcoming events may influence <strong>{marketName}</strong>.</p><button className="ai-generate-button" onClick={onGenerate}><Sparkles className="h-3.5 w-3.5" /> Analyze with AI</button></> : null}
    {isFetching ? <div className="ai-loading"><span className="ai-loading-bar" /><span className="ai-loading-bar short" /><span className="ai-loading-copy">Reading the event tape for {marketName}…</span></div> : null}
    {error ? <div className="ai-error"><CircleHelp className="h-3.5 w-3.5" /><span>AI summary is temporarily unavailable.</span><button onClick={onGenerate}>Try again</button></div> : null}
    {summary && !isFetching ? <><p className="ai-summary-copy">{summary.summary}</p><div className="ai-summary-columns"><div><span className="ai-column-label">Potential catalysts</span>{summary.catalysts.map((item) => <span className="ai-bullet" key={item}><i className="ai-bullet-dot catalyst" />{item}</span>)}</div><div><span className="ai-column-label">Watch-outs</span>{summary.watchouts.map((item) => <span className="ai-bullet" key={item}><i className="ai-bullet-dot watchout" />{item}</span>)}</div></div><div className="ai-summary-footer"><span><Clock3 className="h-3 w-3" /> Horizon: {summary.horizon}</span><button onClick={onGenerate}><RefreshCw className="h-3 w-3" /> Refresh</button></div></> : null}
    <div className="ai-disclosure"><Sparkles className="h-3 w-3" /> AI-generated context · not financial advice · grounded in the current demo snapshot</div>
  </div>;
}

function ChartTooltipContent({ active, payload, label, precision }: { active?: boolean; payload?: Array<{ value?: number; dataKey?: string }>; label?: string; precision: number }) {
  if (!active || !payload?.length) return null;
  const price = payload.find((item) => item.dataKey === "price")?.value;
  return <div className="chart-tooltip"><span>{label}</span><strong>{typeof price === "number" ? price.toFixed(precision) : "—"}</strong><small>Demo snapshot</small></div>;
}
