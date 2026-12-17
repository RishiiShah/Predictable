# How Predictable Are You?

A static, privacy-first browser game scaffold based on the product requirements in
`How-Predictable-Are-You-PRD.md`.

## Development

- `npm run dev` starts the local Vite server.
- `npm run build` type-checks the application and creates the static site in `dist/`.
- `npm test` runs the Vitest suite.
- `npm run test:e2e` runs the Playwright browser tests.
- `npm run preview` serves the production build locally.

The application currently contains the responsive start screen and shared game
types. Game content, prediction logic, session persistence, reporting, and sharing
are not implemented yet.
