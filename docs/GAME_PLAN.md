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
- Every wheel letter appears exactly once; duplicate letter tiles are never permitted. A word containing the same letter more than once is ineligible for a wheel that contains only one copy of that letter. A tile may be reused in a later word submission, but a tile ID cannot be selected twice within one submission.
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
- Each required answer must be formable from the unique-letter wheel, using each available letter at most once per word submission and respecting the puzzle's vocabulary filters. The generator must exclude words with repeated letters when they cannot be formed from the unique wheel.
- **Required-word count is a separate setting from target word length.** Required-word count means how many answers the player must find; target word length means how many letters are in each answer. Never confuse these settings in generation, UI labels or tests.
- In solo play (Campaign, Random, Custom, Endless and Daily), a level may require **3, 4, 5, 6 or 7 words**. The level/puzzle configuration selects the count; one-word puzzles are not allowed. The count may be odd or even.
- In competitive play against AI or a friend, the puzzle must contain an **even number of required words**. The selected competitive configuration/level determines the even count; do not silently convert an odd solo puzzle into a competitive puzzle without regenerating and validating it.
- Bonus discoveries are additional eligible words and do not count toward the required-word total.
- **Approved completion rule:** a single-player puzzle completes only when every required answer has been discovered. Bonus words are optional and never block completion or campaign progression.
- A word is never awarded twice to the same player in one puzzle attempt.
- Puzzle generation must be deterministic from an explicit seed when a mode requires reproducibility.

## 5. Game modes

### 5.1 Campaign

- A curated sequence of structured levels grouped into themed stages/worlds.
- Levels introduce vocabulary and difficulty progressively.
- Completing all required answers unlocks the next level.
- Bonus words improve score/rewards but do not gate level completion.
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

**This is an alternating, one-answer-per-turn match.** The player takes the opening turn. A valid answer immediately hands control to the other side; the match continues Player → Computer → Player until every required answer has been claimed.

#### Match setup
- Both sides receive the exact same puzzle, letter tiles, required-word set, vocabulary rules and scoring rules.
- The match supports the campaign puzzle's required-word count, provided it has at least two required answers.
- Initial turn duration: 15 seconds per side. Support a 10-second option as a faster match setting; both sides always receive the same configured duration.
- The player moves first.

#### Turn sequence
1. Start the player's countdown when the local opponent preparation sequence finishes.
2. The active side may submit one accepted answer during its turn.
3. Every accepted required or eligible bonus answer immediately passes control to the other side and starts that side's full configured countdown.
4. A word can be claimed only once across the entire match; the first side to submit it receives its score.
5. If a side's timer reaches zero without an accepted answer, lock that side and pass control to the other side. A timeout does not end the match.
6. The computer searches incrementally during its turn, visibly traces one selected answer across the actual wheel tiles, then submits through the shared validator and scoring rules.
7. End the match only when all required answers have been claimed. Show both word lists, word counts, scores and the result.

#### FairPlay AI rules
- The AI receives the same puzzle data and letter pool as the player.
- The AI uses the same curated dictionary, eligibility filters, word validator, global duplicate policy and scoring function.
- The AI must not read the player's submitted/discovered words, player event stream or private turn state while choosing its own words.
- The AI has no extra time, hints, extra letters or privileged scoring.
- The AI must not submit a word it cannot form from the supplied tiles.
- The AI search is local and bounded by its turn deadline. It searches incrementally under a defined compute budget, then submits at most one accepted answer per turn. It must stop immediately when time expires.
- Difficulty changes search budget, candidate prioritization and playing style—not the allowed letters, dictionary, score rules or clock.
- Easy, Medium and Hard are available across all 80 campaign levels.
- Before the player's clock starts, show a short opponent preparation sequence labelled as a local opponent; do not imply a network service is being contacted.
- The AI may miss valid words because of its search limits and prioritization. Do not inject fake random mistakes solely to simulate thinking.
- A tie must be displayed as a draw, not forced into a win/loss.

#### Battle acceptance tests
- Player always takes the first turn.
- Each accepted answer passes control to the opposite side; accepted answers cannot be claimed twice.
- A timed-out turn passes control without ending the match.
- Both clocks use the same configured duration and reliable monotonic timing.
- Inputs and AI submissions are rejected after their respective deadlines.
- AI has no access to player discoveries or events.
- Both sides receive identical puzzle and scoring inputs.
- Every AI answer passes the same validator as a human answer.
- Search is bounded and does not freeze the UI or delay the player's turn.
- Tests cover 10- and 15-second settings, alternating turns, timeout boundaries, global duplicates, match completion, ties and all difficulty profiles.

### 5.6 Friend Link — cross-platform persistent rooms

- Friend Link uses named invitations backed by a persistent room service, not a host-owned browser process. The host sets both players' turn lengths and the required-word count; guests enter only their own player name and cannot override host settings.
- A single room service/API is shared by the Android app, iPhone web client, desktop web client and any future native iOS app. Platform-specific app links are only invitation entry points; room identity and match state are platform-independent.
- Android shares an HTTPS invitation link. Android App Links open the installed Android app when configured; iPhone and desktop open the responsive web game. A short room code is also available for manual entry. No iOS installation is required to join.
- The room service persists room identity, player roles, invitation settings, match puzzle, claimed answers, scores, turn and match lifecycle. A guest may join while the host is offline and sees a waiting-for-host state. Returning players reconnect to the same room and match.
- Backgrounding, refreshing, changing apps or temporarily losing connectivity must not end a room. Use presence/heartbeat and a reconnect grace period; preserve match state and restore the active session. Voice media may need renegotiation after a device resumes.
- Both players can request a synchronized skip to another approved Solo campaign question. A rematch selects a new question without closing the room. Only the explicit End Game / End Invitation action terminates the relevant session; guest departure must not delete the host's invitation.
- Every Friend Link match reuses an approved Solo campaign question, keeps the six-letter wheel maximum, and sends identical puzzle and settings to both players.
- Keep the room service behind a platform-independent client interface. Cloudflare Durable Objects are the current deployment candidate; do not couple game rules or the Android/iOS clients to Cloudflare-specific APIs.
- Core single-player play remains offline and must not depend on this service. Challenge Creator remains a later feature.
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

### Campaign Game Over and recovery

- Campaign mistake limits are planet-specific: Mercury allows 5 wrong submissions, Venus 4, Earth 3 and Mars 2.
- A wrong submission is an attempted word that is not in the puzzle vocabulary. Duplicate discoveries and invalid tile paths do not consume a mistake.
- Reaching the planet's limit pauses the run and shows Game Over. Do not silently reset the puzzle or discard the player's progress.
- The player may recover once per run by spending 250 coins or by completing the optional rewarded-ad flow. A cancelled or incomplete ad grants no recovery.
- Recovery preserves the current puzzle, already-found words and coins already earned; it clears the current mistake count so the player can continue. A second Game Over in that same run offers replay or return to levels, not another recovery.
- Replaying the level starts a fresh run with a fresh one-time recovery allowance.
- The separate zero-star campaign progression/unlock cost remains 300 coins.
- Timer-mode timeout remains a separate end condition. No timer extension is specified by this recovery rule; do not reintroduce the provisional 50% extension without separate approval.
- The current rewarded-ad presentation is a temporary local test spotlight, not a production ad-network integration or verified third-party ad receipt.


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
- Implement bounded local AI search with FairPlay constraints and difficulty profiles.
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
- Required-word-count tests: solo configurations accept 3–7 inclusive (odd or even) and reject 1; AI Battle and future Friend Battle accept even counts only and reject odd counts. Test required-word count independently from target word length.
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