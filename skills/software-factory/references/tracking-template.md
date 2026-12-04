# software-factory tracking

> **Proof rule.** A step is "done" only with proof. For code: an executed command and its result, or a commit. For a thinking step (idea, UX, legal, costs): a document written in the project, even by the agent. The proof must have content that answers the step; an empty or placeholder document is not proof. In A and B the user validates it at the gate; in C it is re-read at the end. Light steps are done with "(light)". A legal opinion written by the agent is marked "not validated by a professional". Anything outside the agent's reach stays "owner to do". A step marked done without proof goes back to todo; on resume, a reopened mandatory step is redone before the next build batch.

## Project

- Idea:
- Users:
- Design references:
- Skills to install:
- Budgets (money, deadline):

## Settings

- Mode (A/B/C):
- Size (S/M/L):
- Size reason:
- Stack:
- Work style (delegate|craft|mix):
- Domains kept by the owner (mix only):
- External search consent (yes/no and what was agreed):
- Plan file:
- Phase:
- Next action:
- Correction budget per batch (default 3):
- Owner rules that override this skill (`CLAUDE.md`, `AGENTS.md`):

On resume, a missing setting takes the safe default as a Ruling — never an install or an external-action consent; in A and B the user is asked at the next gate.

## Sub-models

| Role | Model |
|---|---|
| Execution | |
| Review | |
| Research | |

## Non-negotiables

- 

## Acceptance scenarios

- When..., then...

## Lessons

- 

## Steps

The step list wins over the Phase and Next action fields; they are derived from it. Restore missing step lines from this template with the size defaults. "step N of M" counts M as the steps not skipped for this project.

- [ ] S01 Idea: problem, user, go/no-go, competitors
- [ ] S02 Legal risks and third-party terms
- [ ] S03 Needs, V1 scope, glossary
- [ ] S04 Journeys, wireframes, art direction (if UI)
- [ ] S05 Accessibility and languages
- [ ] S06 Stack, architecture, written decisions (ADR)
- [ ] S07 Data model and migrations (if data)
- [ ] S08 Accounts, permissions, threats, privacy
- [ ] S09 Costs (hosting, APIs, AI models)
- [ ] S10 Plan by batches
- [ ] S11 Build with tests and per-task review
- [ ] S12 Real end-to-end tests
- [ ] S13 Security audit
- [ ] S14 Performance and load
- [ ] S15 Backups and a restore that was tried
- [ ] S16 CI/CD, environments, rollback
- [ ] S17 Legal notices, privacy
- [ ] S18 README and user guide
- [ ] S19 Monitoring, alerts, support, feedback
- [ ] S20 Scale-up (indexes, cache, queues, replicas, capacity)

## Bricks not run

- brick — reason

## Status values

- `[ ] todo`
- `[x] done — proof:` (light: `[x] done (light) — proof:`)
- `[?] awaiting validation — proof:`
- `[~] built, not validated — reason:`
- `[-] skipped — reason:`
- `[owner] owner to do`
- `[!] blocked — reason:`

`[?]` waits for an A/B gate. `[~]` is for a batch with no independent verifier (for example a delegate, or a host with no second agent), or a build that cannot be verified.

## Decision log

In C: `Ruling Rn : decision — why — cost if wrong`. In A and B: `Decision Dn : decision — why — validated by`; a decision taken between gates: `Decision Dn : decision — why — pending validation`.

- Ruling R1 : decision — why — cost if wrong
- Decision D1 : decision — why — validated by
- Decision D2 : decision — why — pending validation
