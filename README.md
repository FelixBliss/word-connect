# Word Connect Letter Puzzle

An Android-first, offline-first English word puzzle game built around a radial letter wheel. Players connect individual letter tiles to discover required answers and optional bonus words.

## Current project status

The active `main` branch contains the playable game foundation and the current feature set:

- Radial letter-wheel gameplay with touch/pointer selection, shared word validation and crossword-style answer display.
- Campaign progression, Random Play, Custom Play, Endless, seeded daily play and local save data.
- Curated English vocabulary with General, Medical, School and Market registers.
- Alternating Player-vs-Computer battles with 10- or 15-second turns, bounded opponent search and visible computer word tracing.
- Two-player friend modes, including local pass-and-play and link-based sessions.
- Daily rewards and missions, a persistent coin wallet, Store purchases, cosmetics and booster inventory.
- Searchable local Word Museum with register/difficulty/length filters and an offline meaning-review activity.
- Installable web app shell with service-worker caching for offline reload after the first successful online load.
- Unit tests and Playwright browser tests in GitHub Actions.

The game is still under active development. Android Chrome touch verification, release balancing, and Cloudflare Pages production verification remain release checks. The project is not yet represented as a Play Store-ready Android package.

## Local development

Requirements: Node.js 22 or later.

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run build
npm test
npx playwright install --with-deps chromium
npm run test:e2e
```

The GitHub Actions workflow runs dependency installation, a high-severity npm audit, the production build, unit tests and Playwright browser tests.

## Deployment

Cloudflare Pages is the intended web hosting target. Use the repository's configured build command and `dist` output directory. Do not deploy through Vercel. Android packaging is a later release step and is not part of the web CI gate.

## Product and engineering decisions

- [Game plan](docs/GAME_PLAN.md)
- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Contribution and AI-agent workflow](CONTRIBUTING.md)

## Core gameplay rules

- Required answers and optional bonus words are separate; bonus discoveries never block puzzle completion.
- Every accepted word is validated against the shared curated vocabulary and available wheel letters.
- Solo puzzles may use 3–7 required answers. Competitive matches use an even required-answer count.
- Computer and player turns alternate; both sides receive the same puzzle, rules and configured clock.
- Coins, gems, credits and stars remain separate balances. Store progress is saved locally on the device.
