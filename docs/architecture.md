# Architecture

The game has two play paths. Solo play is a static, client-only web app. Live 1v1 duels add a Cloudflare Worker and one Durable Object per room code.

Online duels are a disclosed scope change. The PRD asks for a static app with no Worker. Solo play keeps that constraint. Online play needs a server to hide guesses and share state.

```mermaid
flowchart TD
    Solo["Solo client (static dist)"] --> Engine["Pure game engine and deck"]
    Engine --> Session["Session adapter"]
    Session --> SessionStore["sessionStorage"]
    Session --> Memory["In-memory fallback"]
    Solo --> Card["Canvas card export"]
    Solo --> Link["Challenge URL fragment"]

    Online["Online client"] -->|"POST /api/rooms"| Worker["Cloudflare Worker"]
    Worker -->|"WebSocket /api/room/:code"| Room["Durable Object Room"]
    Room --> Storage["SQLite-backed DO storage"]
    Room -->|"Per-seat state views"| Online
    Worker --> Assets["Static assets (dist)"]
```

Solo engine functions stay pure and deterministic. The online duel engine is also pure TypeScript. The Durable Object owns room state and applies only valid actions.

## Stack choices

| Need | Choice | Cost control |
| --- | --- | --- |
| Client | Vite, TypeScript, HTML, and CSS | Open-source local tools. |
| Content and solo scoring | Bundled JSON and pure TypeScript | No API keys or model downloads. |
| Online transport | Cloudflare Worker WebSockets | Workers Free plan only. |
| Online room state | SQLite-backed Durable Object per room | Free plan only. Hibernation avoids idle duration charges. |
| Solo session | `sessionStorage` with memory fallback | No database or account. |
| Online seat recovery | Random seat token in `sessionStorage` and `localStorage` | No account or login. |
| Art and export | Inline SVG, system fonts, and Canvas | No stock assets, paid fonts, or image APIs. |
| Tests | Vitest and Playwright | Run locally. |
| Hosting | Cloudflare Worker and static assets | Free plan only. Static solo also works on any static host. |

Provider limits below are vendor claims from December 2026. Recheck limits before launch because terms can change.

- Workers Free: 100,000 requests per day and 10 ms CPU per invocation.
- Assets: 20,000 static asset files per Worker version.
- Durable Objects Free limits: 100,000 requests per day and 13,000 GB-s duration per day.
- Durable Objects Free storage: 5 million row reads per day, 100,000 row writes per day, and 5 GB.
- Durable Object requests include HTTP requests, WebSocket messages, and alarms. WebSocket messages bill at 20:1.
- SQLite-backed Durable Objects are the free plan option.
- The Hibernation WebSocket API avoids idle duration charges. The client sends no server ping loop.

The Worker stores no analytics, ads, or user tracking. A room expires 24 hours after its last update.

## Current files

| Path | Role |
| --- | --- |
| `src/main.ts` | Routes solo, join, and online room screens. Handles keyboard input and room lifecycle. |
| `src/game/types.ts` | Defines categories, choices, prompts, snapshots, and reports. |
| `src/game/questions.json` | Stores the 36-prompt bank and matched pairs. |
| `src/game/prng.ts` | Provides seeded random values and the current deck version. |
| `src/game/deck.ts` | Builds seeded warm-up and scored decks. |
| `src/game/predictor.ts` | Computes the machine prediction, evidence, and explanation. |
| `src/game/engine.ts` | Runs solo warm-up, face-off, reveal, and report state. |
| `src/game/report.ts` | Builds solo report data, titles, and observations. |
| `src/game/session.ts` | Saves and restores solo snapshots with validation and memory fallback. |
| `src/game/share-link.ts` | Encodes and parses deck version and seed in the URL fragment. |
| `src/game/share-card.ts` | Draws the share card on Canvas and builds share text. |
| `src/game/duel.ts` | Pure online duel state, scoring, rematch, and per-seat views. |
| `src/game/protocol.ts` | Validates WebSocket messages and builds room URLs. |
| `src/net/room-client.ts` | Manages room creation, WebSocket reconnect, seat tokens, and actions. |
| `src/ui/start-screen.ts` | Renders solo play plus friend room create and join controls. |
| `src/ui/screens/` | Renders solo play, solo report, join room, lobby, duel, report, and error screens. |
| `worker/index.ts` | Serves `/api/rooms` and routes `/api/room/:code` to a Durable Object. |
| `worker/room.ts` | Implements the `Room` Durable Object with hibernating WebSockets, storage, and expiry. |
| `wrangler.jsonc` | Configures Worker assets, the `ROOM` binding, and the SQLite migration. |
| `src/style.css` | Defines layout, colors, focus styles, and reduced-motion rules. |
| `e2e/online-duel.spec.ts` | Tests two-player play, reconnect, rematch, leave, and room-full rejection. |
| `How-Predictable-Are-You-PRD.md` | Defines product requirements and remains unchanged. |

## Online room rules

- `POST /api/rooms` returns a 6-character room code.
- A WebSocket connects to `/api/room/:code`.
- The first join takes seat 1. The second join takes seat 2 and starts the match.
- A third join receives a room-full error.
- Seat tokens allow reconnect to the same seat.
- The server assigns predictor and chooser by seat and round number.
- The server validates turn order and accepts only the first action per step.
- The server hides the current prediction from the chooser until reveal.
- Each completed round awards one point. The higher total wins. A 6–6 score is a draw.
- Rematch needs both seats. It starts with a new random seed and deck.
- A leave action resets the room to the lobby and removes the leaving seat.
- An empty room clears storage. An inactive room expires after 24 hours.

## Storage and privacy

Solo play:

- Persist a snapshot after each completed step.
- Restore the snapshot after refresh when `sessionStorage` works.
- Use memory fallback when storage is blocked.
- Explain that refresh loses progress when storage is blocked.
- Clear saved session data on reset.

Online play:

- Send the player name, room code, seat token, and game actions to the room server.
- Store the active room state and seat tokens in Durable Object storage.
- Store the local seat token in `sessionStorage` and `localStorage` for reconnect.
- Keep solo session data and online room data separate.
- Send no online answers to solo storage. Send no solo data to the room server.
- Show a clear privacy note near online controls.
- Do not add tracking, ads, paid features, or analytics.

## Hosting and build

Run `npm run build` to type-check client and Worker code and create `dist/`. The client bundle stays under 2 MB. `dist/` remains playable as a static solo site on any HTTP server.

Run `npm run deploy:worker` to deploy the Worker, Durable Object binding, and `dist/` assets. The deployment needs a logged-in Cloudflare account on the free plan. Never upgrade automatically. No paid plan or add-on is required or configured.

Without a Worker, online controls show a clear unavailable error. Solo play still works.

## Limitations

- Online play needs network access and a running Worker.
- There is no account system, friend list, matchmaking, ranking, or chat.
- Seat tokens protect a seat, but this stays a casual game.
- A room holds two players and one match. Players share the room link outside the app.
- The Worker stores only active room data and expires rooms after 24 hours.
- Local Wrangler tests do not prove production latency or free-tier usage.
