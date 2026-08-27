import { AlertPreferences } from "./marketAnalysis";

export const ALERT_STORAGE_KEY = "deriv-demo-alert";

export function serializeAlertPreferences(preferences: AlertPreferences) {
  return JSON.stringify(preferences);
}

export function parseAlertPreferences(value: string | null): AlertPreferences | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<AlertPreferences>;
    if (
      typeof parsed.enabled !== "boolean" ||
      typeof parsed.market !== "string" ||
      !["LONG", "SHORT", "ANY"].includes(parsed.signal ?? "") ||
      typeof parsed.priceThreshold !== "number" ||
      !["above", "below"].includes(parsed.thresholdDirection ?? "") ||
      !["in-app", "email"].includes(parsed.channel ?? "")
    ) {
      return null;
    }
    return parsed as AlertPreferences;
  } catch {
    return null;
  }
}

export function updateAlertPreferences(
  current: AlertPreferences,
  patch: Partial<AlertPreferences>,
): AlertPreferences {
  return { ...current, ...patch };
}
