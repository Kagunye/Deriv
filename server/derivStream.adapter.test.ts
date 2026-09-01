import { afterEach, describe, expect, it, vi } from "vitest";
import { connectDerivTickStream, getDerivSourceStatus, parseDerivActiveSymbolsMessage } from "../client/src/lib/derivStream";

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;

  constructor() {
    MockWebSocket.instances.push(this);
  }

  send(payload: string) {
    this.sent.push(payload);
  }

  close() {
    this.readyState = 3;
  }
}

describe("Deriv tick stream adapter", () => {
  afterEach(() => {
    MockWebSocket.instances = [];
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("accepts the current active_symbols response without requiring msg_type", () => {
    const symbols = parseDerivActiveSymbolsMessage(JSON.stringify({ active_symbols: [{ symbol: "R_75", exchange_is_open: 1, is_trading_suspended: 0 }] }));
    expect(symbols).toEqual([{ symbol: "R_75", exchange_is_open: 1, is_trading_suspended: 0 }]);
  });

  it("reports connection errors, reconnects after close, and returns to live-ready status", () => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", MockWebSocket);
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    const statuses: string[] = [];
    const controller = connectDerivTickStream([{ internalSymbol: "Volatility 75 Index", derivSymbol: "R_75" }], () => undefined, (status) => statuses.push(status));
    const first = MockWebSocket.instances[0];
    expect(statuses).toEqual(["connecting"]);
    first?.onopen?.();
    expect(statuses.at(-1)).toBe("connected");
    first?.onerror?.();
    expect(statuses.at(-1)).toBe("error");
    first?.onclose?.();
    vi.advanceTimersByTime(2000);
    const second = MockWebSocket.instances[1];
    expect(statuses.at(-1)).toBe("reconnecting");
    expect(second).toBeDefined();
    second?.onopen?.();
    expect(statuses.at(-1)).toBe("connected");
    expect(getDerivSourceStatus("connected")).toBe("LIVE_READY");
    expect(getDerivSourceStatus("reconnecting")).toBe("DEMO_DATA");
    controller.close();
  });
});
