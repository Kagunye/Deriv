# Project TODO

- [x] Establish the Deriv Analysis Platform shell with persistent navigation and responsive dashboard layout.
- [x] Add an interactive market selector covering synthetic indices, forex pairs, and commodities from the supplied specification.
- [x] Add timeframe controls and a responsive price-chart visualization with technical indicator overlays.
- [x] Add clear signal cards with directional bias, confidence, entry context, targets, and risk notes.
- [x] Add market-news and economic-event context for the selected market.
- [x] Add an always-visible demo-mode badge and transparent risk disclaimer.
- [x] Add an alert configuration flow for signal and price-threshold notifications.
- [x] Add backend-ready data contracts and a safe demo-data boundary for future Deriv connectivity.
- [x] Add unit tests covering dashboard data contracts and alert configuration behavior.
- [x] Validate responsive visual quality, TypeScript, build, and tests.
- [x] Save a final checkpoint and deliver the completed project version.

## Notes

- Live Deriv / MetaTrader credentials from the attached source are not used in the web app.
- Notification controls are implemented as a user-facing configuration experience; live delivery requires a future data/notification integration.
- No trade execution is included. The platform is informational and educational only.

- [x] Add an AI-powered news summary procedure that explains likely impact on the selected asset.
- [x] Add the AI summary card to the market-news panel with loading, error, refresh, and demo-mode states.
- [x] Add tests for selected-asset context and AI summary response handling.

- [x] Add per-event AI impact scores to the market summary contract and response validation.
- [x] Add News & events controls to filter by minimum score and sort highest-to-lowest or lowest-to-highest.
- [x] Add fallback scores, empty states, and tests for event filtering behavior.

- [x] Make signal outputs explicit with Entry, TP, SL, strength, and advice fields.
- [x] Refine the signal card labels and advice presentation for rapid reading.
- [x] Add tests covering explicit TP/SL/entry and advice output for long and short signals.

- [x] Add a transparent, deterministic demo signal-history contract with entries, outcomes, and result metadata.
- [x] Add history accuracy calculations and selected-market filtering.
- [x] Build a Signal History section showing prior entry, TP, SL, outcome, strength, and accuracy.
- [x] Add tests for history calculations, outcome counts, and market filtering.

- [x] Make demo signal-history timestamps deterministic across identical inputs.
- [x] Add explicit Signal History error and empty states.
- [x] Add procedure-level selected-market filtering coverage and history failure-state coverage.

- [x] Add cumulative equity-curve data to the signal-history contract.
- [x] Build an equity-curve chart showing cumulative R performance over historical signal dates.
- [x] Add tests for cumulative performance transformation and flat/open-result handling.

- [x] Add a typed current-signal table contract with market, direction, entry, TP, SL, strength, timeframe, and status.
- [x] Add a server procedure aggregating current demo signals across supported markets.
- [x] Build a responsive live-signals table with refresh/status labeling and market navigation.
- [x] Add tests for signal aggregation, sorting, and transparent demo/live-ready status.

- [x] Add browser-alert persistence, permission status, and per-signal entry-hit helper contracts.
- [x] Add Live Signals controls to enable or disable browser alerts for individual rows.
- [x] Add entry-price monitoring with one-shot browser notifications and in-app fallback guidance.
- [x] Add tests for permission states, entry matching, alert persistence, and notification de-duplication.

- [x] Refactor live-signal row actions into separate valid accessible buttons.
- [x] Add polling-based entry-alert monitoring for changing live-signal prices.
- [x] Add permission-state and one-shot notification suppression tests.

- [x] Make demo live-signal prices and refresh timestamps vary by polling window.
- [x] Add tests proving repeated polling changes prices and an entry-hit alert can trigger only once.

- [x] Add an end-to-end-style repeated-poll test proving an entry alert transitions to triggered after the first hit and stays suppressed on later polls.

- [x] Add an integration-style alert-monitoring evaluator covering successive live-signal snapshots, persisted state transitions, and one-shot suppression.

- [x] Review Deriv streaming API requirements and choose a browser-safe live-data boundary.
- [x] Add a Deriv streaming adapter with connection, reconnect, subscription, and fallback states.
- [x] Use live quotes for signal-board prices and entry-alert evaluation when available.
- [x] Add tests for quote parsing, reconnect/fallback behavior, and live entry-hit alerts.

- [x] Render the streamed current price and last live tick in each Live Signals row.
- [x] Add reconnect and fallback status tests for connection error and close handling.

