# Vocabulary coverage audit

**Branch:** `feature/full-game-foundation`  
**Audit date:** 2026-12-06  
**Catalog size:** 196 unique English spellings  
**Supported combinations:** 48 (4 registers × 4 difficulty tiers × 3 answer lengths)  
**Puzzle-ready combinations:** 32 / 48

## Method

A combination is marked ready only when the catalog contains at least three entries matching the exact register, difficulty and answer length, and the puzzle generator can select three answers whose maximum per-letter multiplicity fits the shared wheel limit. Difficulty and register filters are not relaxed to fill gaps.

The catalog has no duplicate canonical spellings. Required answers use the maximum letter multiplicity across the selected words, so repeated letters require separate wheel tiles.

## Current coverage

- All 16 five-letter combinations are puzzle-ready.
- All Beginner and Intermediate combinations at three and four letters are puzzle-ready.
- The remaining 16 combinations are Advanced and Expert at three and four letters, across all four registers.

## Remaining gaps

| Register | Advanced 3 | Advanced 4 | Expert 3 | Expert 4 |
|---|---:|---:|---:|---:|
| General | Not ready | Not ready | Not ready | Not ready |
| Medical | Not ready | Not ready | Not ready | Not ready |
| School | Not ready | Not ready | Not ready | Not ready |
| Market | Not ready | Not ready | Not ready | Not ready |

## Editorial decision

Do not add obscure, archaic or poorly tagged short words merely to make every cell appear complete. Advanced and Expert vocabulary must remain appropriate to the selected register, and every proposed addition must pass definition/example review and shared-wheel compatibility.

A product decision is still needed before Release 1: either curate enough high-quality Advanced/Expert three- and four-letter vocabulary to support those combinations, or explicitly constrain those difficulty tiers to five-letter puzzles. The current implementation keeps the gaps explicit rather than silently changing the selected difficulty.

## Validation

At catalog commit `5c285159b74f5eee87f16ad337bdd015bad109f0`, GitHub Actions run [47635914770](https://github.com/FelixBliss/word-connect/actions/runs/47635914770) completed successfully:

- `npm audit --audit-level=high`
- `npm run build`
- `npm test`
- `npm run test:e2e`

This validates the current code and catalog in CI. It does not replace manual gameplay validation on the target Android browser.
