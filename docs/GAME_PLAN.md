# Word Connect: Letter Puzzle — Product Plan

**Developer identity:** Bliss Games  
**Product direction:** Android-first, offline-first letter-connection word puzzle game  
**Plan status:** Expanded product direction; implementation must follow the staged priorities below.

## 1. Vision

Build a polished, replayable word puzzle game in which players drag across individual letters on a shared radial wheel to discover words. The game should combine satisfying arcade-style interaction, reliable English vocabulary, meaningful progression and fair competition against a computer opponent.

The product must feel like a finished mobile game, not a generic educational app. The home-screen design already in progress is a protected foundation. New features must fit the established visual direction; do not redesign the approved home screen or invent a replacement game-screen design without the user's separate visual reference and approval.

## 2. Product principles

- The core interaction is connecting individual letter tiles to form words on a radial/shared letter wheel.
- Release 1 core single-player play works offline, without login, backend or hosted database.
- Vocabulary is curated, validated and versioned; arbitrary strings are never accepted.
- Required words and optional bonus discoveries are distinct.
- Definitions and examples can make word discovery useful without interrupting the game.
- The interface is a premium, animated mobile game UI; avoid generic dashboard or text-first education-app presentation.
- Android touch is primary; web support remains the first delivery and validation target.
- Fairness is enforced by shared rules, shared vocabulary, reproducible puzzle data and automated tests.
- Never advertise a mode as playable until its complete loop has been implemented and tested.

## 3. Core interaction: Orbit Wheel

- Each puzzle presents one shared pool of individual letter tiles arranged around a radial wheel.
- Players drag across tiles to form words; selected letters receive clear feedback and the center hub previews the current word.
- A tile may be reused in a later word submission. Within one submission, a tile ID cannot be selected twice. Repeated letters require separate physical tiles in the wheel.
- Submitted spelling is normalized and validated against canonical vocabulary entries and explicitly accepted variants.
- Required words are tracked separately from eligible bonus discoveries.
- A required word or bonus word can score only once for that player's puzzle attempt.
- Required words must be constructible from the available tile multiset.
- Invalid, duplicate, already-discovered and ineligible submissions receive distinct feedback.
- Dragging must be responsive and reliable on Android touch screens, with pointer/keyboard support where practical.
- Prevent page scrolling and text selection during an active drag.
- Animations should be brief, polished and skippable where they delay play. Respect reduced-motion settings.
- Keep the wheel and controls usable on narrow Android screens and supported portrait/landscape layouts.

## 4. Puzzle structure and completion

- A puzzle contains a finite letter-tile pool, a required-answer set and an eligible vocabulary index for bonus discoveries.
- Required answers may have different lengths within the same puzzle. Required-answer count is independent of each answer's letter count. Random Play, Campaign, Endless and Daily Challenge use mixed eligible lengths (currently 3–5 letters); Custom Play may explicitly constrain answer length to 3, 4 or 5 letters.
- Each required answer must be formable from the tile pool, respecting tile multiplicity and the puzzle's vocabulary filters.
- **Required-word count is a separate setting from target word length.** Required-word count means how many answers the player must find; target word length means how many letters are in each answer. Never confuse these settings in generation, UI labels or tests.
- Campaign has 80 fixed, reproducible questions in four 20-level planetary chapters. Campaign answer counts are 2–3 on Mercury, 3–4 on Venus, 3–5 on Earth and 3–6 on Mars. Campaign puzzles may therefore have odd or even counts.
- Random, Custom, Endless and Daily retain their own approved 3–7 required-answer configurations. One-answer puzzles are not allowed.
- Play with Computer reuses an exact Campaign question, including its answer count; do not regenerate it or force its count to be even. Both sides receive the identical puzzle.
- Bonus discoveries are additional eligible words and do not count toward the required-word total.
- **Approved completion rule:** a single-player puzzle completes only when every required answer has been discovered. Bonus words are optional and never block completion or campaign progression.
- A word is never awarded twice to the same player in one puzzle attempt.
- Puzzle generation must be deterministic from an explicit seed when a mode requires reproducibility.

## 5. Game modes

### 5.1 Campaign

- An 80-question curated and reproducible sequence split into four 20-level planetary chapters:
  - Mercury (levels 1–20): 3-letter wheel; 2–3 required answers.
  - Venus (levels 21–40): 4-letter wheel; 3–4 required answers.
  - Earth (levels 41–60): 5-letter wheel; 3–5 required answers.
  - Mars (levels 61–80): 6-letter wheel; 3–6 required answers.