- [x] Add adapter-level tests that simulate WebSocket error and close events, verify reconnect scheduling, and confirm demo fallback status transitions.

- [x] Add typed active-symbol discovery and normalization from Deriv’s public WebSocket.
- [x] Replace the hardcoded selector source and streaming subscription list with discovered markets.
- [x] Preserve supported-market filtering and a curated fallback when discovery fails.
- [x] Add tests for discovery parsing, group mapping, de-duplication, and fallback behavior.

- [x] Add explicit assertions that discovered synthetic, forex, and commodity markets retain their correct groups.

- [x] Add search, market-group filtering, and sort controls to the dynamically discovered active-symbol list.
- [x] Add deterministic helper tests for active-symbol filtering and sorting behavior.
- [x] Verify the controls on desktop and mobile, then run TypeScript, Vitest, and the production build.

- [x] Define a versioned local-storage contract for active-symbol search, group, and sort preferences.
- [x] Restore valid preferences safely on load and persist updates without disrupting the active-symbol finder.
- [x] Add persistence tests and verify TypeScript, Vitest, production build, and responsive behavior.

- [x] Guard active-market preference local-storage reads and writes against blocked or unavailable storage.
- [x] Re-verify the persisted-preferences finder at a mobile viewport after the final implementation.

- [x] Add an explicit BUY/SELL contract type to signal contracts, with WAIT remaining non-actionable.
- [x] Display contract type in the main signal card and live signal board.
- [x] Add mapping tests and verify TypeScript, Vitest, production build, and responsive UI.

- [x] Add BUY/SELL/All contract-type filtering to the Live Signals board.
- [x] Preserve strength ranking within filtered Live Signals results and add an empty state.
- [x] Add filter helper tests and verify desktop/mobile UI, TypeScript, Vitest, and production build.

- [x] Extend active-market local preferences to persist the selected Live Signals contract filter.
- [x] Restore and update the Live Signals filter safely across normal, malformed, and blocked storage cases.
- [x] Add persistence tests and verify TypeScript, Vitest, production build, and responsive behavior.

- [x] Add a visual badge showing the number of active filters on the Live Signals board.
- [x] Keep the active-filter count synchronized with the All/BUY/SELL contract filter and provide accessible text.
- [x] Verify the badge states on desktop and mobile, then run TypeScript, Vitest, and the production build.

- [x] Verify the Live Signals badge shows 0 active filters for All and 1 active filter for BUY/SELL through browser interaction proof, rendered helper state coverage, and loaded preview.
- [x] Add a UI-facing badge-label helper assertion documenting both active-filter states.

- [x] Add an accessible Clear Filters button beside the Live Signals active-filter badge.
- [x] Reset the Live Signals contract filter to All and synchronize the persisted preference.
- [x] Verify reset interaction, responsive layout, TypeScript, Vitest, and production build.

- [x] Verify Deriv’s official public tick and active-symbol response fields against the current live quote adapter.
- [x] Align the selected-market price and timestamp with the matching live Deriv quote, with safe demo fallback when unavailable.
- [x] Add live-price mapping tests and verify the dashboard, TypeScript, Vitest, and production build.

- [x] Define direction-aware dynamic TP/SL calculations from a live Deriv quote with precision-safe fallback behavior.
- [x] Apply dynamic TP/SL levels to the selected signal and Live Signals rows without changing demo snapshot levels when no live quote exists.
- [x] Add deterministic TP/SL calculation tests and verify the dashboard, TypeScript, Vitest, responsive UI, and production build.

- [x] Verify Deriv OHLC candle request and response fields against official documentation.
- [x] Add live OHLC candle retrieval and Wilder ATR calculation for direction-aware TP/SL levels.
- [x] Preserve fixed-distance/demo fallback when OHLC data is unavailable or insufficient.
- [x] Add ATR and live-level tests, then verify the dashboard, TypeScript, Vitest, responsive UI, and production build.

- [x] Add automated integration coverage proving selected-signal and Live Signals TP/SL switch to ATR levels and fall back when ATR data is unavailable.

- [x] Audit discovered Deriv symbol metadata and identify any MT5/demo alias mismatch in current price surfaces.
- [x] Make canonical discovered Deriv symbols the source of truth for listings, selected prices, signal rows, candles, and alerts.
- [x] Add mapping tests proving every displayed live price belongs to the displayed Deriv symbol, including V75 variants and fallback behavior.
- [x] Verify all price surfaces on desktop/mobile, then run TypeScript, Vitest, and the production build.

