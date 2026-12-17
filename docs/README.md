# Project documentation

This directory explains how to build **How Predictable Are You?** from the PRD.

The [product requirements document](../How-Predictable-Are-You-PRD.md) is the source of truth. Do not edit the PRD to match the implementation.

## Documents

| Document | Purpose |
| --- | --- |
| [`game-rules.md`](game-rules.md) | Defines solo rules and live 1v1 duel rules. |
| [`interface.md`](interface.md) | Defines solo, online, and accessibility behavior. |
| [`architecture.md`](architecture.md) | Shows the client, Worker, storage model, privacy rules, and hosting limits. |
| [`testing.md`](testing.md) | Lists test coverage, launch checks, and playtest targets. |
| [`TODO.md`](TODO.md) | Tracks the ordered implementation checklist. |

## Current status

The game has solo play and live 1v1 duels. Solo play uses a static client with local session storage. Online duels use a Cloudflare Worker with SQLite-backed Durable Objects and WebSockets.

The start screen, engine, report, share card, online protocol, room screen, and reconnect flow exist. `npm test` passes unit tests. `npm run build` passes. `npm run test:e2e` passes local browser tests through Wrangler.

No live Cloudflare deployment is verified. Browser and playtest checks in [`TODO.md`](TODO.md) remain open. Online play is a disclosed scope change from the static-only PRD.

## Documentation style

Write documentation in ASD-STE100 Simplified Technical English. Keep sentences to 20 words or fewer. Use active voice and imperative mood for instructions. Use one term for one concept. Lead with the answer. Put one fact on each line. Prefer a diagram or table for flow, structure, and comparison. Keep paths, commands, symbols, and quoted strings byte-exact. Write complete prose for public text.
