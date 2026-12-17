# Implementation TODO

Derive work from the PRD in the order below. Do not edit the PRD. Check an item only after its verification check passes. Update this list as work lands.

## Baseline

This baseline reflects the repository on 2026-12-17.

- [x] Create the Vite, TypeScript, HTML, and CSS scaffold. Verify with `npm run build`.
- [x] Add the start screen with premise, duration, local-only note, and one Play button. Verify with `npm test`.
- [x] Add shared game types for categories, options, prompts, choices, and predictions. Verify with `npm run build`.
- [x] Configure Vitest with jsdom and Playwright for desktop Chrome. Verify config loading with `npx playwright test --list`.
- [x] Run the Playwright browser tests in a clean environment. Verify both tests pass with `npm run test:e2e`.

## Phase 1: Prove the game

Build the deck generator, frozen predictions, and score loop first. Compare the model against a random baseline before changing weights.

- [x] Extend shared types for frozen evidence, matched pairs, session snapshots, and report data. Verify with `npm run build`.
- [x] Bundle a deterministic seeded random generator keyed by deck version and seed. Verify with repeat-call unit tests.
- [x] Add a prompt schema with stable option IDs, tags, and matched pair metadata. Verify with schema validation tests.
- [x] Build the deck generator with a prompt bank input and draw six prompts per category without replacement. Verify with 1,000-seed fixture tests. Each generated game must contain 18 unique prompts and balanced categories. The same seed and version must reproduce the deck and side placement.
- [x] Shuffle prompts in blocks of three with one prompt per category and random side placement. Verify with 1,000-seed ordering tests.
- [x] Select one matched pair per category and reserve its slots in scored blocks one and three. Verify with spacing and exclusion tests. Pairs must keep identical odds and outcomes and at least three intervening rounds. Keep other matched pairs out of the same run.
- [x] Implement category, side, and switching estimates with weights 60%, 25%, and 15%. Verify with hand-computed unit tests. Predict `left` above 0.5 and `right` below 0.5. Resolve ties with the seeded coin flip. Explain the largest weighted contribution away from 0.5. Use the weak-guess line for values within 0.05 of even.
- [x] Freeze the prediction, evidence counts, and round ID before accepting input. Verify with freeze-order unit tests. Changing a future answer must not alter an earlier prediction. Accept only the first choice per scored round.
- [x] Persist frozen records so refresh restores the sealed round without a new prediction. Verify with reload tests. Double taps and refreshes must never award extra points.
- [x] Implement hit and miss scoring, 7-point victory, 6–6 draw, and all 12 rounds. Verify with score-edge tests. A hit gives the machine one point and a miss gives the player one point. Always finish all twelve rounds.
- [x] Compute predictability score as the rounded hit percentage and show the raw count. Verify with 8-hit and raw-count tests.
- [x] Test constant-left, alternating-side, consistent-category, and fair random players. Verify against the random baseline.
- [x] Run 10,000 seeded fair random games and record the average hit rate. Verify the rate falls between 49% and 51%. Confirm the machine beats chance on constant-side and consistent-category simulations. Investigate any simulation failure before tuning weights.

## Phase 2: Make the result personal

Write all prompts and title rules. Add the machine, report, and round history. Verify every generated claim against the recorded game.

- [x] Write all 36 original prompts across three categories with fictional stakes, plausible options, and no consistently funnier side. Verify with content tests, manual review, and 1,000-seed bank tests. Each prompt must be under 30 words and carry stable IDs and tags.
- [x] Build the warm-up screen with six choices, two per category, visible progress, and training copy. Verify with unit and E2E tests. Warm-up choices must award no points.
- [x] Build the face-off screen with twelve binary decisions, running score, round number, and sealed prediction. Verify with choice-lock and layout tests. Enable both choices only after the prediction freezes. Keep the sealed prediction in view during the round.
- [x] Add the machine with original inline SVG, two expressive eyes, and smug, nervous, and stunned reactions. Verify with reaction-state tests.
- [x] Build the reveal screen with prediction flip, text highlights for both picks, point award, reaction, and collapsible explanation. Verify with reveal and Next-gating tests. Wait for Next before advancing. Keep Next separate from answer buttons. Do not rely on color alone.
- [x] Generate every report line from local templates and tie every joke to recorded choices. Verify with claim tests.
- [x] Lead the report with winner, score, and the funniest supported observation. Verify with report-content tests.
- [x] Include title evidence, category hits out of four, longest hit streak, and expandable prediction history. Verify with report tests. Label the 18-choice preference denominator and the 12-round accuracy denominator. Use all 18 choices for preferences and only 12 scored choices for accuracy.
- [x] Award the first matching title in PRD order and show its evidence on tap. Verify each title rule and precedence. One short run must not claim a stable trait or proven learning.
- [x] Show matched pair changes between wordings without claiming causation. Verify pair report and forbidden-claim tests. Never infer intent, intelligence, mental health, or population percentiles.
- [x] Add the optional “Were you trying to fool me?” question after scoring. Verify its closing joke uses only the self-report.
- [x] Add “Same questions” and “New game” rematches that reset the machine. Verify with rematch tests. Require confirmation before restart during a run. Resume the last completed step on refresh when session storage works.