- Every level has a stable seed, a distinct letter multiset within the full 80-question set, valid common required answers and one connected crossword board. Do not fall back to a wheel already assigned to another level.
- Reopening a level reproduces the exact same question. Timer mode uses the exact same puzzle assigned to the corresponding Solo level.
- Completing all required answers unlocks the next level. Bonus words improve score/rewards but do not gate level completion.
- Preserve the approved main home screen, campaign-map presentation and gameplay arena. Campaign data and gameplay corrections must not import alternative UI redesigns from stacked PRs.
- Persist unlocked level, completion state, stars/score and relevant local records.

### 5.2 Random Play and Custom Play

- Random Play selects an eligible puzzle and letter arrangement while respecting the selected difficulty. Required answers can mix 3-, 4- and 5-letter words within the same puzzle; required-word count is a separate setting.
- Custom Play lets players choose a target word length (initially 3/4/5), vocabulary register and difficulty. The chosen length is an explicit filter for Custom Play only; it is not the required-word count.
- These are standalone single-player experiences and must use the same puzzle engine and validation rules as Campaign.

### 5.3 Endless

- Generate a continuing sequence of eligible puzzles.
- Increase challenge gradually through documented vocabulary/difficulty selection, not arbitrary or unfair rule changes.
- Persist best score and/or completed-puzzle count locally.
- Keep Endless records separate from Campaign and Daily Challenge state.

### 5.4 Daily Challenge

- One deterministic core puzzle per UTC calendar date; the same date and generator version must produce the same puzzle on every device.
- Persist local completion and score history.
- Add streaks and a personal bonus challenge as a later enhancement.
- Do not imply global rankings or shared live events without an online service.

### 5.5 Word Battle: Player vs Computer

**This is a turn-based match, not simultaneous play.** The player always takes the first turn; the computer takes its turn only after the player's timer expires.

#### Match setup
- Both sides receive the exact same question selected from the 80 Campaign puzzles, with identical letter tiles, required answers and scoring rules. The computer must not generate a separate puzzle or search the general dictionary for new questions.
- Easy selects a random Mercury question (levels 1–20); Medium selects a random Venus question (21–40); Hard selects a random Earth or Mars question (41–80).
- Preserve the selected Campaign question's exact required-answer count, whether odd or even. Do not pad, remove or replace answers to force an even count.
- Initial turn duration: 15 seconds per side. Support a 10-second option as a faster match setting; both sides always receive the same configured duration.
- The player moves first.

#### Turn sequence
1. Start the player's countdown when the playable turn begins.
2. The player drags letters and submits valid words until time expires.
3. At zero, immediately lock player input and finalize the player's turn. Do not accept late submissions.
4. Transition to the computer turn only after the player turn is closed.
5. Start a fresh countdown for the computer with the same duration.
6. The computer selects a limited subset from the same Campaign question's required answers and submits them during its turn. Show a visible, restrained thinking state so it feels like an opponent considering moves, not an instant answer reveal.
7. At zero, stop the computer, reject late submissions and finalize the match.
8. Show both word lists, word counts, scores and the match result.

#### FairPlay AI rules
- The computer receives only the selected Campaign puzzle and its own turn context. Its candidate answers come from that puzzle's curated required-answer list; it does not create questions, scan the full dictionary or use a separate vocabulary source.
- Computer submissions pass through the same word validator, duplicate policy, tile-multiset constraints and scoring function as player submissions.
- The computer must not read the player's submitted/discovered words, player event stream or private turn state while choosing its own words.
- The computer has no extra time, hints, extra letters or privileged scoring. It does not receive the player's answers as clues.
- The opponent intentionally finds only a limited subset of required answers. It must not reveal or submit the full answer list automatically. Use human-like thinking delays, varied selection and occasional missed answers without pretending to run an unrestricted dictionary search.
- Easy, Medium and Hard differ in answer-noticing probability, submission pace and the Campaign chapter pool, not in scoring or validation rules. Initial answer-noticing probabilities are 25% (Easy), 35% (Medium) and 45% (Hard), with a strict cap that prevents the computer from finding every required answer.
- Initial balance target: the computer should lose to a reasonably active player in the large majority of matches. Automated simulations should keep computer wins below 20% against a benchmark player who finds approximately half the required answers; real-player win rates must then be measured and calibrated from playtests.
- Do not claim that the computer can never win. Keep it beatable and avoid making it appear omniscient or unfair.
- Player and computer are independent attempts against the same puzzle. A word found by the player remains eligible for the computer to find during its separate turn, and vice versa; each side's score is calculated independently.
- Match resolution uses the same score function for both sides. A tie must be displayed as a draw, not forced into a win/loss.

