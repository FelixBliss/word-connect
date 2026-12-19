# Word Connect — Autonomous Completion Plan

**Scope:** Complete the approved web application against `docs/GAME_PLAN.md` and `docs/TECHNICAL_ARCHITECTURE.md`. Android packaging and physical-device release testing are excluded from this work stage.

## Working rules

- Read the product plan, architecture and contribution rules before each substantial workstream.
- Work on focused development branches and open reviewable pull requests; never push feature work directly to `main`.
- Never merge an agent-authored PR. Keep owner review as the merge gate.
- Preserve the approved cosmic home screen and current game-arena proportions.
- Reuse the same Solo campaign question bank for Timer, Computer and Friend modes where the product rules require it.
- Do not add a backend, login, paid ads SDK, or Vercel deployment.
- Run dependency audit, TypeScript/production build, unit tests and Playwright after changes. Record failures and retry fixes rather than suppressing tests.
- Deploy only after the relevant release checks pass. Treat Cloudflare preview and production as distinct environments.

## Repository audit snapshot

### Present on the current integration branch

- Cosmic WORD CONNECT home screen and splash.
- 80-level, four-planet campaign with local progress and star records.
- Shared letter-wheel engine, required/bonus classification, curated answer selection and generated offline bonus lexicon.
- Daily challenge, daily mission, streak and local rewards.
- Timer mode using the campaign question bank.
- Alternating Player-vs-Computer battle and local pass-and-play.
- Friend Link invitation flow with local peer-to-peer signalling and protocol validation.
- Found Words list, rewards/badges, Store, coin/star economy and temporary first-party ad placements.
- Unit tests and Playwright browser tests in GitHub Actions.

### Gaps found during audit

1. **Solo mode entry points:** Random Play, Custom Play and Endless are now wired to the shared offline generator and have setup/navigation coverage; full-round progression and browser validation remain gated on PR #80 CI.
2. **Word Museum:** Found Words now supports search, register/difficulty/length filters, sorting and a local meaning-review activity; final browser verification remains gated on PR #80 CI.
3. **Graduated hints:** Current clue flow is a single progressive clue with an economy cost. The approved three-tier clue/reveal flow is not fully represented.
4. **Intelligent Puzzle Director:** The local adaptive selection/personalization layer is not implemented.
5. **Vocabulary editorial quality:** The bundled lexicon is playable and structurally tested, but the documented catalog/source/part-of-speech editorial review remains incomplete. Do not claim editorial approval.
6. **Offline/PWA verification:** Core puzzle assets and vocabulary are bundled, but a deliberate offline reload/service-worker acceptance test is not yet established.
7. **Release hardening:** CI has audit/build/unit/E2E checks, but no separate lint command is configured. TypeScript checking is part of `npm run build`.
8. **Friend Link network reliability:** Protocol validation is tested, but peer-to-peer connectivity across restrictive mobile networks and a TURN relay are not verified. Do not claim guaranteed cross-network connectivity.
9. **Advertising:** Current ads are local house promotions. They are not revenue-generating network ads or verified third-party rewarded completions.

## Implementation sequence

### Workstream A — Clear current regression gates

- Fix the Playwright failure in PR #77 caused by the shuffle button's updated accessible name.
- Update PR #79 timer assertions to match the approved behavior: timer expiry ends the timer run and offers replay/exit; do not add the unapproved timer extension.
- Add/retain targeted tests for planet mistake limits, one-time 250-coin campaign recovery, preservation of puzzle progress, and recovery-use reset on a new run.
- Re-run audit, build, unit and browser checks. Keep PRs open for owner review.

### Workstream B — Complete Solo mode loops

- Add an explicit Solo mode hub with Campaign, Random Play, Custom Play and Endless.
- Random Play: choose a valid mixed-length puzzle from the shared offline generator, with clear register/difficulty/answer-count setup.
- Custom Play: expose target answer length (3/4/5), register, difficulty and required-answer count (3–7) as independent settings; validate the complete configuration before entering the arena.
- Endless: create a deterministic, advancing puzzle sequence with a documented gradual difficulty schedule; persist best round/score separately from Campaign and Daily records.
- Reuse the shared puzzle engine, wheel input, vocabulary validation, scoring and local save adapter. Do not fork word rules.
- Add unit and browser tests for setup, generated puzzle validity, progression, persistence and back navigation.

### Workstream C — Complete discovery and personalization

- Expand Found Words into the planned local Word Museum: searchable/sortable collection with definition, example, register/length/difficulty metadata where available.
- Add optional lightweight review challenges that reuse the offline vocabulary and do not interrupt the core game.
- Complete the graduated hint flow with clear effects and costs, prioritizing undiscovered required answers and never exposing an ineligible answer.
- Add an optional, transparent local Puzzle Director for non-competitive solo selection. It must not alter an active puzzle or shared Daily/competitive fairness.
- Keep adaptive difficulty disabled in competitive modes and preserve deterministic Daily puzzles.

### Workstream D — Data, offline, accessibility and security hardening

- Audit persisted save/economy schemas, migration defaults, idempotent rewards and corrupted-storage handling.
- Verify all core assets/data are bundled and add an offline reload acceptance test; add a minimal service worker only if required by measured behavior and without compromising updates.
- Verify reduced-motion handling, keyboard/non-drag operation where feasible, focus handling, contrast and touch-target sizing.
- Review Friend Link message validation, signalling payload limits, lifecycle cleanup, timeout ownership and explicit End Game behavior.
- Audit dependency licenses, npm audit results, bundle size and performance-sensitive loops.
- Keep vocabulary editorial limitations explicit and produce a prioritized review list; do not invent dictionary citations or silently delete coverage-critical entries.

### Workstream E — Deployment and release verification

- Confirm the repository's Cloudflare Pages project/build settings and that the intended project is connected to this repository.
- Require audit, TypeScript/production build, unit tests and browser tests to pass before production deployment.
- Verify the exact deployed commit, asset loading, routing, responsive layout and basic gameplay on the Cloudflare URL.
- Do not use Vercel. Do not claim Android device/release validation.
- Keep deployment blocked if owner-only PR merge/review is still pending.

## Completion criteria

The web application is considered ready for owner manual testing only when:

- Every approved Release 1 mode has a complete visible setup → play → result → persistence/navigation loop.
- Shared word rules, unique wheel letters, campaign progression, economy and recovery invariants are covered by tests.
- Unit, build/type-check, dependency audit and browser suites pass on the candidate commit.
- No known critical navigation, data-loss, security or gameplay defect remains.
- The Cloudflare deployment is verified against the exact candidate commit.
- Remaining limitations (editorial review, real ad provider, TURN/cross-network testing, physical Android testing) are listed plainly.

A percentage is reported only from a weighted feature-and-release checklist after this audit; passing CI alone is not a completion percentage.
