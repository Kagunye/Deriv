export type PositionSizeInput = {
  balance: number;
  riskPercent: number;
  entry: number;
  stop: number;
  contractMultiplier?: number;
};

export type PositionSizeResult = {
  riskAmount: number;
  stopDistance: number;
  units: number;
  lossAtStop: number;
};

export function calculatePositionSize(input: PositionSizeInput): PositionSizeResult | null {
  const values = [input.balance, input.riskPercent, input.entry, input.stop, input.contractMultiplier ?? 1];
  if (values.some((value) => !Number.isFinite(value)) || input.balance <= 0 || input.riskPercent <= 0 || input.riskPercent > 100 || (input.contractMultiplier ?? 1) <= 0) return null;
  const stopDistance = Math.abs(input.entry - input.stop);
  if (stopDistance <= 0) return null;
  const riskAmount = input.balance * (input.riskPercent / 100);
  const units = riskAmount / (stopDistance * (input.contractMultiplier ?? 1));
  return { riskAmount, stopDistance, units, lossAtStop: units * stopDistance * (input.contractMultiplier ?? 1) };
}
