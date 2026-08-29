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

Deriv documentation review on 2026-08-27: the official Ticks Stream endpoint is unauthenticated market data; its request requires the short symbol obtained from active_symbols and supports subscribe=1 for updates. The Active Symbols endpoint accepts active_symbols="brief" or "full" and exposes the active underlying market identifiers used for tick subscriptions. The selected-market quote should therefore be keyed by the normalized Deriv symbol, with tick quote and epoch treated as the live price and timestamp; analysis remains separate when demo-generated.
References: https://developers.deriv.com/docs/data/ticks/ ; https://developers.deriv.com/docs/data/active-symbols/

Selected-price audit on 2026-08-27: the selected-market hero uses the matching live quote when `liveQuotes[symbol]` exists and otherwise falls back to the snapshot/catalog value with the existing demo disclosure. The active Live Signals rows remain keyed through the same normalized internal symbol. A preview captured during stream fallback correctly showed `Indicative price`/`Last refresh`; the implementation is designed to switch to `Live Deriv price`/`Last live tick` when the public tick stream reports a matching quote.

Live-price alignment verification on 2026-08-27: once the public stream connected, the desktop browser preview showed `Live Deriv price`, a current quote of 6,304.99, `Live quote · Deriv`, and `Last live tick`; the selected active-market card showed the same 6,304.99 quote with `Live Deriv`. Mobile preview retained the existing fallback label at capture time while the connection state changed, and the responsive hero remained readable without overflow.

Dynamic TP/SL verification on 2026-08-27: the Actionable context card and Live Signals board use the live quote as Entry when available, recalculate TP/SL directionally from that quote, and retain the demo snapshot levels during fallback. Desktop full-page preview showed the recalculated signal fields and live row levels; mobile preview showed `LIVE DERIV PRICE`, `Live quote · Deriv`, and a current quote with the market finder remaining readable.

Deriv OHLC documentation review on 2026-08-27: the official `ticks_history` endpoint accepts the short symbol from `active_symbols`, `end: "latest"`, `count`, `granularity`, and `style: "candles"`; granularity values include 60 seconds and above, and `subscribe: 1` can stream updates. The response is the documented source for candle OHLC data used to compute ATR. Reference: https://developers.deriv.com/docs/data/ticks-history/

ATR preview audit on 2026-08-27: initial load correctly keeps the selected signal on `Demo snapshot levels` until candle history has arrived. The app still renders the existing demo disclosure while the public OHLC stream is connecting, avoiding a false claim that ATR is live before sufficient candles are available.

Live ATR browser verification on 2026-08-27: once the public Deriv candle stream settled, the selected signal showed Entry 6333.67, TP 6526.35, SL 6241.92, and `Live ATR · 91.75 risk distance`. The Live Signals row showed the same live price and levels, confirming quote/candle alignment. Initial fallback behavior remains visible before candles arrive.

Mobile ATR verification on 2026-08-27: the live-feed banner, `LIVE DERIV PRICE`, current quote, and responsive market finder remain readable at 375px; the signal card’s two-column level layout remains configured to stack cleanly on mobile.

Canonical price audit on 2026-08-27: Deriv documents `active_symbols` as the source of currently active underlying markets and the `ticks` request as requiring the short symbol returned by `active_symbols`; the tick stream must therefore be matched by the exact response `tick.symbol`, not by a display name or MT5 alias. References: https://developers.deriv.com/docs/data/active-symbols/ and https://developers.deriv.com/docs/data/ticks/

Canonical symbol/price verification on 2026-08-27: after active-symbol discovery, the Live Signals rows are enriched with discovered Deriv market names, exact Deriv symbols, and live quote source labels. The selected-market finder uses the same normalized internal market key, while the adapter only accepts ticks whose response symbol matches the subscribed canonical Deriv symbol. Desktop and mobile previews remained readable; the UI clearly distinguishes live Deriv prices from demo fallback values.

Canonical price-surface verification on 2026-08-27: desktop and mobile previews show discovered-market labels and live quote source treatment across the active-symbol finder and Live Signals board. The app accepts a quote only when the tick’s canonical Deriv symbol matches the discovered market’s `derivSymbol`; mismatches fall back rather than display a stale or cross-variant price. Alert creation and notification copy now carry the canonical Deriv symbol alongside the internal row key.

Deriv Charts inspection on 2026-08-28: https://charts.deriv.com/deriv is a TradingView-powered interactive chart client. The loaded chart identified the canonical synthetic symbol R_25 and exposed current OHLC text in the rendered chart UI, but the page itself is a client application rather than a documented JSON market-data endpoint. The existing Derivscope WebSocket adapter already uses the official public active_symbols, ticks, and ticks_history interfaces; integration should therefore use the chart page only as a UI/reference source unless an officially documented endpoint is identified, not scrape rendered TradingView canvases.

