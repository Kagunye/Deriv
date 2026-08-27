import { AiEventScore } from "./aiSummary";
import { EconomicEvent } from "./marketAnalysis";
import { fallbackEventScore } from "./aiSummary";

export type ScoredEvent = EconomicEvent & { aiScore: number; scoreSource: boolean };
export type EventScoreFilter = "all" | "50" | "75";
export type EventSort = "high" | "low";

export function scoreAndSortEvents(events: EconomicEvent[], aiScores: AiEventScore[] | undefined, filter: EventScoreFilter, sort: EventSort): ScoredEvent[] {
  return events
    .map((event) => {
      const match = aiScores?.find((item) => item.event.toLowerCase().includes(event.event.toLowerCase()) || event.event.toLowerCase().includes(item.event.toLowerCase()));
      return { ...event, aiScore: match?.score ?? fallbackEventScore(event.impact), scoreSource: Boolean(match) };
    })
    .filter((event) => filter === "all" || event.aiScore >= Number(filter))
    .sort((a, b) => sort === "high" ? b.aiScore - a.aiScore : a.aiScore - b.aiScore);
}
