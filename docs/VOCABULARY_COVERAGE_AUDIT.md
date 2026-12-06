# Vocabulary coverage audit

**Branch:** `feature/full-game-foundation`  
**Audit date:** 2026-12-06  
**Catalog size:** 243 unique English entries  
**Supported combinations:** 48 (4 registers × 4 difficulty tiers × 3 answer lengths)  
**Puzzle-ready combinations:** 47 / 48

## Method

A combination is marked ready only when the catalog contains at least three entries matching the exact register, difficulty and answer length, and the puzzle generator can select three answers whose maximum per-letter multiplicity fits the shared wheel limit. Difficulty and register filters are not relaxed to fill gaps.

The catalog has no duplicate canonical spellings. Each entry has a non-empty definition, example and register tag. Required answers use the maximum letter multiplicity across the selected words, so repeated letters require separate wheel tiles.

## Current coverage

- All 16 five-letter combinations are puzzle-ready.
- All Beginner and Intermediate combinations at three and four letters are puzzle-ready.
- All Advanced and Expert three-letter combinations are puzzle-ready.
- All Advanced and Expert four-letter combinations are puzzle-ready except Medical / Expert / four letters.

## Remaining gap

| Register | Difficulty | Answer length | Entries | Status |
|---|---|---:|---:|---|
| Medical | Expert | 4 | 1 | Not ready |

The remaining Medical Expert entry is **RUGA**. The category needs at least two more appropriate specialist terms that can share a wheel within the current eight-tile limit. Do not relabel common words or add questionable abbreviations simply to close the final gap.

## Editorial notes

The new short-word groups include established technical abbreviations and mathematical notation (for example, ECG, CSF, APR, SIN and COSH). Their definitions and examples are included in the catalog. Before Release 1, the editorial pass should confirm the intended policy for abbreviations, symbols written as letter sequences, archaic vocabulary and specialist terms.

Difficulty is a player-facing challenge classification, not a measure of word length. Keep the remaining gap explicit until the Medical Expert vocabulary is strong enough to support a fair puzzle.

## Validation

Catalog expansion and syntax-correction commit: `817ff555391a5f2ed5978188798118c3e139e8ee`.

At code commit `817ff555391a5f2ed5978188798118c3e139e8ee`, GitHub Actions run [47636815334](https://github.com/FelixBliss/word-connect/actions/runs/47636815334) passed: dependency audit, TypeScript/Vite build, 20 unit tests and 2 Playwright browser tests. Passing CI does not replace manual gameplay validation on the target Android browser.