Timeframe-link verification on 2026-08-28: Derivscope now maps 5m, 15m, 1h, 4h, and 1D to TradingView-style interval values 5, 15, 60, 240, and D in the outbound charts.deriv.com URL. Browser testing of https://charts.deriv.com/deriv?symbol=R_25&interval=60 loaded the correct R_25 market but displayed the chart client’s default 24h interval, so the URL parameter is carried as requested context but is not guaranteed to be honored by the current Deriv Charts client. The UI tooltip and accessible label disclose this limitation.

Canonical symbol accuracy audit on 2026-08-28: normalized active-symbol matches are now ranked instead of taking the first loose alias match, duplicate canonical Deriv symbols are not reused across internal markets, and live quotes are accepted only when both the internal market key and exact canonical derivSymbol match. Untagged, wrong-symbol, NaN, stale/mismatched quotes fall back to catalog values instead of being labeled live. 54 Vitest tests, TypeScript, production build, and mobile preview passed.

Final source-label verification on 2026-08-28: mobile and desktop previews show the selected market and active-symbol cards using the same canonical market identity and live-price source label. Live Deriv prices display only after exact derivSymbol matching; mismatched, untagged, invalid, or stale rows remain demo fallback. Browser alerts now require canonical derivSymbol metadata, and legacy persisted alerts without it are discarded or ignored.

Dashboard order verification on 2026-08-28: the Live Signals panel now renders immediately after the metric cards and before the Price Action chart within the analysis flow. Full-page mobile and desktop previews confirm the order without changing signal controls, chart timeframe controls, or selected-market context. 56 Vitest tests, TypeScript, and production build pass.

Full active-universe research on 2026-08-28: Deriv’s official active_symbols comparison documents that the current response uses underlying_symbol, underlying_symbol_name, underlying_symbol_type, and pip_size; older display_name, symbol, symbol_type, and pip fields are legacy names. Spot fields are not part of the current response, so real-time prices must come from ticks. Official references: https://developers.deriv.com/comparison/active-symbols/ ; https://developers.deriv.com/docs/data/active-symbols/ ; https://developers.deriv.com/docs/data/ticks/ ; https://developers.deriv.com/docs/data/ticks-history/ .

Full-universe live verification on 2026-08-28: the public Deriv WebSocket returned 89 active symbols with the official full schema. The preview displayed 89 of 89 markets, including synthetic indices, stock indices, cryptocurrencies, Forex, and commodities. Live tick labels and canonical Deriv symbols matched on populated rows; markets without an available tick showed “Awaiting quote” rather than an invented price. Full active-symbol discovery is now wired to the market finder, selectors, filters, canonical subscriptions, and dynamic snapshot metadata.

Performance safeguard: all discovered markets remain subscribed to the Deriv tick stream for live card prices, while OHLC/ATR candle history is requested only for the selected market. This avoids opening 89 candle streams simultaneously. Regression coverage confirms selected-market candle selection and fallback behavior. Mobile preview remains the intended swipeable rail; the discovery handshake can initially show the nine-market fallback before the full 89-symbol response arrives, then updates to the complete list.

Research-workspace verification on 2026-08-29: mobile and desktop full-page previews show the Research & analysis workspace title, distinct live Deriv price context, demo research signal disclosure, four-factor signal reasoning, position-size calculator, drawdown/loss-streak metrics, and trending-versus-ranging condition breakdown. Live tick rows show actual Deriv timestamps; non-live rows show Research snapshot without a fabricated clock.

Stable-level verification on 2026-08-29: mobile and desktop Live Signals tables continue to show current live quote context separately from the signal’s fixed Entry, TP, and SL levels. The live price/timestamp path updates from canonical Deriv quotes, while the research level columns remain sourced from the row snapshot and do not recalculate on quote refresh.

Closed-market verification on 2026-08-29: mobile and desktop previews retain readable Live Signals layout. Rows now distinguish OPEN activity from CLOSED, SUSPENDED, and STATUS UNKNOWN states; non-open rows are forced to WAIT, do not receive live-price eligibility, and have their alert control disabled. Official active_symbols fields exchange_is_open and is_trading_suspended are normalized into canonical availability states.

Closed-market final verification on 2026-08-29: mobile and desktop Live Signals layouts remain readable after status guards. The row contract now has a testable availability overlay: only OPEN preserves ACTIVE; CLOSED, SUSPENDED, and UNKNOWN become WAIT, are labeled explicitly, and their alert controls are disabled in the UI.

Saved-status label verification on 2026-08-29: mobile and desktop market finder and Live Signals headers no longer display “Saved locally.” Search, filter, sort, and local-storage persistence behavior remain unchanged; the cleaned headers preserve the market count and filter controls.

Live-only verification on 2026-08-29: when the Deriv stream is not connected or no quote is fresh and canonical, the Live Signals panel displays “No verified live signals available” rather than demo rows. Mobile and desktop layouts remain readable; research price-action, signal reasoning, and Signal History remain available separately.
