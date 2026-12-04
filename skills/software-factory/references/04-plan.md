# Phase: Plan

## When to read
After the architecture and data decisions, before any build work.

## Steps

- **S10 Plan by batches.** Cut the work into batches small enough to build and review in one pass. For each batch, write the acceptance scenarios "When..., then..." before the code, name the files or areas it touches and how it is verified. Order the risky unknowns first. Respect the correction budget and the stop rule recorded in the tracking file.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> plan`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `writing-plans` (mandatory, at start): turn the decisions into an ordered plan. Expect a plan a builder can follow without re-deciding the architecture.
- `specify` (optional, during): turn an approved design package into an executable plan. Call a brick by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- Batches in build order, each with a goal and a done definition.
- Acceptance scenarios in "When..., then..." form, written before the code.
- Files or areas touched, the verification command and the dependencies between batches.
- Risks and unknowns first; the correction budget and the stop rule.
- Who builds and who verifies each batch (the builder never validates its own work).

## Expected proof

- A plan file in the project, for example `PLAN.md` (in S, the plan lives in `docs/notes.md`), with the batches and their scenarios. Record its path under `Plan file:` in the tracking file.
- In A, the owner's validation at the architecture and plan gate.

## Gate

- **A:** stop here; this closes the architecture and plan gate. Present the ADRs, the data model, the costs and the plan together.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A gate never lifts the guardrails of `SKILL.md`.
