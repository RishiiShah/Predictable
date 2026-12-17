# Project documentation

This directory explains how to build **How Predictable Are You?** from the PRD.

The [product requirements document](../How-Predictable-Are-You-PRD.md) is the source of truth. Do not edit the PRD to match the implementation.

## Documents

| Document | Purpose |
| --- | --- |
| [`game-rules.md`](game-rules.md) | Defines the deck, prediction model, scoring, report, title, and sharing rules. |
| [`interface.md`](interface.md) | Defines screen behavior, visual tone, and accessibility requirements. |
| [`architecture.md`](architecture.md) | Shows the static architecture, storage model, privacy rules, and hosting limits. |
| [`testing.md`](testing.md) | Lists test coverage, launch verification steps, and playtest targets. |
| [`TODO.md`](TODO.md) | Tracks the ordered implementation checklist derived from the PRD. |

## Current status

The repository contains a Vite, TypeScript, HTML, and CSS scaffold. The start screen and shared game types exist. Game content, prediction logic, persistence, reporting, and sharing are not implemented yet.

`npm test` passes 2 unit tests. `npm run build` passes. See [`TODO.md`](TODO.md) for the remaining work.

## Documentation style

Write documentation in ASD-STE100 Simplified Technical English. Use short sentences of 20 words or fewer. Use active voice. Use imperative mood for instructions. Use one term for one concept. Lead with the answer, and put one fact on each line. Prefer a diagram or table for flow, structure, and comparison. Keep paths, commands, symbols, and quoted strings byte-exact. Write complete prose for public text.
