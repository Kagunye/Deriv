# Deriv streaming integration notes

Official Deriv documentation confirms that tick streaming is a market-data endpoint and supports subscribing to a specific symbol. The official JavaScript example uses `wss://ws.binaryws.com/websockets/v3`, sends `{ ticks: "1HZ100V", subscribe: 1, req_id: 2 }`, and reads `data.tick.quote` plus `data.tick.epoch` from messages with `msg_type: "tick"`.

Deriv’s newer public Options WebSocket endpoint is documented as `https://api.derivws.com/trading/v1/options/ws/public` with no authentication for public market data, but the legacy-compatible JavaScript examples use the `ws.binaryws.com/websockets/v3` endpoint for the tick API and support synthetic symbols. This project will use a browser-side public tick adapter for open-dashboard monitoring, with graceful demo fallback when the feed or browser WebSocket is unavailable. No authenticated account actions or trade execution are included.

References:
- https://developers.deriv.com/docs/data/ticks/
- https://developers.deriv.com/docs/examples/
- https://developers.deriv.com/docs/options/ws-public/


Live probe verification on 2026-08-27: the current public endpoint accepts `{ "active_symbols": "brief", "req_id": 1 }`; including the legacy `product_type` field returns `InputValidationFailed`. Returned records use `underlying_symbol`, `underlying_symbol_name`, and `pip_size`. The dashboard now normalizes those fields and the browser preview confirmed discovered labels such as Volatility 75 (1s) Index · 1HZ75V, EUR/USD · frxEURUSD, and dynamically selected live quotes.

Active-symbol finder verification on 2026-08-27: desktop preview shows a compact three-column market grid beneath the selected-market hero, with search, group, and sort controls. Mobile preview at 375px stacks the controls into a full-width search field plus two select controls, with single-column market cards and readable selected-state styling. No overflow was visible in either capture.

Contract-type verification on 2026-08-27: desktop preview shows BUY beside LONG in the main Actionable context card, BUY/SELL in the Current signal board, and a Contract column in Signal History. Mobile preview remains readable in the top viewport; the compact signal-card layout keeps the contract badge visible without overflow.

Live contract filter verification on 2026-08-27: desktop full-page preview shows the Contract type segmented control with All, BUY, and SELL options plus a filtered-signal count above the ranked table; the expanded Contract column remains aligned. Mobile full-page preview shows the filter row wrapping cleanly and the Live Signals board remains readable in its horizontally scrollable table container.

Live contract-filter persistence verification on 2026-08-27: mobile preview confirms the dashboard still loads with the existing finder controls and responsive layout after adding the shared persisted filter state. Desktop first capture occurred during the brief HMR loading screen; the implementation was additionally validated by TypeScript and Vitest, while the mobile loaded preview remained stable.

Live active-filter badge verification on 2026-08-27: desktop preview shows the count badge alongside the All/BUY/SELL segmented control and Saved locally indicator; it remains compact and aligned above the ranked board. Mobile full-page preview preserves the responsive filter layout and the Live Signals board remains readable inside its horizontal table region.

Interactive badge verification on 2026-08-27: in the browser preview, clicking BUY changed the Live Signals board to 6 signals and the badge text `1 active filter`; clicking All restored 9 signals and `0 active filters`. The browser element list exposed All/BUY/SELL controls and the extracted page text confirmed both rendered states.

Clear Filters verification on 2026-08-27: desktop preview shows the reset action beside the active-filter badge above the Live Signals board without disturbing table alignment. Mobile preview keeps the badge, Clear filters action, and Saved locally status wrapped within the responsive filter row while the horizontally scrollable signal table remains intact.

Clear Filters interaction verification on 2026-08-27: after opening the browser preview and selecting BUY, the Live Signals board rendered `6 signals`, `1 active filter`, and an accessible `Clear filters` button beside the badge. The reset action was then ready for direct interaction testing.

Clear Filters reset proof on 2026-08-27: after BUY was selected, clicking the accessible Clear filters button returned the Live Signals board to `9 signals` and `0 active filters`; the All tab was active and the reset control remained visible in its neutral disabled state.
