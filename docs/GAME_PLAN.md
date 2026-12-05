# Word Connect — Product Plan

## Vision
Word Connect is an Android-first, offline-first English word puzzle game built around an original radial letter-wheel interaction. It should be polished, responsive, accessible and rewarding in short daily sessions. Web support is also planned.

## Product principles
- Wheel-only core gameplay in Release 1; no crossword/grid mode.
- Original visual identity; do not copy another game's exact layout, artwork, sounds or branding.
- Core single-player play works offline without an account.
- Vocabulary is curated and validated; arbitrary strings are never accepted.
- Definitions and example sentences make play educational.
- Mobile touch is primary; keyboard input supports web testing and accessibility.

## Core interaction: Orbit Wheel
Working name: Orbit Wheel.
- Letters sit around a circular/radial wheel.
- The player drags across letters to form a word.
- Selected letters receive clear visual feedback; a central display shows the current sequence.
- Provide responsive touch handling and satisfying, brief animation, sound and haptics where supported.
- Support pointer, touch and keyboard-accessible input where practical.
- Prevent accidental page scrolling or text selection during an active drag.
- Keep the wheel usable on narrow Android screens and in portrait or landscape layouts.

## Release 1 scope
Included:
- Single-player Custom Play and Random Play.
- English vocabulary; target lengths of 3, 4 and 5 letters.
- General, Medical, School and Market registers.
- Beginner, Intermediate, Advanced and Expert difficulty.
- Curated entries with spelling, length, register, definition, example sentence, difficulty and accepted variants where appropriate.
- Hints, scoring, progress feedback, daily challenges and local statistics.
- Local persistence, responsive mobile-first UI and web-compatible build.
- Automated unit, integration and browser tests.

Coming Soon (display only; not playable):
- Play with Computer.
- Play with Friend.
Do not build fake multiplayer or claim these modes work.

Deferred:
- Accounts, cloud sync, online leaderboards, real-time multiplayer, matchmaking, additional languages, monetization and ads.
- Longer target words and additional registers unless approved after Release 1 validation.

## Game modes
Custom Play: player chooses target length (3/4/5), register (Medical/School/Market/General) and difficulty.
Random Play: game selects target length, register, puzzle and letter arrangement; player still chooses difficulty.
Difficulty must affect actual puzzle selection/generation and vocabulary challenge, not merely the displayed label.

## Vocabulary registers
- General: everyday English.
- Medical: healthcare and clinical terminology; definitions are educational, not clinical advice.
- School: education, science and academic vocabulary.
- Market: trade, shopping, food, money and commerce.
A word may have multiple register tags. Store one canonical entry with primary and optional secondary tags.

## Decisions still open
Do not silently freeze these mechanics:
- Whether each puzzle has one target word or a shared letter pool that reveals several required words.
- Whether completion requires all listed words, a quota or a score threshold.
- Whether progression is structured levels, endless play or both.
Keep the prototype configurable so these rules can be evaluated before the gameplay contract is locked.

## Acceptance criteria
- Android touch dragging forms the intended letter sequence reliably.
- Valid words are accepted once; duplicates do not award duplicate score.
- Invalid words receive clear feedback without corrupting puzzle state.
- Length, register and difficulty filters return only eligible curated entries.
- Seeded Random Play is reproducible in tests and varied in normal play.
- Core play works offline.
- Common phone layouts do not clip the wheel or controls.
- Scoring, validation and progression are automated-test covered.
- Coming Soon modes are never represented as playable.
