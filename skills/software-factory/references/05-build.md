# Phase: Build

## When to read
With an approved plan, for every batch until the quality phase.

## Steps

- **S11 Build with tests and per-task review.** Take one batch at a time. Work on a dedicated branch. Write the failing test first, make the smallest change that passes it, run the tests. When something fails, debug systematically instead of guessing. After each task, another agent compares the result to the spec and the acceptance scenarios; a gap returns to build. A batch is validated only when the verifier finds no gap. Record traps found as lessons for later agents.

In C or on a cron resume, an existing plan counts as approved with a Ruling; if there is no plan, run the plan phase first. A plan without acceptance scenarios gets them before build, and its path is recorded in `Plan file:`.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> build`. Read `bricks` and `errors`; if the command reports errors, show them, use the bricks it prints and never rewrite `docs/bricks.json`.

- `subagent-driven-development` (mandatory, at start): split the batch into reviewable tasks.
- `test-driven-development` (mandatory, during): write the test before the code.
- `systematic-debugging` (mandatory, during): investigate a failure before changing code.
- `floorplan` (mandatory, locked, at each build gate): refresh the code map from the latest code. Its rules, compatibility and skip cases are in the architecture sheet; in S only the release map runs, the architecture-data and build maps do not. A host without floorplan is `skipped: incompatible tool`, an install missing on a supported host `blocked: not installed`; neither stops a batch in C.
- Optional bricks: `using-git-worktrees` for isolation, `dispatching-parallel-agents` for independent work, `executing-plans` for an existing plan, `ponytail` against unnecessary complexity, `mobile-native`, `animate`, `write-swift`. Call one only when its `when` matches, by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, for each task:

- The acceptance scenario or failing test exists before the code.
- The implementation is the smallest that passes; tests are green.
- The diff is reviewed against the spec by someone other than the author.
- The commit is small and on the dedicated branch; the map is refreshed before the batch gate.
- Lessons and any budget spent are recorded.

## Expected proof

- Commits on the branch, with the test command and its result.
- The verifier's verdict and the closed gaps; without an independent verifier, record `[~] built, not validated — reason:`.

## Gate

- **A:** no stop; record decisions and continue. Only the gates named in `SKILL.md` stop the run.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A gate never lifts the guardrails of `SKILL.md`: no push or merge without explicit agreement.
