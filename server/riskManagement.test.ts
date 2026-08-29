import { describe, expect, it } from "vitest";
import { calculatePositionSize } from "../shared/riskManagement";

describe("position size calculator", () => {
  it("sizes a position from balance, risk, and stop distance", () => {
    const result = calculatePositionSize({ balance: 10_000, riskPercent: 1, entry: 100, stop: 95 });
    expect(result?.riskAmount).toBe(100);
    expect(result?.stopDistance).toBe(5);
    expect(result?.units).toBe(20);
    expect(result?.lossAtStop).toBe(100);
  });

  it("applies an explicit contract multiplier", () => {
    const result = calculatePositionSize({ balance: 2_000, riskPercent: 2, entry: 50, stop: 48, contractMultiplier: 10 });
    expect(result?.units).toBe(2);
    expect(result?.lossAtStop).toBe(40);
  });

  it("rejects unsafe or unusable inputs", () => {
    expect(calculatePositionSize({ balance: 0, riskPercent: 1, entry: 100, stop: 95 })).toBeNull();
    expect(calculatePositionSize({ balance: 1000, riskPercent: 101, entry: 100, stop: 95 })).toBeNull();
    expect(calculatePositionSize({ balance: 1000, riskPercent: 1, entry: 100, stop: 100 })).toBeNull();
  });
});
