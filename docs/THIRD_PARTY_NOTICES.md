# Third-party notices

## English Speller Database (ESDB, formerly SCOWL)

Word Connect builds its offline English lexicon from the generated US English and British English (-ise) word lists in the `en-wl/wordlist-diff` repository.

- Source project: https://github.com/en-wl/wordlist
- Generated word-list repository: https://github.com/en-wl/wordlist-diff
- Pinned generated-data revision: `fb126c0b3666c73ee6e2e76a0302c3725cca0ac7`
- Source files: `en_US.txt` and `en_GB-ise.txt`
- Source release lineage: ESDB/SCOWL 2026.02.25
- Generated app data: `src/features/vocabulary/lexicon.txt` (created locally during predev, prebuild and pretest; not committed)

Copyright 2000-2026 by Kevin Atkinson.

Permission to use, copy, modify, distribute, and sell any part of the English Speller Database (ESDB, previously known as SCOWLv2), or word lists created from it, is hereby granted without fee, provided that the above copyright notice appears in all copies and that both the above copyright notice and this notice appear in supporting documentation. Kevin Atkinson makes no representations about the suitability of this database for any purpose. It is provided "as is" without express or implied warranty.

ESDB is derived from many sources, most of which are in the Public Domain. Data from the Corpus of Contemporary American English (COCA) was also used. The source project's complete copyright and attribution conditions are available at https://github.com/en-wl/wordlist-diff/blob/diff/Copyright.

Word Connect filters the source to alphabetic entries of 3–12 letters and applies the project's reviewable exclusion list. SCOWL is a spell-checking resource, not a game-specific editorial dictionary; the exclusion list and in-game acceptance policy remain subject to editorial review. The existing curated catalog remains the source for required-answer clues, definitions and register/difficulty metadata.

## Lexicon build and acceptance policy

- The source is pinned by commit SHA so the same word list is generated on each build.
- The build script merges the US English list with the British English -ise list, removes non-alphabetic entries, keeps words from 3 through 12 letters, applies `scripts/word-exclusions.txt`, deduplicates and sorts the result.
- The script refuses to produce a lexicon with fewer than 10,000 entries. It writes a generated text file that Vite bundles into the app; gameplay does not call a dictionary API and works offline after the app has loaded.
- Puzzle answer eligibility is separate from dictionary membership. The default permitted answer lengths are 3, 4 and 5. A puzzle may narrow that list through `allowedLengths`; `targetLength` continues to describe the required-answer length only.
- Shuffle analysis checks the exact wheel letter multiplicities and returns every matching dictionary entry at the permitted lengths, with totals by length. The same lexicon powers submission validation.
- SCOWL is a spell-checking resource, not a fully editorialized word-game dictionary. The exclusion list is intentionally reviewable and does not claim to eliminate every proper name, abbreviation, rare or unsuitable entry. The catalog of 245 curated words remains responsible for required answers and clue metadata; dictionary-only bonus discoveries receive a clear metadata fallback.
