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
- src/features/progression: curated campaign levels, unlock rules and endless-run state
- src/features/daily-challenge: deterministic UTC-date puzzle selection and local completion records
- src/features/statistics: local stats, campaign progress, endless records and daily history
- src/data/vocabulary: curated, versioned vocabulary datasets
- src/services/persistence: local persistence adapter
- src/styles: tokens, typography and responsive styles
- src/test: test setup and fixtures

## Domain contracts
Vocabulary entries need a stable ID, canonical spelling, normalized lookup key, character length, one or more register tags, difficulty, learner-friendly definition, example sentence, optional accepted variants and editorial/source metadata. Normalize input consistently. Do not silently strip meaningful characters or accept unreviewed words.

Puzzle configuration represents register, difficulty and required-word count independently from answer length. Random Play, Campaign, Endless and Daily Challenge select required answers from a mixed 3–5-letter vocabulary pool; multiple answer lengths may coexist in one puzzle. Custom Play may additionally pass an explicit target-length filter (3/4/5). A fixed target length is an optional filter, never a synonym for the number of required answers.

## Progression contracts
- Campaign levels are curated and ordered. Persist the highest unlocked level and completed-level records locally. Unlock the next level only when all required answers in the current level are discovered; bonus words affect score only.
- Endless play creates a continuing seeded sequence of valid puzzles. Increase challenge gradually through a documented difficulty schedule (for example, vocabulary difficulty and puzzle complexity), without changing the player's selected register unexpectedly. Persist best score and completed-puzzle count locally.
- Daily Challenge derives its puzzle seed from a stable UTC date key and a versioned generation algorithm. The same date and algorithm version must produce the same puzzle across devices. Persist each date's completion and score locally. The daily puzzle must be playable offline; do not imply global rankings without a backend.
- Keep campaign, endless and daily records separate from the core puzzle state so each mode can evolve without changing word-validation rules.

## Shared-wheel puzzle model
Each puzzle contains:
- A finite set of unique letter tiles. Each alphabetic character appears exactly once in the wheel; duplicate letter tiles are invalid.
- A required-answer set. In mixed-length modes, required words may have different lengths; in Custom Play, each required word must match the explicitly selected target length. All answers must satisfy register/difficulty eligibility.
- A curated vocabulary index used to validate eligible bonus discoveries.
- A discovered-required set and a discovered-bonus set.
- The approved completion policy: all required answers must be discovered; bonus discoveries are optional and do not affect completion.

A tile may be reused in a later word submission. Within one submission, a tile ID may appear only once. The submitted sequence must be built from actual tile IDs, not just a string, so repeated-letter multiplicity is enforced correctly. Normalize the resulting spelling and match it against canonical entries and explicitly accepted variants.

Required-word discovery advances required progress. A valid eligible word not in the required set is a bonus discovery. Both categories are recorded separately, and neither can score twice. Repeating a bonus word in the same puzzle attempt returns a duplicate result and awards no additional points. Bonus discoveries never fill, replace or reduce the number of required-answer slots. A word that is not constructible from the current wheel, outside the puzzle's eligibility filters, or already discovered is rejected with a distinct result code for UI feedback.

## Puzzle engine
Keep rules independent from React. The engine should expose deterministic, testable operations to:
- create a puzzle from configuration and random seed;
- validate that every required answer is constructible from the wheel's unique-letter set, with no repeated letter in a submitted word;
- process a selected tile-ID path;
- validate submitted spelling against required answers and eligible curated bonus vocabulary;
- record required or bonus discoveries exactly once;
- calculate score and hint cost;
- determine completion by checking that the discovered-required set contains every required answer. Bonus discoveries must not affect the completion result.

The wheel UI owns pointer/touch gesture capture and visual state. It sends an ordered sequence of selected tile IDs to the engine. The engine must not depend on DOM events or rendering libraries. Prevent selecting the same tile ID twice in one active path.

## Offline and persistence
- Bundle Release 1 vocabulary with the application.
- Puzzle selection, validation, scoring and daily challenge generation run locally.
- Persist only necessary preferences, progress and statistics.
- Version persisted data and provide safe defaults/migrations.
- Never require network access for core single-player play.

## Performance and accessibility
Target smooth interaction on mid-range Android phones. Keep animations short and avoid expensive per-frame React re-renders. Respect reduced-motion preferences. Maintain contrast, readable type and large touch targets. Provide non-drag alternatives where feasible. Prevent active wheel gestures from scrolling the page.

## Quality gates
Type checking, linting and production build pass. Unit tests cover vocabulary normalization, filters, seeded selection, tile-multiset construction, required/bonus classification, duplicate prevention, scoring, completion when the final required answer is found, and the invariant that bonus discoveries never complete a puzzle. Playwright covers setup, wheel input, required and bonus words, invalid/duplicate submissions, hints, persistence, campaign level unlocking, endless-run advancement, deterministic daily challenge and responsive layouts. Unit tests verify bonus words never unlock campaign levels, seeded endless sequences are reproducible, and a daily puzzle is stable for a given UTC date and algorithm version. PRs include test evidence and changed-file summaries.


## Cross-platform Friend Link service

Friend Link is an explicitly approved online feature and is separate from offline single-player gameplay.

- Keep a platform-neutral `FriendRoomService` boundary. Web, Android and future iOS clients use HTTPS for room creation/status/termination and WebSockets for live room events.
- Use server-side durable room storage for invitation settings, player reconnect credentials, presence, current puzzle and a versioned match snapshot/event log. Never use browser LocalStorage as the source of truth for a multiplayer room.
- Room invitations contain a non-secret room code only. Host and guest reconnect credentials are stored locally and sent as the first authenticated WebSocket frame, never as URL query parameters.
- The server reports host/guest presence and allows a guest to wait while the host is offline. Reconnect restores the same match rather than creating a new puzzle.
- Use Android App Links as an optional wrapper around the same HTTPS invitation. An iPhone without the app opens the responsive web game. A short room code is the fallback when app links cannot open.
- Keep voice media separate from room persistence. WebRTC audio can be re-established after a background/foreground transition; room presence and match state must survive it.
- Cloudflare Durable Objects are an implementation candidate, not part of the public client contract. Keep provider bindings inside the Worker adapter so the room service can migrate without rewriting game clients.
- Configure allowed web origins explicitly, never expose host credentials in invite links, validate all room events, bound payload sizes, and authorize host-only termination.
- Core solo gameplay must continue to work when the room service is unavailable or the device is offline.
