# Word Connect — AI Agent Instructions

Before making changes, read:
- `CONTRIBUTING.md`
- `docs/GAME_PLAN.md`
- `docs/TECHNICAL_ARCHITECTURE.md`

## Repository rules
- `main` is the protected integration branch. Never commit or push directly to `main`.
- Work only on a dedicated task branch and submit a pull request for every change.
- Never merge your own pull request or enable automatic merging.
- Keep each task narrowly scoped. Do not bundle unrelated refactors, redesigns, dependency upgrades or vocabulary changes.
- The product plan and technical architecture are authoritative. If a request conflicts with them or leaves a product decision unresolved, explain the conflict and ask for clarification rather than inventing behavior.

## Product and UI protections
- Preserve the approved home-screen design, its existing visual direction, background, colors and PLAY GAME entry point.
- Do not replace the game UI with a generic dashboard or text-first educational interface.
- Do not redesign the puzzle screen without a separately approved visual reference.
- Preserve the implemented Play with Friend and Friend Link modes, including their existing turn rules, reconnect behavior and optional voice-call feature. Do not replace implemented modes with Coming Soon placeholders or simplify them without explicit approval.
- Preserve the shared Orbit Wheel interaction and existing mode/product decisions.

## Engineering requirements
- Inspect the existing implementation before editing; reuse established patterns.
- Keep puzzle rules, vocabulary validation, scoring, progression and AI logic independent of React and DOM events.
- Add or update tests for every behavior change.
- Run the production build, unit tests and relevant Playwright tests. Report exact commands and actual outcomes; never claim checks passed unless they ran successfully.
- Do not add dependencies without explaining the need and checking maintenance, license and bundle impact.
- Do not introduce login, backend services, hosted databases or network dependencies into offline-first core gameplay without explicit approval.
- Do not commit secrets, API keys, credentials, generated build output or unrelated files.

## Pull request requirements
- Use a descriptive title and summarize scope, implementation, tests run, results, limitations and risks.
- Keep the PR reviewable and target `main`.
- Do not merge. Wait for the repository owner to review and approve.
