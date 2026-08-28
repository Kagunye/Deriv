export const LIVE_ALERTS_STORAGE_KEY = "derivscope.liveSignalAlerts";

export type BrowserAlert = {
  symbol: string;
  derivSymbol?: string;
  marketName: string;
  direction: "LONG" | "SHORT" | "WAIT";
  entry: number;
  enabled: boolean;
  triggered: boolean;
  createdAt: string;
};

export type BrowserPermission = "default" | "granted" | "denied" | "unsupported";

export function normalizeBrowserPermission(available: boolean, permission?: string): BrowserPermission {
  if (!available) return "unsupported";
  if (permission === "granted" || permission === "denied" || permission === "default") return permission;
  return "default";
}

export function isEntryHit(currentPrice: number, entry: number, tolerance: number) {
  return Math.abs(currentPrice - entry) <= tolerance;
}

export function shouldTriggerBrowserAlert(alert: BrowserAlert, currentPrice: number, tolerance: number) {
  return alert.enabled && !alert.triggered && isEntryHit(currentPrice, alert.entry, tolerance);
}

export function evaluateBrowserAlerts(alerts: BrowserAlert[], rows: Array<{ symbol: string; derivSymbol?: string; currentPrice: string; updatedAt?: string }>, now = Date.now()) {
  const triggered = alerts.filter((alert) => {
    if (!alert.derivSymbol) return false;
    const row = rows.find((candidate) => candidate.symbol === alert.symbol && candidate.derivSymbol === alert.derivSymbol);
    if (!row || (row.updatedAt && now - Date.parse(row.updatedAt) > 120_000)) return false;
    const currentPrice = Number(row.currentPrice);
    if (!Number.isFinite(currentPrice)) return false;
    const tolerance = Math.max(currentPrice * 0.0003, 10 ** -3);
    return shouldTriggerBrowserAlert(alert, currentPrice, tolerance);
  });
  const nextAlerts = triggered.length ? alerts.map((alert) => triggered.some((item) => item.symbol === alert.symbol && item.derivSymbol === alert.derivSymbol) ? { ...alert, triggered: true } : alert) : alerts;
  return { triggered, nextAlerts };
}

export function parseBrowserAlerts(raw: string | null): BrowserAlert[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(isBrowserAlert);
  } catch {
    return [];
  }
}

export function serializeBrowserAlerts(alerts: BrowserAlert[]) {
  return JSON.stringify(alerts);
}

export function upsertBrowserAlert(alerts: BrowserAlert[], next: BrowserAlert) {
  return [...alerts.filter((alert) => alert.symbol !== next.symbol), next];
}

function isBrowserAlert(value: unknown): value is BrowserAlert {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<BrowserAlert>;
  return typeof item.symbol === "string" && typeof item.derivSymbol === "string" && item.derivSymbol.length > 0 && typeof item.marketName === "string" && (item.direction === "LONG" || item.direction === "SHORT" || item.direction === "WAIT") && typeof item.entry === "number" && typeof item.enabled === "boolean" && typeof item.triggered === "boolean" && typeof item.createdAt === "string";
}
