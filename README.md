# Word Connect

An Android-first, offline-first English word puzzle game built around a radial letter wheel. The web build is the first delivery target; Android packaging can follow after browser gameplay is validated.

## Current development stage

The first Orbit Wheel prototype is being implemented on `feature/orbit-wheel-prototype`. It includes:
- A shared pool of radial letter tiles with pointer/touch drag selection.
- Multiple required words and optional bonus discoveries.
- A standalone puzzle engine with duplicate prevention and required-word completion rules.
- A responsive mobile-first game screen.
- Vitest unit tests and Playwright browser tests in GitHub Actions.

This is an early prototype, not a release-ready game. Campaign progression, endless play, daily challenges, full vocabulary datasets, hints/scoring rules, local save data and offline caching are planned follow-on work.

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

## Product and engineering decisions

- [Game plan](docs/GAME_PLAN.md)
- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Contribution and AI-agent workflow](CONTRIBUTING.md)

## Release 1 direction

Wheel-only single-player gameplay; English 3-, 4- and 5-letter puzzles; General, Medical, School and Market registers; four difficulty levels; Custom Play and Random Play; campaign, endless and daily challenge progression. Play with Computer and Play with Friend are Coming Soon placeholders only.
