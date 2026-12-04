# Phase: Architecture and Data

## When to read
After the product and UX are settled, before the plan is written. Read it again when a technical choice or the data model changes.

## Steps

- **S06 Stack, architecture, written decisions (ADR).** The user picks the stack, or in S accepts the one proposed in the intake recap; accepting the go is that choice. The agent records the components, their boundaries and the data flow, plus an ADR for each choice that is costly to reverse. Fix the non-negotiables checked at every gate.
- **S07 Data model and migrations (if data).** Entities, relations, indexes and the migration order. A destructive migration needs explicit confirmation before it runs.
- **S08 Accounts, permissions, threats, privacy.** Who signs in, who may do what, the threats and their mitigations, which personal data is stored, why and for how long. In S, record it skipped by default unless the trigger table makes it mandatory.
- **S09 Costs (hosting, APIs, AI models).** A monthly estimate per service and a ceiling; name what happens when the ceiling is reached.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> architecture-data`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `domain-modeling` (mandatory, during): sharpen the domain model before choosing structures.
- `floorplan` (mandatory, locked, at the gate): map the code, or the spec before the code.
  - Moments: resume of an existing project (only when code exists), after the architecture from the spec, refreshed before each build gate and before release. In S, only the release map runs; the architecture-data and build maps do not.
  - It needs Node 18+ and Claude Code or Codex. Check the host first: an unsupported host is `skipped: incompatible tool` even when floorplan is also missing; a supported host without the install is `blocked: not installed`. Either way use a manual map in the architecture notes as the fallback.
  - The install command in `bricks.json` is for Claude Code; other hosts follow the source README. Installing it needs its own explicit yes at intake Q10 or later, never the search consent. A refusal is recorded `skipped` with the reason.
  - In C a missing floorplan never stops the run.
  - Publishing the map or signing up by email is never done without agreement.
- Optional bricks: `grill-with-docs` to stress-test decisions against the docs, `blueprint` for service structure, `pick-ui-library`, `firecrawl-developer-index` to check a library version, `graphify` on an existing project. Call one only when its `when` matches, by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- Stack and why; components, responsibilities and data flow between them.
- Data model: entities, relations, indexes, migration order; every destructive change confirmed.
- Access: roles and the actions each may perform; threat list with mitigations.
- Personal data: what is kept, why, where and for how long.
- Cost table per service, with a monthly ceiling.
- ADRs for irreversible choices; the non-negotiables listed.

## Expected proof

- ADR documents in the project (`docs/adr.md` or `docs/adr/*.md`, whichever layout the project uses), schema or migration files, a threat table and a cost estimate.
- A code or spec map from `floorplan`, or its `skipped` reason in the tracking file.

## Gate

- **A:** no stop here; the architecture gate closes after the plan, so continue into it.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A gate never lifts the guardrails of `SKILL.md`.
