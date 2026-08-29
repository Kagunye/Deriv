import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { buildMarketSnapshot } from "./marketAnalysis";
import { generateMarketSummary } from "./aiSummary";
import { buildSignalHistory } from "./signalHistory";
import { buildLiveSignals } from "./liveSignals";
import { MARKET_GROUPS, MARKETS, TIMEFRAMES } from "../shared/marketAnalysis";

const dynamicMarketInput = z.object({ symbol: z.string(), name: z.string(), group: z.enum(MARKET_GROUPS), quote: z.string(), price: z.number().nonnegative(), change: z.number(), precision: z.number().int().min(0).max(8), accent: z.string() });

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  market: router({
    catalog: publicProcedure.query(() => ({ markets: MARKETS, timeframes: TIMEFRAMES })),
    snapshot: publicProcedure
      .input(
        z.object({
          symbol: z.string().default(MARKETS[0].symbol),
          timeframe: z.enum(TIMEFRAMES).default("1h"),
          market: dynamicMarketInput.optional(),
        }),
      )
      .query(({ input }) => buildMarketSnapshot(input.symbol, input.timeframe, input.market)),
    aiSummary: publicProcedure
      .input(
        z.object({
          symbol: z.string().default(MARKETS[0].symbol),
          timeframe: z.enum(TIMEFRAMES).default("1h"),
        }),
      )
      .query(({ input }) => generateMarketSummary(input.symbol, input.timeframe)),
    history: publicProcedure
      .input(z.object({ symbol: z.string().default(MARKETS[0].symbol), market: dynamicMarketInput.optional() }))
      .query(({ input }) => buildSignalHistory(input.symbol, input.market)),
    liveSignals: publicProcedure.query(() => buildLiveSignals(Date.now())),
  }),
});

export type AppRouter = typeof appRouter;
