# Word Connect — Initial Technical Architecture

## Goals
Build a maintainable client-side application for Android browsers and the web, with a future path to Android packaging. Core gameplay must work offline. Release 1 does not need a backend, login or hosted database.

## Proposed stack
- TypeScript for game and application logic.
- React for UI.
- Vite for development and production builds.
- CSS design tokens and responsive layouts.
- Vitest for unit/component tests.
- Playwright for end-to-end browser tests, including mobile viewport and touch/pointer flows.
- LocalStorage or IndexedDB behind a persistence adapter; choose IndexedDB if data volume requires it.
- Add PWA/offline caching after the first reliable playable build.
Validate dependency versions, licences, bundle size and Android browser compatibility before adoption. Avoid unnecessary packages.

## Suggested structure
- src/app: app shell, screens and app state
- src/components: reusable presentation components
- src/features/wheel: Orbit Wheel interaction and rendering
- src/features/puzzle: puzzle state and lifecycle
- src/features/vocabulary: dictionary schema, loading and queries
- src/features/modes: Custom Play and Random Play setup
- src/features/scoring: scoring and hint rules
- src/features/daily-challenge: deterministic daily puzzle policy
- src/features/statistics: local stats and progress
- src/data/vocabulary: curated, versioned vocabulary datasets
- src/services/persistence: local persistence adapter
- src/styles: tokens, typography and responsive styles
- src/test: test setup and fixtures

## Domain contracts
Vocabulary entries need a stable ID, canonical spelling, normalized lookup key, character length, one or more register tags, difficulty, learner-friendly definition, example sentence, optional accepted variants and editorial/source metadata. Normalize input consistently. Do not silently strip meaningful characters or accept unreviewed words.

Puzzle configuration explicitly represents length, register and difficulty. Custom Play passes all three filters to selection. Random Play randomizes length, register, puzzle and letter arrangement while preserving the player's chosen difficulty.

Keep puzzle rules independent from React. The engine should expose deterministic, testable operations to create a puzzle from configuration and seed, process a selected letter path, validate a submitted word against the active puzzle and curated dictionary, calculate score/hint cost, and determine completion under the approved completion rule.

The wheel UI owns pointer/touch gesture capture and visual state. It sends an ordered sequence of selected letter indices to the engine. The engine must not depend on DOM events or rendering libraries. Prevent duplicate selection of a letter in a path unless a later approved rule permits it.

## Offline and persistence
- Bundle Release 1 vocabulary with the application.
- Puzzle selection, validation, scoring and daily challenge generation run locally.
- Persist only necessary preferences, progress and statistics.
- Version persisted data and provide safe defaults/migrations.
- Never require network access for core single-player play.

## Performance and accessibility
Target smooth interaction on mid-range Android phones. Keep animations short and avoid expensive per-frame React re-renders. Respect reduced-motion preferences. Maintain contrast, readable type and large touch targets. Provide non-drag alternatives where feasible. Prevent active wheel gestures from scrolling the page.

## Quality gates
Type checking, linting and production build pass. Unit tests cover normalization, filters, seeded selection, validation, scoring and completion policy. Playwright covers setup, wheel input, valid/invalid/duplicate words, hints, persistence, daily challenge and responsive layouts. PRs include test evidence and changed-file summaries.
