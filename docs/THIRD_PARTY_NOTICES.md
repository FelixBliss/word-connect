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