- [x] Rework live tick, candle, and alert identity so canonical discovered Deriv symbols remain the source of truth with one tested mapping back to internal selection keys.
- [x] Update selected-market, Live Signals, active-symbol, and alert displays to show matching discovered metadata and canonical symbols.
- [x] Add integration tests covering V75/1HZ75V-style variants across quote mapping, row enrichment, selected levels, and alerts.
- [x] Re-verify every affected price surface and alert interaction after the canonical-identity fix.

- [x] Focus the dashboard page for mobile screens with a compact top bar, prioritized selected-market hero, and tighter vertical rhythm.
- [x] Improve mobile touch targets, control wrapping, card hierarchy, and signal readability without changing market-data behavior.
- [x] Verify 375px and wider responsive layouts, run tests and production build, and save the mobile-focused checkpoint.

- [x] Make Active Symbols market cards horizontally swipeable on mobile while retaining the desktop grid.
- [x] Preserve card selection, filtering, sorting, live-price labels, keyboard focus, and touch-friendly affordances in the mobile rail.
- [x] Verify 375px and wider responsive layouts, run tests and production build, and save the swipeable-market checkpoint.

- [x] Keep official Deriv public WebSocket data as the market-data source and document the chart-page boundary.
- [x] Add an Open in Deriv Charts action for the selected market using the exact canonical Deriv symbol.
- [x] Verify chart-link symbol safety, mobile/desktop presentation, tests, and production build before checkpointing.

- [x] Verify the Deriv Charts URL carries the selected Derivscope timeframe request and document that the current chart client may ignore the interval parameter.
- [x] Carry the selected Derivscope timeframe in the canonical Deriv Charts link and surface the requested context in the UI, with the client limitation disclosed.
- [x] Add timeframe URL mapping tests and verify responsive presentation, full test suite, TypeScript, production build, and checkpoint.

- [x] Audit all internal-to-canonical Deriv symbol mappings and reject ambiguous or mismatched active-symbol responses.
- [x] Ensure live ticks, OHLC candles, signal levels, market cards, hero prices, and alerts all use the same canonical Deriv symbol identity.
- [x] Add regression tests for alias collisions, missing symbols, stale quotes, and fallback-source labeling; verify UI, TypeScript, full tests, build, and checkpoint.

- [x] Move the Live Signals table above the Price Action chart in the dashboard flow.
- [x] Preserve responsive spacing, selected-market context, and signal/chart functionality after the reorder.
- [x] Verify desktop/mobile section order, run tests and production build, and save the reordered-dashboard checkpoint.

- [x] Expand market discovery from the curated subset to all supported Deriv active symbols with canonical metadata.
- [x] Preserve exact live tick/candle identity, searchable/filterable cards, and safe handling for unsupported or incomplete symbols across the expanded universe.
- [x] Verify full-market discovery and display behavior, performance, responsive UI, tests, production build, and checkpoint.

- [x] Limit OHLC/ATR subscriptions to the selected market while retaining tick subscriptions for every discovered market, with regression coverage.
- [x] Save a checkpoint for the verified full active-market expansion.

- [x] Push the latest saved Derivscope code to the user’s GitHub repository and verify the remote commit or export result.

- [x] Diagnose and fix the non-working Signal History section, including query loading/error handling, selected-market filtering, table rendering, and equity curve output.
- [x] Add regression coverage and verify Signal History on mobile and desktop with full tests, TypeScript, production build, and checkpoint.

- [x] Verify the repaired Signal History table and equity curve on a desktop viewport and record the result.
- [x] Save a checkpoint after the Signal History fix once desktop and mobile verification are complete.

- [x] Reposition the product as a Research & Analysis Workspace and clearly separate live market data from demo/backtested research signals.
- [x] Replace misleading or broken timestamp/source copy with accurate live-tick timestamps and honest fallback labeling.
- [x] Add transparent signal reasoning covering trend, momentum, volatility, and structure rather than only directional output.
- [x] Add drawdown, loss-streak, and condition-aware research metrics where the current demo history supports them.
- [x] Add a position-size calculator based on account balance, risk percentage, and stop-loss distance, with educational risk disclosures.
- [x] Validate the new contracts/calculations and responsive UI with tests, TypeScript, production build, and checkpoint.

