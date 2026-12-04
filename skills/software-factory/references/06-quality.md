# Phase: Quality

## When to read
When the batches are built, before any release work.

## Steps

- **S12 Real end-to-end tests.** Run the acceptance scenarios on the real stack, by someone other than the builder; in S a light pass over the main journey is enough. For a web app, use `agent-browser` when agreed: install it with `npm install -g agent-browser`, then `agent-browser install`; without agreement use another browser tool already available or a guided manual test. Capture console errors, the keyboard path, accessibility and page performance.
- **S13 Security audit.** Scan for secrets and vulnerable dependencies, check the authorization matrix, input handling, error messages, transport and what logs expose. In S a short checklist is enough. Fix what is found, then re-run the audit. A pentest covers only the user's own application, locally or on a test environment they own: write the scope down before starting; no third-party targets; no brute force, mass scanning or firewall-bypass techniques against anything outside that scope; never production without explicit agreement, in every mode including autonomous; no code sent to an external cloud service without agreement. Install BugHunter with the plugin only, never its install scripts (they change the shell profile, and the community script runs another repository's installer); the plugin ships many skills, only `bug-bounty` and `triage-validation` are used as bricks.
- **S14 Performance and load.** M gets the light version: response times of the main actions against a target. L runs a load test. S records the step as skipped by default, with the reason.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> quality`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `verification-before-completion` (mandatory, at gate): prove each claim before declaring work done.
- `requesting-code-review` (mandatory, at gate): get an independent review of the change.
- `security-review` (mandatory, at gate): run the security pass.
- Optional security bricks: `bug-bounty` (size L or payments, size M before a public opening), `triage-validation` (after a pentest, to discard false findings before the report), `security-audit` (size M or L, payments, or other people's personal data), `supply-chain-risk-auditor` (size M or L with npm, PyPI or Go dependencies).
- Optional bricks: `receiving-code-review`, `ponytail-review`/`ponytail-audit`, `evaluate` and `break-ui` for the experience, `fortify` for edge cases, `review-animations`/`animation-performance` for motion, `agent-browser` for real browser tests. Call one only when its `when` matches, by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- Every "When..., then..." scenario run on the real stack, with pass or fail and evidence.
- Console clean, keyboard path works, key screens checked at phone and desktop widths.
- Security: secrets, dependencies, roles, inputs, headers, leaked error details.
- Load: the target (response time, concurrent users), the tool, the result and the first bottleneck.

## Expected proof

- The test commands and their results, with screenshots or notes for manual checks.
- The audit findings and their fixes; the load numbers against the target.

## Gate

- **A:** no stop; the quality gate passes only when no known gap remains and every claim has proof.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A step marked done without proof goes back to todo. A gate never lifts the guardrails of `SKILL.md`.
