import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

import { invokeLLM } from "./_core/llm";
import { generateMarketSummary } from "./aiSummary";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const mockedInvokeLLM = vi.mocked(invokeLLM);

const validResponse = {
  id: "summary-test",
  created: 0,
  model: "test-model",
  choices: [
    {
      index: 0,
      finish_reason: "stop",
      message: {
        role: "assistant" as const,
        content: JSON.stringify({
          headline: "Gold is sensitive to the next macro catalyst",
          impact: "mixed",
          impactScore: 58,
          summary: "Macro events may increase volatility while the technical read remains constructive.",
          catalysts: ["US confidence data"],
          watchouts: ["Fast repricing around the release"],
          horizon: "Next session",
          eventScores: [{ event: "US Consumer Confidence", score: 78 }, { event: "Fed speaker", score: 54 }],
        }),
      },
    },
  ],
};

beforeEach(() => {
  mockedInvokeLLM.mockReset();
});

describe("asset-aware AI summary procedure", () => {
  it("passes selected asset context, timeframe, news, and events to the model", async () => {
    mockedInvokeLLM.mockResolvedValue(validResponse);

    const summary = await generateMarketSummary("XAUUSD", "4h");
    const request = mockedInvokeLLM.mock.calls[0]?.[0];
    const userPrompt = String(request?.messages[1]?.content);

    expect(summary.impact).toBe("mixed");
    expect(userPrompt).toContain("XAUUSD");
    expect(userPrompt).toContain("4h");
    expect(userPrompt).toContain("US Consumer Confidence");
    expect(userPrompt).toContain("Fed speaker");
  });

  it("exposes the same behavior through the market.aiSummary procedure", async () => {
    mockedInvokeLLM.mockResolvedValue(validResponse);
    const ctx = {
      user: undefined,
      req: {} as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };

    const result = await appRouter.createCaller(ctx).market.aiSummary({ symbol: "EURUSD", timeframe: "15m" });

    expect(result.headline).toContain("Gold");
    expect(mockedInvokeLLM.mock.calls[0]?.[0].messages[1]?.content).toContain("EURUSD");
    expect(mockedInvokeLLM.mock.calls[0]?.[0].messages[1]?.content).toContain("15m");
  });

  it("fails clearly when the model returns no content", async () => {
    mockedInvokeLLM.mockResolvedValue({ ...validResponse, choices: [{ ...validResponse.choices[0], message: { ...validResponse.choices[0].message, content: "" } }] });

    await expect(generateMarketSummary("Volatility 75 Index", "1h")).rejects.toThrow("no content");
  });
});
