# How Predictable Are You?

A browser game with solo play and live 1v1 duels. The PRD `How-Predictable-Are-You-PRD.md` is the source of truth. Do not edit the PRD.

Solo play is a static client. Online duels add a Cloudflare Worker and SQLite-backed Durable Objects. Online play is a disclosed scope change from the static-only PRD. Both modes use free tiers only.

## Requirements

- Node.js and npm.
- A Cloudflare account for live online play.
- No paid APIs, accounts for players, or add-ons.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite for solo UI work. Online calls fail without a Worker. |
| `npm run dev:worker` | Build `dist/`, then start Wrangler at `http://127.0.0.1:8787`. |
| `npm run preview:worker` | Build `dist/`, then start Wrangler at `http://127.0.0.1:4173`. |
| `npm run build` | Type-check client and Worker code, then build `dist/`. |
| `npm test` | Run Vitest unit tests. |
| `npm run test:e2e` | Run Playwright tests against Wrangler at `http://127.0.0.1:4173`. |
| `npm run deploy:worker` | Build `dist/`, then deploy the Worker and assets with Wrangler. |

`npm run build` keeps the client bundle under 2 MB. The `worker/` directory stays outside `dist/`. The `dist/` directory still runs as a static solo game.

## Online duel setup

1. Deploy with `npx wrangler login`, then `npm run deploy:worker`.
2. Open the deployed URL in two browsers.
3. Create a room in the first browser.
4. Send the room link to the second browser.
5. Enter a name in each browser and play.

Cloudflare Workers Free must allow Workers, Durable Objects, and WebSockets. Recheck provider limits before launch because terms can change. This repository has no live deployment or account login verification.

## Rules summary

- Solo: six warm-up choices train a machine. Twelve scored rounds follow.
- Online: two players alternate predictor and chooser for twelve rounds.
- Online scoring: each round awards one point. A hit pays the predictor. A dodge pays the chooser.
- Online result: the higher score wins. A 6–6 result is a draw.
- Rematch: both players must accept. A rematch uses a new seed and deck.
- Privacy: solo answers stay on the device. Online choices go to the room server.
