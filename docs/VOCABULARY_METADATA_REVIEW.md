# Vocabulary metadata reconciliation

This note records the first reconciliation pass between PR #4's 48-entry starter dataset and the vocabulary catalog on PR #3's `feature/full-game-foundation` branch.

## Decisions

| Entry | Final register tags | Final difficulty | Rationale |
|---|---|---|---|
| ARM | General, Medical | Beginner | Common everyday and basic anatomy vocabulary; PR #3's cross-register use is retained. |
| ART | General, School | Beginner | The word is used in everyday language and school subjects; the clearer learner definition and school-project example from PR #4 are adopted. |
| LAB | School, Medical | Intermediate | A laboratory is relevant to school science and medical testing; the specialist setting supports Intermediate rather than Beginner. |
| RENT | Market | Intermediate | The selected sense is payment for use of property/equipment, a market/economic term; the more specific definition and example are adopted. |
| TRADE | Market | Advanced | The selected sense is commercial exchange; retain the Market register and advanced classification rather than broadening it without an editorial basis. |
| VEIN | Medical | Intermediate | A vein is a specific anatomical structure; the Medical-only tag and Intermediate classification are retained, with the more applied example from PR #4. |

## Reconciliation policy

- Keep one canonical entry per spelling.
- Preserve cross-register tags only where the word has a clear, useful meaning in each register.
- Difficulty describes vocabulary familiarity and conceptual demand, not merely word length.
- Do not downgrade specialist terms solely to fill a coverage cell.
- Definitions and examples must teach the selected sense accurately; medical vocabulary is for language learning, not clinical instruction.
- Any later reclassification must be checked against puzzle-generation compatibility across all 48 register × difficulty × target-length combinations.

## Scope and status

This is a targeted reconciliation of six entries with meaningful metadata differences. PR #4 was closed unmerged. A direct comparison of its original 48-entry starter dataset against the current 245-entry catalog on main confirms that all 48 canonical spellings are retained. Their records have since been expanded or editorially revised in the current catalog. This reconciliation does not certify the entire catalog or establish final Release 1 editorial approval.
