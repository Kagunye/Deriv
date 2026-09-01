import type { DerivActiveSymbol } from "../../../shared/derivDiscovery";

export type DerivTick = {
  symbol: string;
  derivSymbol: string;
  quote: number;
  epoch: number;
};

export type DerivCandle = {
  epoch: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type DerivStreamStatus = "connecting" | "connected" | "reconnecting" | "error" | "closed";

export type DerivStreamController = {
  close: () => void;
};

export function getDerivReconnectDelay(attempt: number) {
  return Math.min(1000 * 2 ** Math.min(Math.max(attempt, 1), 5), 30000);
}

export function getDerivSourceStatus(status: DerivStreamStatus) {
  return status === "connected" ? "LIVE_READY" as const : "DEMO_DATA" as const;
}

const DERIV_TICK_ENDPOINT = "wss://api.derivws.com/trading/v1/options/ws/public";

export async function readDerivWebSocketMessage(data: unknown): Promise<string | undefined> {
  if (typeof data === "string") return data;
  if (typeof Blob !== "undefined" && data instanceof Blob) return data.text();
  if (typeof ArrayBuffer !== "undefined" && data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  return undefined;
}

export function parseDerivActiveSymbolsMessage(raw: string): DerivActiveSymbol[] | undefined {
  try {
    const data = JSON.parse(raw) as { msg_type?: string; active_symbols?: DerivActiveSymbol[] };
    return Array.isArray(data.active_symbols) ? data.active_symbols : undefined;
  } catch {
    return undefined;
  }
}

export function discoverDerivActiveSymbols(onSymbols: (symbols: DerivActiveSymbol[]) => void, onStatus: (status: DerivStreamStatus) => void): DerivStreamController {
  let socket: WebSocket | null = null;
  let finished = false;
  if (typeof WebSocket === "undefined") {
    onStatus("error");
    onSymbols([]);
    return { close: () => undefined };
  }
  onStatus("connecting");
  socket = new WebSocket(DERIV_TICK_ENDPOINT);
  socket.onopen = () => {
    onStatus("connected");
    socket?.send(JSON.stringify({ active_symbols: "full", req_id: 1 }));
  };
  socket.onmessage = async (event) => {
    const raw = await readDerivWebSocketMessage(event.data);
    if (!raw) return;
    const symbols = parseDerivActiveSymbolsMessage(raw);
    if (!symbols) return;
    finished = true;
    onSymbols(symbols);
    onStatus("closed");
    socket?.close();
  };
  socket.onerror = () => {
    onStatus("error");
    onSymbols([]);
  };
  socket.onclose = () => {
    socket = null;
    if (!finished) onStatus("closed");
  };
  return { close: () => { finished = true; socket?.close(); socket = null; } };
}

export function parseDerivTickMessage(raw: string, subscriptions: Array<{ internalSymbol: string; derivSymbol: string }>): DerivTick | undefined {
  try {
    const data = JSON.parse(raw) as { msg_type?: string; tick?: { symbol?: string; quote?: number; epoch?: number } };
    if (data.msg_type !== "tick" || !data.tick?.symbol || typeof data.tick.quote !== "number" || typeof data.tick.epoch !== "number") return undefined;
    const subscription = subscriptions.find((candidate) => candidate.derivSymbol === data.tick?.symbol);
    return subscription ? { symbol: subscription.internalSymbol, derivSymbol: data.tick.symbol, quote: data.tick.quote, epoch: data.tick.epoch } : undefined;
  } catch {
    return undefined;
  }
}

export function parseDerivCandleMessage(raw: string, subscriptions: Array<{ internalSymbol: string; derivSymbol: string }>): { symbol: string; derivSymbol: string; candles: DerivCandle[] } | undefined {
  try {
    const data = JSON.parse(raw) as { msg_type?: string; req_id?: number; echo_req?: { ticks_history?: string }; candles?: Array<{ epoch?: number; open?: number; high?: number; low?: number; close?: number }> };
    if (data.msg_type !== "candles" || !Array.isArray(data.candles)) return undefined;
    const derivSymbol = data.echo_req?.ticks_history ?? subscriptions.find((_, index) => data.req_id === index + 1)?.derivSymbol;
    const subscription = subscriptions.find((candidate) => candidate.derivSymbol === derivSymbol);
    const candles = data.candles.filter((candle) => [candle.epoch, candle.open, candle.high, candle.low, candle.close].every((value) => typeof value === "number" && Number.isFinite(value))).map((candle) => ({ epoch: candle.epoch as number, open: candle.open as number, high: candle.high as number, low: candle.low as number, close: candle.close as number }));
    return subscription && candles.length ? { symbol: subscription.internalSymbol, derivSymbol: subscription.derivSymbol, candles } : undefined;
  } catch {
    return undefined;
  }
}

export function selectCandleSubscriptions(subscriptions: Array<{ internalSymbol: string; derivSymbol: string }>, selectedInternalSymbol?: string) {
  const selected = subscriptions.find((subscription) => subscription.internalSymbol === selectedInternalSymbol);
  return selected ? [selected] : subscriptions.slice(0, 1);
}

export function connectDerivCandleStream(subscriptions: Array<{ internalSymbol: string; derivSymbol: string }>, onCandles: (result: { symbol: string; candles: DerivCandle[] }) => void, onStatus: (status: DerivStreamStatus) => void): DerivStreamController {
  let socket: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let closedByUser = false;
  let reconnectAttempt = 0;

  const connect = () => {
    if (closedByUser || typeof WebSocket === "undefined") {
      onStatus("error");
      return;
    }
    onStatus(reconnectAttempt ? "reconnecting" : "connecting");
    socket = new WebSocket(DERIV_TICK_ENDPOINT);
    socket.onopen = () => {
      reconnectAttempt = 0;
      onStatus("connected");
      subscriptions.forEach(({ derivSymbol }, index) => socket?.send(JSON.stringify({ ticks_history: derivSymbol, end: "latest", count: 30, style: "candles", granularity: 3600, subscribe: 1, req_id: index + 1 })));
    };
    socket.onmessage = async (event) => {
      const raw = await readDerivWebSocketMessage(event.data);
      if (!raw) return;
      const candles = parseDerivCandleMessage(raw, subscriptions);
      if (candles) onCandles(candles);
    };
    socket.onerror = () => onStatus("error");
    socket.onclose = () => {
      socket = null;
      if (closedByUser) {
        onStatus("closed");
        return;
      }
      reconnectAttempt += 1;
      reconnectTimer = window.setTimeout(connect, getDerivReconnectDelay(reconnectAttempt));
    };
  };

  connect();

  return {
    close: () => {
      closedByUser = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
      socket = null;
    },
  };
}

export function connectDerivTickStream(subscriptions: Array<{ internalSymbol: string; derivSymbol: string }>, onTick: (tick: DerivTick) => void, onStatus: (status: DerivStreamStatus) => void): DerivStreamController {
  let socket: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let closedByUser = false;
  let reconnectAttempt = 0;

  const connect = () => {
    if (closedByUser || typeof WebSocket === "undefined") {
      onStatus("error");
      return;
    }
    onStatus(reconnectAttempt ? "reconnecting" : "connecting");
    socket = new WebSocket(DERIV_TICK_ENDPOINT);
    socket.onopen = () => {
      reconnectAttempt = 0;
      onStatus("connected");
      subscriptions.forEach(({ derivSymbol }, index) => socket?.send(JSON.stringify({ ticks: derivSymbol, subscribe: 1, req_id: index + 1 })));
    };
    socket.onmessage = async (event) => {
      try {
        const raw = await readDerivWebSocketMessage(event.data);
        if (!raw) return;
        const tick = parseDerivTickMessage(raw, subscriptions);
        if (tick) onTick(tick);
      } catch {
        onStatus("error");
      }
    };
    socket.onerror = () => onStatus("error");
    socket.onclose = () => {
      socket = null;
      if (closedByUser) {
        onStatus("closed");
        return;
      }
      reconnectAttempt += 1;
      const delay = getDerivReconnectDelay(reconnectAttempt);
      reconnectTimer = window.setTimeout(connect, delay);
    };
  };

  connect();

  return {
    close: () => {
      closedByUser = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
      socket = null;
    },
  };
}