#### Battle acceptance tests
- Player always acts before the computer.
- Computer turn never begins before player timer reaches zero or the player explicitly ends the turn if that option is later added.
- Both clocks use the same configured duration and reliable monotonic timing.
- Inputs and AI submissions are rejected after their respective deadlines.
- AI has no access to player discoveries or events.
- Both sides receive identical puzzle and scoring inputs.
- Every AI answer passes the same validator as a human answer.
- Computer answer selection uses only the small curated answer set for the chosen Campaign question and does not freeze the UI or delay the player's turn.
- Tests cover 10- and 15-second settings, timeout boundaries, duplicate words, overlapping words between opponents, no-answer turns, ties, odd/even Campaign answer counts, planet-to-difficulty mapping and simulated computer win rates.

### 5.6 Future modes

- Play with Friend / online multiplayer: deferred until a secure online architecture and server-authoritative match validation are approved. When implemented, every friend-versus-friend puzzle must use an even required-word count, with both players receiving the same puzzle and rules.
- Challenge Creator: later feature allowing a player to configure a valid letter puzzle and share a challenge code. Initially investigate local/share-code formats; online community discovery is not part of the offline-first release.
- Do not show unavailable modes as active or playable.

## 6. Differentiating player experiences

These features are intended to distinguish the product through quality and integration. Do not claim that each is unprecedented in the market.

### 6.1 Intelligent Puzzle Director

- Track non-sensitive local gameplay signals such as completion time, hint usage, missed required words and recent success rate.
- Adjust future puzzle selection gradually to avoid sudden difficulty spikes or repetitive easy puzzles.
- Never alter a puzzle after a turn begins.
- Do not make difficulty adjustment opaque in a way that changes the published rules of a challenge.
- Allow fixed-difficulty play in Custom Play and competitive modes so comparisons remain fair.
- Keep adaptation local and optional; no account or server required.

### 6.2 Word Discovery Intelligence

- Offer a concise definition, part of speech and natural example sentence after a word is discovered.
- Pronunciation/audio can be added if it can be bundled or delivered without breaking offline play.
- Keep explanations optional and outside the critical drag/solve loop.
- Save words to the player's local collection.

### 6.3 Smart Hint System

- Offer graduated hints: subtle clue, reveal a useful letter/position, then reveal a word if the selected hint tier allows it.
- Prioritize undiscovered required answers.
- Make hint cost and effect clear before use.
- Use the same rules consistently; do not offer hints to the AI in Word Battle.
- Hint logic must never reveal an impossible or ineligible answer.

### 6.4 Personal Word Museum

- A local collection of discovered vocabulary.
- Organize by register, length, difficulty or discovery date.
- Show definition and example for each saved word.
- Track newly discovered words and revisit them through optional mini-challenges.
- Keep this separate from active puzzle state and available offline.

### 6.5 Personal Daily Challenge

- Preserve the shared deterministic daily puzzle.
- Add a separate optional personal bonus puzzle or mastery target based on a player's progression.
- Personalization must not change the shared daily puzzle or imply a global leaderboard.

## 7. Vocabulary quality standard

- Use a versioned, curated English vocabulary catalog.
- Each entry has stable ID, canonical spelling, normalized key, length, register tags, difficulty, learner-friendly definition, example sentence, accepted variants where appropriate, and editorial/source metadata.
- Validate spelling, word form, definition and example before inclusion.
- Avoid obscure, offensive, proper-name or questionable entries unless explicitly approved for a suitable register.
- Avoid duplicate canonical entries and inconsistent accepted variants.
- Every required answer must be constructible from the wheel's exact tile multiset.
- Bonus eligibility must be derived from the same approved vocabulary rules.
- Add automated catalog checks for malformed entries, duplicate keys, missing definitions/examples and invalid metadata.
- Never increase advertised level count by generating invalid or repetitive puzzles.

## 8. Progress, rewards and presentation

- Preserve the established home-screen design and existing visual direction being developed in the current home-screen/gameplay PR stack.
- Do not redesign the actual puzzle screen until the user supplies/approves its separate visual reference.
- Use custom game-grade tiles, wheel feedback, transitions, score displays, world art and reward animations.
- Keep animations responsive, short and non-blocking.
- Support sound, music controls and haptics where available; all must be optional and respect device settings.
- Rewards, streaks, achievements and cosmetic unlocks should have clear gameplay meaning and must not create fake notifications or unavailable states.
- Local progress must survive app restarts and safe application updates.

## 9. Monetization and fairness

- Monetization is deferred until core gameplay, retention and release quality are validated.
- No ads during active puzzle solving or Word Battle turns.
- If rewarded ads are introduced, they must be opt-in, clearly labeled and never required for basic progression.
- Avoid forced interstitials after every level and repeated promotional pop-ups.
- Core single-player gameplay must remain available offline.
- No pay-to-win advantages in Word Battle. Competitive scoring and AI rules must remain equal.

## 10. Release and development stages