## Phase 3: Make it shareable

Add card export, seeded links, recovery, accessibility, and static deployment.

- [x] Implement a session adapter with `sessionStorage`, schema validation, and an in-memory fallback. Verify with unit tests and blocked storage. Explain that refresh loses progress when storage is blocked. Clear session data on reset.
- [x] Build challenge URL encoding and parsing with only deck version and seed in the fragment. Verify with round-trip and invalid-link tests. A friend link must open the same deck with a fresh machine. Invalid or obsolete links must offer a new game with an explanation. Challenge links must never contain answers or scores.
- [x] Add Canvas card export as a 1080 × 1350 PNG with title, score, one observation, and site address. Verify with dimensions and metadata tests. Preview the card before sharing. Offer download and copyable text when native sharing is unavailable. Keep answer data out of card metadata.
- [x] Add sharing controls to the report and rematch screens. Verify with share-control E2E tests.
- [x] Complete keyboard-only play, visible focus, screen-reader announcements, reduced motion, and non-color cues. Verify with accessibility checks. Support 320px screens with no horizontal scroll and touch targets of at least 44px.
- [ ] Test mobile Safari, desktop Chrome, and Firefox with blocked storage and no native sharing. Verify results against the test matrix.
- [ ] Run a full playtest with networking disabled after initial load. Verify requests, URLs, and card metadata contain no answer data.
- [ ] Keep the production `dist` build under 2 MB and playable from a static HTTP server. Verify with size and static-server checks.
- [ ] Deploy only the static `dist` directory to Cloudflare Pages Direct Upload. Verify no Functions, Workers, analytics, external CDNs, or paid add-ons exist. Recheck Cloudflare free limits before launch because terms can change. Never upgrade automatically. Defer deployment or serve locally if a free limit is reached.
- [ ] Run a ten-person playtest and record results manually with consent. Verify against the playtest targets in `testing.md`. Target 8 unassisted finishes under five minutes and 6 players who explain one prediction. Target 4 voluntary rematches or shares. These numbers are targets, not measured outcomes.

## Phase 4: Live 1v1 duels (scope change)

The PRD asks for a static-only app. Live duels need an authoritative server. Disclose this scope change and keep solo play static.

- [x] Choose Cloudflare Workers and SQLite-backed Durable Objects with hibernating WebSockets. Verify free-plan limits as vendor claims and document the scope change.
- [x] Add a pure online duel engine and wire protocol. Verify with `npm test -- src/game/duel.test.ts`.
- [x] Add the Worker room API and one Durable Object per room code. Verify with `npm run typecheck:worker` and local Wrangler checks.
- [x] Add join, lobby, play, reveal, report, reconnect, rematch, leave, and error UI. Verify with `npm run test:e2e`.
- [x] Add an online E2E test for two players, reload reconnect, rematch, leave, and third-player rejection. Verify with `npm run test:e2e`.
- [x] Document online privacy, storage, provider limits, and the separate static solo path. Verify README and docs match code.
- [ ] Deploy with `npm run deploy:worker` and verify the live URL in two real browsers. This needs a Cloudflare login.
- [ ] Measure free-tier usage for a full live match. Compare requests, duration, row reads, row writes, and storage with published limits.
- [ ] Test the online flow on mobile Safari, Firefox, and blocked storage. Test the server-unavailable screen.

## Launch gate

- [ ] Pass every check in [`testing.md`](testing.md), including the PRD launch checklist. Verify all rows pass.

## Deferred experiments

| Experiment | Status |
| --- | --- |
| Defer the daily shared deck. | Deferred |
| Replace pass-and-play duels with live 1v1 duels. | Replaced by Phase 4 |
| Defer a mode where players predict a friend's answers. | Deferred |
| Defer live matchmaking, global rankings, and population comparisons until a maintenance reason exists. | Deferred |
| Defer accounts, friend lists, and chat. | Deferred |
| Use paid real-time services. | Rejected, $0 goal |
