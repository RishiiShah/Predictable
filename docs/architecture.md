# Architecture

The game is a static, client-only web app. It builds to static files and needs no server runtime.

```mermaid
flowchart TD
    Entry["src/main.ts"] --> UI["UI screens"]
    UI --> Engine["Game engine (pure TypeScript)"]
    Engine --> Deck["Seeded deck generator"]
    Engine --> Predictor["Prediction model"]
    Engine --> Report["Scoring and report templates"]
    UI --> Session["Session adapter"]
    Session --> SessionStore["sessionStorage"]
    Session --> Memory["In-memory fallback"]
    UI --> Card["Canvas card export"]
    UI --> Link["Challenge URL builder"]
    Link --> Fragment["URL fragment: deck version and seed"]
```

This flow keeps prediction, scoring, and report logic independent from the DOM. Pure functions accept explicit inputs and return explicit results. This boundary makes the PRD simulations and determinism tests practical.

## Stack choices

| Need | Choice | Cost control |
| --- | --- | --- |
| Application | Vite, TypeScript, HTML, and CSS | Build locally with open-source tools. |
| Content and scoring | Bundled JSON and pure TypeScript functions | Use no API keys or model downloads. |
| Session | Browser `sessionStorage` with memory fallback | Use no database or account. |
| Art and export | Original SVG, system fonts, and browser Canvas | Use no stock assets, paid fonts, or image APIs. |
| Tests | Vitest and Playwright run locally | Use no hosted CI requirement. |
| Hosting | Cloudflare Pages Free with a `pages.dev` address | Upload only the static `dist` directory. |

Cloudflare free limits are vendor claims. Free plan terms can change, so recheck limits before launch.

## Current files

| Path | Role |
| --- | --- |
| `src/main.ts` | Mounts `#app` and renders the start screen. |
| `src/ui/start-screen.ts` | Renders the start screen markup. |
| `src/ui/start-screen.test.ts` | Tests start screen content and structure with Vitest. |
| `src/game/types.ts` | Defines `Category`, `ChoiceSide`, `AnswerOption`, `Question`, `RecordedChoice`, and `FrozenPrediction`. |
| `src/style.css` | Defines layout, colors, focus style, and reduced-motion rules. |
| `e2e/start-screen.spec.ts` | Tests start screen visibility and 320px width with Playwright. |
| `index.html` | Provides `#app` and page metadata. |
| `package.json` | Defines development, build, unit test, and E2E scripts. |
| `vite.config.ts` | Configures Vitest with jsdom. |
| `playwright.config.ts` | Configures desktop Chrome against `http://127.0.0.1:4173`. |
| `tsconfig.json` | Enables strict TypeScript checking for `src`. |
| `How-Predictable-Are-You-PRD.md` | Defines product requirements and remains unchanged. |

## Proposed module boundaries

These paths are proposals. Choose names during implementation without changing the boundaries.

| Proposed path | Responsibility |
| --- | --- |
| `src/game/questions.json` | Stores the bundled prompt bank and matched pair metadata. |
| `src/game/deck.ts` | Generates seeded decks, block order, and side placement. |
| `src/game/predictor.ts` | Computes signal estimates, weighted probability, explanation, and tie break. |
| `src/game/engine.ts` | Freezes rounds, accepts first choices, scores them, and updates history. |
| `src/game/report.ts` | Builds report data, title selection, and template observations. |
| `src/game/session.ts` | Serializes and restores session snapshots with schema checks. |
| `src/game/share-link.ts` | Encodes and parses deck version and seed in the URL fragment. |
| `src/ui/screens/` | Renders start, warm-up, face-off, reveal, report, and rematch screens. |
| `src/ui/card.ts` | Draws the share card with Canvas. |

Keep prediction, scoring, deck generation, and report generation pure and deterministic.

## Storage and privacy

- Persist a session snapshot after each completed step.
- Store the frozen prediction before accepting a choice.
- Restore the snapshot on refresh when `sessionStorage` works.
- Use in-memory state when storage is blocked.
- Explain that refresh loses progress when storage is blocked.
- Clear stored session data on reset.
- Keep answers and scores on the device.
- The app sends no answers or scores to a server.
- Hosting still sees ordinary web requests.
- Allow inspection through developer tools. Keep competition casual.
- Do not add tracking, ads, paid features, or analytics.

## Hosting and build

Run `npm run build` to type-check and create `dist/`. Deploy only the static `dist` directory with Cloudflare Pages Direct Upload. Do not include Functions, Workers, paid add-ons, analytics scripts, external CDNs, or a purchased domain. Keep the production build under 2 MB.

If a free limit is reached, defer deployment or serve files locally. Never upgrade automatically. The game must stay playable from any static HTTP server. Recheck Cloudflare free limits before launch because terms can change.
