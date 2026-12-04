# Phase: Release

## When to read
When quality has passed and the product is ready to go live.

## Steps

- **S15 Backups and a restore that was tried.** Say what is backed up, where, how often, how long it is kept and whether it is encrypted. Restore one backup and record the date, the duration and the result. Confirm before any destructive operation on data. In S, skipped by default unless a trigger makes it mandatory.
- **S16 CI/CD, environments, rollback.** The pipeline runs the tests on every change; staging is separate from production; secrets live outside the repository; migrations run in a defined order. Write the rollback step and try it when the setup allows. In S, skipped by default unless a trigger makes it mandatory.
- **S17 Legal notices, privacy.** Publish the terms, the privacy policy, the cookie or consent choice, the licence and a contact. An agent-written text carries "not validated by a professional". In S, skipped by default unless a trigger makes it mandatory.
- **S18 README and user guide.** What it is, how to install, configure and use it, what to do when it fails, and the licence. Add a non-technical guide when the users are not technical.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> release`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `finishing-a-development-branch` (mandatory, at start): leave the branch cleanly, with the merge or hand-over step prepared but not run without agreement.
- `floorplan` (mandatory, locked, at start): map the shipped system. In S this is the only map of the project; the architecture-data and build maps do not run. The rules and skip cases are in the architecture sheet.
- Call a brick by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- Backup: what, where, frequency, retention, encryption; a restore tried and dated.
- Pipeline: tests run automatically, environments separated, secrets outside the repository, migration order.
- Rollback: the exact steps, written and tried where possible.
- Notices: terms, privacy policy, consent, licence, contact and data deletion.
- README and guide: install, configure, use, troubleshoot, licence.

## Expected proof

- The restore log, a pipeline run, the rollback steps, the published notices and the README.
- A release commit or tag, and the owner's agreement for anything published or pushed.

## Gate

- **A:** stop here; present the backup test, the pipeline, the notices and the README before release. Nothing is published or pushed before the explicit agreement.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`. Publication and push still wait for the owner's explicit agreement.

Do not close here: the live health check belongs to the operations phase.
