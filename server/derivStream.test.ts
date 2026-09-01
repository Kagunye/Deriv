import { describe, expect, it } from "vitest";
import { getDerivReconnectDelay, getDerivSourceStatus, parseDerivCandleMessage, parseDerivTickMessage, readDerivWebSocketMessage, selectCandleSubscriptions } from "../client/src/lib/derivStream";

const subscriptions = [{ internalSymbol: "Volatility 75 Index", derivSymbol: "R_75" }];

describe("Deriv public tick stream", () => {
  it("uses exponential reconnect backoff and falls back to demo status outside a connection", () => {
    expect(getDerivReconnectDelay(1)).toBe(2000);
    expect(getDerivReconnectDelay(5)).toBe(30000);
    expect(getDerivReconnectDelay(6)).toBe(30000);
    expect(getDerivSourceStatus("connected")).toBe("LIVE_READY");
    expect(getDerivSourceStatus("error")).toBe("DEMO_DATA");
    expect(getDerivSourceStatus("reconnecting")).toBe("DEMO_DATA");
  });

  it("normalizes browser WebSocket text, Blob, and ArrayBuffer payloads", async () => {
    const payload = JSON.stringify({ msg_type: "tick", tick: { symbol: "R_75", quote: 4822.12, epoch: 1787856000 } });
    expect(await readDerivWebSocketMessage(payload)).toBe(payload);
    expect(await readDerivWebSocketMessage(new Blob([payload]))).toBe(payload);
    expect(await readDerivWebSocketMessage(new TextEncoder().encode(payload).buffer)).toBe(payload);
  });

  it("maps a Deriv tick response to the dashboard market identifier", () => {
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "tick", tick: { symbol: "R_75", quote: 4822.12, epoch: 1787856000 } }), subscriptions)).toEqual({ symbol: "Volatility 75 Index", derivSymbol: "R_75", quote: 4822.12, epoch: 1787856000 });
  });

  it("maps a Deriv candle response to the dashboard market identifier", () => {
    const result = parseDerivCandleMessage(JSON.stringify({ msg_type: "candles", echo_req: { ticks_history: "R_75" }, candles: [
      { epoch: 1787856000, open: 4800, high: 4830, low: 4790, close: 4822.12 },
      { epoch: 1787856060, open: 4822.12, high: 4840, low: 4810, close: 4830.4 },
    ] }), subscriptions);
    expect(result).toEqual({ symbol: "Volatility 75 Index", derivSymbol: "R_75", candles: [
      { epoch: 1787856000, open: 4800, high: 4830, low: 4790, close: 4822.12 },
      { epoch: 1787856060, open: 4822.12, high: 4840, low: 4810, close: 4830.4 },
    ] });
  });

  it("limits candle subscriptions to the selected market while preserving the full tick universe", () => {
    const allSubscriptions = [
      { internalSymbol: "Volatility 75 Index", derivSymbol: "R_75" },
      { internalSymbol: "BTC/USD", derivSymbol: "cryBTCUSD" },
      { internalSymbol: "EUR/USD", derivSymbol: "frxEURUSD" },
    ];
    expect(selectCandleSubscriptions(allSubscriptions, "BTC/USD")).toEqual([allSubscriptions[1]]);
    expect(selectCandleSubscriptions(allSubscriptions, "missing")).toEqual([allSubscriptions[0]]);
  });

  it("ignores malformed and unsubscribed messages", () => {
    expect(parseDerivTickMessage("not-json", subscriptions)).toBeUndefined();
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "tick", tick: { symbol: "UNKNOWN", quote: 1, epoch: 1 } }), subscriptions)).toBeUndefined();
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "time", time: 1 }), subscriptions)).toBeUndefined();
  });
});
