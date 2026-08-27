import { invokeLLM } from "./_core/llm";
import { buildMarketSnapshot } from "./marketAnalysis";
import { AiMarketSummary, parseAiMarketSummary } from "../shared/aiSummary";
import { Timeframe } from "../shared/marketAnalysis";

function contentToText(content: string | Array<{ type: string; text?: string }>) {
  if (typeof content === "string") return content;
  return content.map((part) => part.text ?? "").join("\n");
}

export async function generateMarketSummary(symbol: string, timeframe: Timeframe): Promise<AiMarketSummary> {
  const snapshot = buildMarketSnapshot(symbol, timeframe);
  const context = {
    asset: snapshot.market.name,
    symbol: snapshot.market.symbol,
    marketType: snapshot.market.group,
    timeframe: snapshot.timeframe,
    indicativePrice: snapshot.market.price,
    directionalBias: snapshot.signal.direction,
    signalConfidence: snapshot.signal.confidence,
    technicals: snapshot.indicators,
    recentNews: snapshot.news.map(({ source, time, title, summary, tone }) => ({ source, time, title, summary, tone })),
    upcomingEvents: snapshot.events,
  };

  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: "You are an impartial market-context analyst inside a trading dashboard. Summarize how the supplied recent events and news could affect the selected asset. Do not give personalized financial advice, trade instructions, guaranteed predictions, or invent facts. Clearly separate event-driven impact from technical context. Return only JSON matching the requested schema.",
      },
      {
        role: "user",
        content: `Analyze this selected asset context:\n${JSON.stringify(context, null, 2)}\n\nWrite a concise dashboard summary. Mention if the asset is synthetic and therefore macro events may have limited direct impact.`,
      },
    ],
    maxTokens: 500,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "market_impact_summary",
        strict: true,
        schema: {
          type: "object",
          properties: {
            headline: { type: "string" },
            impact: { type: "string", enum: ["bullish", "bearish", "mixed", "limited"] },
            impactScore: { type: "number", minimum: 0, maximum: 100 },
            summary: { type: "string" },
            catalysts: { type: "array", items: { type: "string" }, maxItems: 3 },
            watchouts: { type: "array", items: { type: "string" }, maxItems: 3 },
            horizon: { type: "string" },
            eventScores: {
              type: "array",
              maxItems: 8,
              items: {
                type: "object",
                properties: { event: { type: "string" }, score: { type: "number", minimum: 0, maximum: 100 } },
                required: ["event", "score"],
                additionalProperties: false,
              },
            },
          },
          required: ["headline", "impact", "impactScore", "summary", "catalysts", "watchouts", "horizon", "eventScores"],
          additionalProperties: false,
        },
      },
    },
  });

  const rawContent = response.choices[0]?.message?.content;
  if (!rawContent) throw new Error("AI summary returned no content");
  return parseAiMarketSummary(contentToText(rawContent));
}
