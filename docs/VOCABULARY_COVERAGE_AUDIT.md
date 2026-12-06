# Vocabulary coverage audit

**Branch:** `feature/full-game-foundation`  
**Audit date:** 2026-12-06  
**Catalog size:** 245 unique English vocabulary entries  
**Supported combinations:** 48 (4 registers × 4 difficulty tiers × 3 answer lengths)  
**Puzzle-ready combinations:** 48 / 48

## Method

A combination is marked ready only when the catalog contains at least three entries matching the exact register and difficulty at the selected answer length, and the puzzle generator can select three answers whose maximum per-letter multiplicity fits the shared wheel limit. Difficulty and register filters are not relaxed to fill gaps.

The catalog has no duplicate canonical spellings. Every entry has a non-empty definition, example and register tag. Required answers use the maximum letter multiplicity across the selected words, so repeated letters require separate wheel tiles.

## Current coverage

- All 16 five-letter combinations are puzzle-ready.
- All Beginner and Intermediate combinations at three and four letters are puzzle-ready.
- All Advanced and Expert combinations at three and four letters are puzzle-ready.
- The Medical / Expert / four-letter category is supported by the compatible set **RUGA, UREA, URIC**.

## Editorial notes

The short-word groups include established technical abbreviations and mathematical notation (for example, ECG, CSF, APR, SIN and COSH). Their definitions and examples are included in the catalog. Before Release 1, the editorial pass should confirm the intended policy for abbreviations, symbols written as letter sequences, archaic vocabulary and specialist terms.

Difficulty is a player-facing challenge classification, not a measure of word length. The 48/48 coverage result establishes puzzle-generation compatibility; it does not mean every entry has completed final human editorial approval.

## Validation

The 245-entry catalog has been checked for duplicate spellings, missing definitions/examples/register tags, and A–Z wheel compatibility. GitHub Actions must pass the build, audit, unit tests and browser tests for the final catalog revision. Passing CI does not replace manual gameplay validation on the target Android browser.
