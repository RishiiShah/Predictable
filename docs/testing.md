# Testing and launch verification

Use this plan to verify the game against PRD section 8 and the launch checklist. Online duel checks cover the disclosed scope change.

## Commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run Vitest unit tests in jsdom. |
| `npm run test:watch` | Rerun Vitest tests on change. |
| `npm run test:e2e` | Run Playwright tests in desktop Chrome against Wrangler. |
| `npm run build` | Type-check client and Worker code and build `dist/`. |
| `npm run typecheck:worker` | Type-check Worker code only. |
| `npm run preview` | Serve the production build with Vite for solo checks. |
| `npm run dev` | Start the local Vite server for solo UI work. |
| `npm run dev:worker` | Build `dist/`, then start Wrangler at `http://127.0.0.1:8787`. |
| `npm run preview:worker` | Build `dist/`, then start Wrangler at `http://127.0.0.1:4173`. |
| `npm run deploy:worker` | Build `dist/`, then deploy the Worker and assets. |

Playwright uses `http://127.0.0.1:4173` and starts `npm run preview:worker`. The config does not reuse an existing server. Vitest matches `src/**/*.test.ts`.

## Current coverage

Unit tests cover content, deck generation, prediction, scoring, report claims, and share links. They also cover storage fallback, card export, the online duel engine, and wire protocol validation.

Browser tests cover the start screen, 320px width, solo play, reload recovery, and challenge links. They also cover live 1v1 play, reconnect, rematch, leave, and room-full rejection. Browser tests run against local Wrangler with a local Durable Object.

`npm test` passes 24 tests in 5 files. `npm run test:e2e` passes 6 tests. `npm run build` passes. The client build stays under 2 MB.

These checks are not complete:

- No live Cloudflare deployment is verified.
- Mobile Safari and Firefox checks are not run.
- Blocked-storage browser checks are not run.
- A ten-person playtest is not run.
- Production free-tier usage is not measured.

## Required test matrix

| Area | Required checks | Pass condition | PRD |
| --- | --- | --- | --- |
| Prompt content | Validate all 36 prompts and review them manually. | Prompts are original, fictional, and under 30 words. Both options are plausible. IDs, tags, and option IDs are stable. | §3 |
| Deck determinism | Generate decks across 1,000 seeds. | Every game has 18 unique prompts and six per category. Each category has one matched pair with at least three intervening rounds. Same seed and version reproduce the same deck and placement. | §3, §8 |
| Prediction order | Change future answers, double tap, refresh, and compare predictions. | Earlier predictions never change. Double taps and refreshes never award extra points. 0, 6, and 12 hit cases score correctly. | §4, §8 |
| Simulation | Run 10,000 seeded fair random games. Test constant-left, alternating-side, consistent-category, and random players. | Average hit rate falls between 49% and 51%. The machine beats chance on constant-side and consistent-category simulations. Compare against a random baseline before weight changes. | §4, §8 |
| Scoring edges | Score 0, 6, and 12 machine hits, 8 hits, and a 6–6 draw. | Points, draw handling, predictability score, and raw count are correct. Always play 12 rounds. | §4, §8 |
| Report claims | Evaluate every template line against the recorded game. Check title precedence and denominators. | Every claim has recorded support. Preferences use 18 choices. Accuracy uses 12 scored choices. Category hits show out of four. Longest hit streak is correct. First matching title wins. Matched pairs show changes without causal claims. | §5, §8 |
| Persistence | Reload after each step, block storage, and reset. | Refresh resumes the last completed step. Blocked storage uses memory with an explanation. Reset clears session data. Restart asks for confirmation during a run. | §2, §7 |
| Sharing privacy | Finish a run, inspect requests, URLs, and card metadata. | No answer data appears in requests, links, or card metadata. The challenge fragment holds only deck version and seed. Invalid or obsolete links offer a new game with an explanation. | §5, §7, §8 |
| Card export | Export and share a card. | Card is a 1080 × 1350 PNG with title, score, one observation, and site address. Preview appears before sharing. Download and copyable text work when native sharing is unavailable. | §5 |
| Online duel engine | Validate turns, duplicates, hidden guesses, scoring, draws, leave, and rematch. | Only the active seat acts. The chooser cannot see the sealed guess. Each round awards one point. A 6–6 result is a draw. Rematch needs both seats and uses a new seed. | Scope change |
| Online rooms | Create, join, reconnect, fill, leave, and expire rooms. | Two seats receive per-seat state. A third player gets a room-full error. Reload restores the same seat. Empty rooms clear storage. Rooms expire after 24 hours. | Scope change |
| Accessibility and browsers | Test mobile Safari, desktop Chrome, and Firefox. Play with keyboard only, blocked storage, and no native sharing. | 320px width has no horizontal scroll. Touch targets are at least 44px. Focus is visible. Announcements work. Reduced motion works. No meaning relies on color alone. | §6, §8 |
| Build constraints | Run `npm run build` and inspect `dist`. | `dist` is under 2 MB. Static solo has no Functions, Workers, paid add-ons, analytics, external CDNs, or purchased domain. Online assets contain no paid add-ons or analytics. | §7, §8 |
| Provider limits | Recheck Workers Free and Durable Objects Free limits. | Requests, CPU, row reads, row writes, duration, and storage stay within free limits. | Scope change |
| Playtest targets | Run a manual ten-person playtest with consent. | Target 8 unassisted finishes within five minutes. Target 6 people who explain one prediction. Target 4 voluntary rematches or shares. | §8 |

The playtest numbers are targets, not measured outcomes. Record results manually. Investigate simulation failures before launch.