### Stage 0 — Protect and validate the current foundation
- Complete review and validation of the existing home-screen and gameplay integration PR stack.
- Preserve the approved cosmic/dark home-screen direction and current PLAY GAME entry point.
- Verify the existing wheel interaction, vocabulary foundation, puzzle generator and mode navigation.
- Do not merge unrelated branches or rewrite approved UI while validating.
- Confirm the actual playable game-screen design separately before substantial visual redesign.

### Stage 1 — Reliable single-player core
- Finalize shared-wheel drag interaction and puzzle lifecycle.
- Complete curated vocabulary validation and deterministic puzzle generation.
- Complete required/bonus classification, duplicate prevention, scoring and smart hints.
- Complete Campaign, Random Play, Custom Play, Endless and Daily Challenge.
- Complete local persistence and offline behavior.
- Add automated tests and Android browser/device validation.

### Stage 2 — Signature intelligence features
- Add Word Discovery definitions/examples and Personal Word Museum.
- Add Intelligent Puzzle Director for non-competitive single-player modes.
- Add graduated Smart Hint behavior and personal daily bonus challenges.
- Validate that adaptation does not compromise puzzle correctness or player trust.

### Stage 3 — Word Battle vs Computer
- Implement the sequential player-first, computer-second match flow.
- Implement a Campaign-backed opponent that selects from the 80 curated questions, uses a limited subset of their required answers and follows FairPlay constraints.
- Add battle presentation, scoring, match history and local statistics.
- Validate timeout correctness, AI isolation, same-puzzle fairness and Android performance.
- Calibrate AI difficulty through repeatable test suites and actual playtests.

### Stage 4 — Social and creator expansion
- Prototype Challenge Creator and shareable puzzle codes.
- Evaluate Play with Friend only after a secure server-authoritative design is approved.
- Do not introduce login/backend merely to support offline single-player features.

### Stage 5 — Release hardening
- Audit accessibility, performance, offline behavior, data migration and device compatibility.
- Complete end-to-end tests on Android Chrome and supported target devices.
- Validate store assets, product naming and monetization policy.
- Release only after critical quality gates pass.

## 11. Technical and architectural constraints

- Keep puzzle validation, scoring, progression and AI logic independent of React and DOM events.
- Reuse the same pure puzzle rules and vocabulary validator for human and AI submissions.
- Represent letter selections as ordered tile IDs, not only strings, to enforce tile multiplicity.
- AI receives an immutable battle puzzle snapshot and its own isolated turn state. It must not subscribe to player discovery events.
- Use a monotonic clock/deadline for timed turns; UI countdown rendering must not determine whether a submission is late.
- Keep AI search incremental and bounded so it cannot block rendering or touch input.
- Keep Campaign, Endless, Daily Challenge and Battle records separate from core puzzle state.
- Persist preferences, progression, word collection and statistics locally behind a versioned persistence adapter.
- Bundle required vocabulary and core logic for offline play.
- Avoid unnecessary dependencies; validate licenses, package size and Android browser compatibility before adoption.

## 12. Acceptance and quality gates

A release candidate must pass:
- Type checking, linting (if configured), production build and dependency/security audit.
- Unit tests for vocabulary normalization, filters, seeded generation, tile multiplicity, required/bonus classification, duplicates, scoring and completion.
- Tests proving bonus words never complete a level or unlock Campaign progression.
- Tests for reproducible seeded puzzles and deterministic UTC daily challenges.
- Required-word-count tests: Campaign follows the planetary 2–6 answer bands; Random/Custom/Endless/Daily accept their configured 3–7 counts; Play with Computer preserves the selected Campaign question's exact count, odd or even. Test required-word count independently from target word length.
- Mixed-length generator tests: Random Play, Campaign, Endless and Daily Challenge can select required answers of different lengths in one puzzle, every answer is buildable from the same tile multiset, and Custom Play still respects its explicitly selected length.
- Persistence/migration tests covering app restarts and version changes.
- Playwright end-to-end coverage for home-to-game navigation, touch/pointer wheel input, required and bonus words, invalid/duplicate submissions, hints, mode setup, Campaign unlocks, Endless advancement and Daily Challenge.
- Battle tests for sequential turns, fair clocks, isolated player/AI state, identical rules, AI validator parity, bounded search and timeout boundaries.
- Responsive mobile viewport tests, reduced-motion behavior and Android touch verification.
- Performance checks on ordinary Android hardware; no blocking AI search or janky drag interactions.
- A changed-file summary and test evidence in every implementation PR.

## 13. Explicit non-goals unless separately approved

- No mandatory login, cloud database or account system for Release 1.
- No real-time human multiplayer in the offline-first initial release.
- No AI chatbot or network API as the computer opponent.
- No AI-only dictionary, extra letters, extra time or privileged scoring.
- No forced ads during active gameplay.
- No generic educational dashboard replacing the game UI.
- No redesign of the approved home screen or unapproved redesign of the puzzle screen.
- No claims of unique market features without competitor verification.
