import { describe, expect, it } from "vitest";
import { getDerivReconnectDelay, getDerivSourceStatus, parseDerivTickMessage } from "../client/src/lib/derivStream";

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

  it("maps a Deriv tick response to the dashboard market identifier", () => {
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "tick", tick: { symbol: "R_75", quote: 4822.12, epoch: 1787856000 } }), subscriptions)).toEqual({ symbol: "Volatility 75 Index", quote: 4822.12, epoch: 1787856000 });
  });

  it("ignores malformed and unsubscribed messages", () => {
    expect(parseDerivTickMessage("not-json", subscriptions)).toBeUndefined();
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "tick", tick: { symbol: "UNKNOWN", quote: 1, epoch: 1 } }), subscriptions)).toBeUndefined();
    expect(parseDerivTickMessage(JSON.stringify({ msg_type: "time", time: 1 }), subscriptions)).toBeUndefined();
  });
});
