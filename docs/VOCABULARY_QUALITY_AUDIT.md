# Vocabulary quality and coverage audit

**Audit date:** 2026-12-06  
**Current catalog:** 245 unique entries  
**Registers:** General, Medical, School, Market  
**Answer lengths:** 3, 4 and 5 letters  
**Baseline puzzle coverage:** 48 / 48 register × difficulty × length combinations support at least three compatible required answers.

## Verified preservation

PR #4 was closed unmerged. Its original 48-entry starter dataset was compared against the current src/features/vocabulary/catalog.ts on main: **all 48 canonical spellings are present**. No starter spelling was lost in the consolidation.

## Structural quality

- 245 unique canonical spellings.
- All entries have a definition, example, register tags and difficulty.
- Canonical spelling, normalized spelling and length are represented.
- Accepted-variant arrays are currently empty.
- Editorial notes are generic starter notes rather than entry-specific source records.
- No part-of-speech field or cited lexicographic source is currently stored.

The catalog is structurally usable for the game, but its metadata is not yet at final dictionary/editorial standard.

## Entries requiring human editorial review

These are review candidates, not automatic deletions. Removing them without suitable replacements would damage thin register/difficulty/length coverage.

### Archaic or literary vocabulary

| Entry | Current register | Review reason |
|---|---|---|
| ERE | General, School | Archaic/literary usage |
| LORN | General, School | Literary and uncommon |
| NARY | General | Mainly literary/informal |
| YORE | General, School | Mostly appears in a fixed literary expression |
| ILK | General | Meaning is understandable but usage is relatively restricted |

### Specialist or region-dependent terminology

| Entry | Current register | Review reason |
|---|---|---|
| RUGA | Medical | Highly specialized anatomical term |
| BUN | Medical | Laboratory abbreviation more familiar in some health systems than others |
| CSF | Medical | Clinical abbreviation; confirm target learner level |
| ULNAR | Medical | Specialist anatomical adjective |
| ILEUM | Medical | Specialist anatomical term |
| SCRIP | Market | Historical/limited-use financial term |
| LIENS | Market | Legal-financial term |
| USURY | Market | Specialist economic/legal term |
| AGIO | Market | Rare financial term |

### Abbreviations and mathematical notation

The catalog contains 22 entries whose definitions explicitly identify abbreviations, Greek-letter names, trigonometric functions or hyperbolic functions: THETA, ECG, EEG, IVF, CSF, BUN, RBC, SIN, COS, TAN, ETA, PHI, CHI, APR, ROI, VAT, GDP, IPO, IRR, SINE, COSH and SINH.

These can be valid category vocabulary, but the product should decide whether abbreviations and mathematical symbols are accepted as ordinary answers, specialist answers, or excluded from some modes. Their register tags should remain explicit.

## Coverage constraints

The existing catalog supports a baseline of three required answers in all 48 filter combinations. It does **not** support seven compatible answers in every combination. The solo generator now tries the requested count from seven down to three and chooses the highest compatible count; it does not relax register or difficulty filters.

The sparse Market / Beginner / three-letter campaign case is covered by a browser regression test: a requested six-answer level falls back to a compatible four-answer wheel rather than crashing. The five-count progression is therefore a target range, not a guarantee that every filter supports every count.

## Release 1 editorial work still required

1. Decide the product policy for abbreviations, symbols, archaic words and specialist terms.
2. Review flagged entries and replace rejected entries before removing them from thin coverage groups.
3. Add part of speech, entry-specific editorial notes, accepted variants and traceable dictionary/source metadata.
4. Review definitions and examples for the intended international English audience, including Ghanaian usage where relevant.
5. Re-run the full 48-combination coverage audit and shared-wheel validation after every vocabulary change.

**Status:** Suitable as a playable starter catalog; not yet fully editorially approved for Release 1.

## Dictionary lexicon expansion

The curated catalog and accepted-word dictionary are now separate:

- The curated catalog remains 245 entries with definitions, examples, register and difficulty metadata for required-answer selection and clues.
- A build-time generator creates an offline lexicon from pinned ESDB/SCOWL US English and British English (-ise) word lists. It keeps alphabetic entries from 3–12 letters, applies the reviewable exclusions in `scripts/word-exclusions.txt`, deduplicates, and refuses to generate fewer than 10,000 entries.
- The generated text file is bundled by Vite and ignored by Git; gameplay does not call an external dictionary service. The exact generated count and per-length counts are printed during the build.
- Dictionary membership no longer requires a curated metadata record. Dictionary-only discoveries appear in Found Words with an explicit definition-unavailable fallback.
- The default permitted answer lengths are 3, 4 and 5. A puzzle can narrow these through `allowedLengths`. `targetLength` still controls the length of required answers and does not, by itself, decide bonus eligibility.
- Bonus discovery and submission use the same lexicon, exact wheel-letter multiplicities, and permitted lengths. Shuffle analysis returns the full formable answer set and counts by length, with a bounded cache.
- The spell-checking source still needs game-specific editorial review for rare words, initialisms, proper names and unsuitable entries. The exclusion file is intentionally reviewable and is not claimed to be exhaustive.

The release gate now includes tests for the 10,000-word minimum, normalization, complete shuffle enumeration, repeated letters, dictionary-only bonus acceptance, and rejection of otherwise valid words outside the permitted puzzle lengths.
