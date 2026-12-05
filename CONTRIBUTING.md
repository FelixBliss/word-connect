# Contributing to Word Connect

## Branch policy
- main is the integration branch.
- Never push feature work directly to main.
- Use focused branches such as feature/orbit-wheel, feature/vocabulary-engine and test/e2e-coverage.
- Open a pull request for every change; keep PRs reviewable.

## AI coding-agent rules
Claude, GitHub Copilot and other approved agents must read the product plan and architecture first, work only on the assigned branch, avoid unrelated rewrites, add tests for changed behavior, and report changed files, commands run, actual test results, limitations and assumptions. Never claim a test passed unless it was run. Never merge an agent's own PR automatically.

## Pull request acceptance
A PR is eligible for merge only when scope matches the task, build and type checks pass, relevant unit/integration/Playwright tests pass, no serious mobile/offline/accessibility/security regression is introduced, test evidence and remaining risks are documented, and project-owner review approves it.

## Testing
Run checks locally or in CI and report exact results. Browser tests include a phone-sized viewport and touch/pointer interaction. Save Playwright traces or screenshots for failures where practical.

## Dependencies and licensing
Before adding a dependency, explain why it is needed, check maintenance and licence, and avoid duplicate packages. Do not copy proprietary game assets, source code, word lists or branding. Track licences and attribution for third-party assets and datasets.

## Product decisions
The product plan is authoritative. Raise unclear or conflicting requirements instead of inventing rules. Puzzle completion mechanics remain open until explicitly approved.
