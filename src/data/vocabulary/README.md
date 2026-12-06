# Vocabulary dataset

`entries.json` is the bundled, curated starter dictionary for Word Connect.

## Current coverage

- 48 canonical entries.
- 12 entries in each register: General, Medical, School and Market.
- Word lengths: 3, 4 and 5 letters.
- Difficulty labels: Beginner, Intermediate, Advanced and Expert.
- Every entry includes a stable ID, canonical spelling, length, register tag, difficulty, learner-friendly definition and example sentence.

## Data rules

- Canonical spellings are lowercase ASCII English words.
- `length` must equal the number of letters in `word`.
- IDs and canonical spellings must be unique.
- Register tags use the lowercase values `general`, `medical`, `school` and `market`.
- Difficulty is one of `beginner`, `intermediate`, `advanced` or `expert`.
- A word may receive multiple register tags in future; it should still have one canonical record.
- Do not add a word merely to make a wheel combination possible. Confirm spelling, meaning, register fit and learner-appropriate usage first.
- Definitions and examples are original editorial text. Medical entries are for vocabulary learning, not clinical instruction.

## Release status and next curation pass

This is a starter dataset, not the complete Release 1 dictionary. It has intentionally not been padded with obscure or questionable entries. Before campaign authoring, expand coverage across every register × word-length × difficulty combination, then curate puzzle packs whose required answers are all constructible from one shared letter multiset. Bonus words must be drawn from the same eligible register/difficulty/length pool and must also be constructible from the wheel.

Accepted spelling variants, source/lexicographic metadata and automated editorial checks are not yet populated. Do not treat the current dataset as a complete campaign.
