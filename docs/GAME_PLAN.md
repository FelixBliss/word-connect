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
- Each puzzle presents one shared pool of letter tiles arranged around a circular/radial wheel.
- Players drag across the shared tiles to form multiple words.
- Selected letters receive clear visual feedback; a central display shows the current sequence.
- A submitted valid word is checked against the puzzle's required-word set and the curated vocabulary.
- Required words are tracked as discovered. Additional eligible words are recorded as bonus discoveries and award bonus points.
- A discovered word cannot be submitted again for more points.
- A letter tile may be used again in a separate word submission. Within one submission, a tile cannot be selected twice; repeated letters must be represented by separate tiles in the wheel.
- Provide responsive touch handling and satisfying, brief animation, sound and haptics where supported.
- Support pointer, touch and keyboard-accessible input where practical.
- Prevent accidental page scrolling or text selection during an active drag.
- Keep the wheel usable on narrow Android screens and in portrait or landscape layouts.

## Release 1 scope
Included:
- Single-player Custom Play and Random Play.
- English vocabulary; target word lengths of 3, 4 and 5 letters.
- General, Medical, School and Market registers.
- Beginner, Intermediate, Advanced and Expert difficulty.
- Curated entries with spelling, length, register, definition, example sentence, difficulty and accepted variants where appropriate.
- Shared-wheel puzzles with multiple required words and bonus discoveries.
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
Custom Play: player chooses target word length (3/4/5), register (Medical/School/Market/General) and difficulty.
Random Play: game selects target word length, register, puzzle and letter arrangement; player still chooses difficulty.
Difficulty must affect actual puzzle selection/generation and vocabulary challenge, not merely the displayed label.

## Vocabulary registers
- General: everyday English.
- Medical: healthcare and clinical terminology; definitions are educational, not clinical advice.
- School: education, science and academic vocabulary.
- Market: trade, shopping, food, money and commerce.
A word may have multiple register tags. Store one canonical entry with primary and optional secondary tags.

## Puzzle structure
- One puzzle has a shared letter pool and multiple required answers.
- The selected target length applies to the required answers in that puzzle. Bonus discoveries must also be eligible under the puzzle's letter and vocabulary rules.
- A required answer must be formable from the available letter tiles, respecting tile multiplicity.
- The same tile can be reused in a later word, but not twice in one submitted word.
- **Completion rule (approved):** the player must discover every required answer to complete the puzzle. Bonus discoveries are optional and never block completion.
- **Progression model (approved):** Release 1 includes structured levels, endless play and a daily challenge.
- Structured levels form a curated campaign. Completing every required word in a level unlocks the next level; optional bonus words improve score but do not gate progression.
- Endless play generates a continuing sequence of eligible puzzles with gradually increasing challenge. A completed puzzle advances the run; record the best reached score and/or completed-puzzle count locally.
- Daily Challenge presents one deterministic puzzle per UTC calendar date so the same date maps to the same puzzle on every device. Completion and score are stored locally; no account, server or online leaderboard is required.
- Custom Play and Random Play remain available as standalone single-player modes alongside progression.

## Acceptance criteria
- Android touch dragging forms the intended letter sequence reliably.
- A puzzle completes immediately when, and only when, all required words have been discovered; bonus words are optional.
- Valid required words are marked discovered once; duplicate submissions never award duplicate score.
- Eligible bonus words are accepted and scored once without being confused with required answers.
- Invalid or ineligible words receive clear feedback without corrupting puzzle state.
- Length, register and difficulty filters return only eligible curated entries.
- Required words can be formed from the shared letter pool without exceeding available tile multiplicity.
- Seeded Random Play is reproducible in tests and varied in normal play.
- Core play works offline.
- Common phone layouts do not clip the wheel or controls.
- Scoring, validation and progression are automated-test covered, including level unlocks, endless-run advancement and deterministic daily puzzle selection.
- Level completion unlocks the next campaign level only after all required words are found; bonus words do not affect unlocking.
- The daily puzzle is stable for a given UTC date and can be played offline; local completion records survive app restarts.
- Coming Soon modes are never represented as playable.
