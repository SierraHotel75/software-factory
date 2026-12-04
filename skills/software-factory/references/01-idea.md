# Phase: Idea

## When to read
At the start, before any product or code work. Read it again if the idea, the users or the business model changes.

## Steps

- **S01 Idea: problem, user, go/no-go, competitors.** State the problem in one sentence, who has it and why now. List the alternatives, including "do nothing". Decide go or no-go; a no-go is a valid outcome and is recorded.
- **S02 Legal risks and third-party terms.** List personal data, payment, regulated activity, third-party terms (APIs, marketplaces, hosting, assets, dependency licences) and the decisions they force. An opinion written by the agent carries "not validated by a professional".
- **S03 Needs, V1 scope, glossary.** Separate must, should, could and won't. Name each domain term once and reuse it.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> idea`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `grilling` (mandatory, at start): stress-test the idea. Expect its weak points and the assumptions that must be tested. In C or as a delegate, run it as a self-review, with no sub-agent and no question, recorded as Rulings; in A and B ask its questions when it runs, before the phase documents.
- The command is the list: it returns the phase bricks with their `when`. The usual optional ones cover evidence (`investigate`), framing (`strategize`), recent public signals (`last30days`, `firecrawl-search`) and business customers (`sales-icp`, `sales-competitors`); call one only when its `when` matches. Call a brick by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- The problem, the user, the current alternative and the smallest useful version.
- Competitors or substitutes, with one sentence on why this one is different.
- Legal: personal data, payments, regulated activity and third-party terms; the stop conditions.
- V1 in and out of scope, a domain glossary, and go/no-go with the reason.

## Expected proof

- `docs/idea.md` in the project: idea, legal risks and V1 scope (the proof for the first three steps).
- The go/no-go decision in the tracking file, with its reason.

## Gate

- **A:** stop here; present the idea, the legal risks and the scope for validation.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A gate never lifts the guardrails of `SKILL.md`.