- [x] Add condition-aware research metrics to Signal History by segmenting demo records into transparent trending and ranging samples.
- [x] Add regression tests and verify the condition-aware metrics in the responsive history UI before checkpointing.

- [x] Verify the condition-aware Signal History breakdown on desktop after the final UI change and record the result.
- [x] Save a new checkpoint after condition-aware Signal History metrics are desktop/mobile verified.

- [x] Keep Live Signals Entry, TP, and SL values constant across live quote refreshes while live price and timestamp remain current.
- [x] Add regression coverage and verify the stable-level table on mobile and desktop with tests, TypeScript, production build, and checkpoint.

- [x] Save a checkpoint for the stable Live Signals Entry/TP/SL update after verified mobile/desktop previews and passing validation.

- [x] Add canonical Deriv market-status metadata and prevent closed, suspended, or unavailable markets from being shown as active Live Signals.
- [x] Preserve visible research rows with honest non-tradable status, add regression coverage, and verify mobile/desktop UI, tests, TypeScript, build, and checkpoint.

- [x] Save a checkpoint for the closed-market Live Signals fix after the final status regression coverage and responsive verification.

- [x] Remove visible “Saved locally” labels while preserving local-storage preference persistence and its tests.

- [x] Exclude closed, suspended, unknown, stale, and quote-unavailable markets from Live Signals so only verified live rows appear.
- [x] Keep research history separate, add live-only regression coverage, and verify responsive UI, tests, TypeScript, build, and checkpoint.

- [x] Save a checkpoint for the live-only Live Signals update after final validation and responsive verification.

- [x] Show the historical signal market name and canonical Deriv symbol prominently in Past Signal Review without changing outcomes or R metrics.
- [x] Add regression coverage and verify market context on mobile/desktop with tests, TypeScript, build, and checkpoint.

- [x] Move a live signal to Signal History when its live price reaches TP or SL, with the correct outcome, close time, and R result.
- [x] Remove completed live signals from the active board and add regression coverage for one-time completion behavior.

- [x] Keep Entry, TP, and SL constant while recalculating selected signal strength and context from the latest live price.
- [x] Add regression coverage proving live strength changes do not mutate signal levels, then verify UI, TypeScript, build, and checkpoint.

- [x] Show the original Entry price in the selected signal context when that signal is closed at TP or SL, with closed outcome and result status.
- [x] Add regression coverage and verify the closed signal context on desktop/mobile with tests, TypeScript, build, and checkpoint.

- [x] Show live signal status, live Deriv quote, timestamp, and live strength in the selected signal context while retaining fixed Entry, TP, and SL.
- [x] Add regression coverage and verify the live-context presentation on desktop/mobile with tests, TypeScript, build, and checkpoint.

- [x] Show Actionable Context only for an eligible fresh Live Deriv signal; otherwise show a research-state fallback without actionable trade levels.
- [x] Add live-only gating regression coverage and verify desktop/mobile UI, TypeScript, build, and checkpoint.

- [x] Rename the live market context section to Live Signals Table and align its copy with strict live-only signal behavior.
- [x] Verify the renamed section on desktop/mobile with tests, TypeScript, build, and checkpoint.

- [x] Add color-coded Live Signals Table indicators for prices approaching fixed TP or SL levels, with an accessible proximity label.
- [x] Add proximity regression coverage and verify desktop/mobile UI, TypeScript, build, and checkpoint.

- [ ] Inspect the provided Vercel deployment and determine whether the latest Derivscope build can be deployed there.
- [ ] If authorized, update and verify the Vercel deployment; otherwise provide the exact access or supported-hosting next step.

- [x] Remove controllable Manus popup/icon branding from the deployable Vercel UI and document any platform-injected elements separately.
- [x] Diagnose and fix the empty Live Signals Table in the Vercel deployment, including production runtime/configuration compatibility.
- [ ] Validate the fixes with tests, TypeScript, production build, and deployment verification.

- [x] Diagnose why the Live Signals Table is empty in the current deployment without weakening strict live-only eligibility.
- [x] Fix the root cause, add regression coverage, and validate the table with tests, TypeScript, build, and deployment checks.

- [x] Restore OPEN market-status discovery so fresh canonical Deriv quotes can produce Live Signals Table rows.
- [x] Preserve strict closed/stale/unknown filtering while exposing stable Entry, TP, SL, direction, contract type, strength, and timestamp for manual MT5 execution.
- [x] Add regression coverage and validate the live table with tests, TypeScript, build, and responsive verification.
