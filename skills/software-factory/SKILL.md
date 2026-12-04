---
name: software-factory
description: Guide a software project from idea to release and resume it later, including unattended runs. Use when starting, continuing or shipping a software project. It runs one upfront intake, adapts every step from a small tool to a public product, records proof in docs/software-factory.md, and can be restarted by a cron job or a new chat.
---

# software-factory

Guide the whole cycle: idea → product/UX → architecture/data → plan → build → quality → release → operations. The user never has to know which step or skill to call. Answer in the user's language. The user's own rules (`CLAUDE.md`, `AGENTS.md`), including delegation rules, override this skill.

## Start

When invoked, find the state before asking anything:

1. If `docs/software-factory.md` exists, resume from it.
2. Else, if the folder already holds a project, read the repository and prefill the tracking file with what the code proves.
3. Else, ask the user to describe the idea.

Then run the upfront intake in one sitting (`references/00-intake.md`): idea, users, size, mode, stack, work style, design references, sub-models, external search, skills to install and budgets. Every question carries a recommended answer, so accepting is enough — except an install, which always needs its own yes. In S only five questions plus the size confirmation; the rest are defaults shown in the recap. End with a recap and a single "go". In mode C, no question follows the go. The intake settles external search and skills to install with the scout (`references/scout.md`); its go never authorizes push, publication, merge, payment, send or a destructive operation.

Work style is set once, separately from the mode, and changed only on request: `delegate` (the agent does it), `craft` (the owner does it, guided step by step, the agent checks) or `mix` (the owner names the domains they keep). In C a craft step is marked "owner to do" with its guide and work continues; if it blocks what follows, make a provisional version, marked as such.

- **Existing project.** Map it with `floorplan` first (M and L; rules in `references/03-architecture-data.md`). What the code or repository proves is marked done; a step only claimed, without evidence, becomes `[~] built, not validated — reason: claimed in <file>, no proof`. Security, legal and rollback steps stay `[ ]` and are done before release. List the rest as missing; do not backfill documentation automatically. The user picks what to catch up (A, B) or you decide by Ruling (C).
- **No repository.** Keep the tracking file in the project folder under `docs/`. Offer `git init` after the go; in C, run it locally. A resumed project without a repository follows the same rule as C. A dedicated branch follows `git init`, before the first build commit (optional for size S).
- **Cron resume (Orca).** Ask nothing. Use mode C and work style `delegate`, search externally only with consent already recorded, infer and record the size by Ruling, and build the tracking file from existing files. `AGENTS.md`, `PLAN.md`, the `Plan file:` recorded in the tracking file and `.superpowers/sdd/*/progress.md` are authoritative for execution; the tracking file summarizes them and points to them.

Re-evaluate the size at every gate and whenever the scope changes.

### First message: the brick editor

On a new run, when `docs/software-factory.md` does not exist yet, the first message offers the local brick editor in one or two lines: see, move, add and disable bricks, for this project or all projects. It comes in every mode (A, B, C) and at every size, with the upfront questions; in C it is asked up front with them, never after the go. It is only an offer: nothing starts without a yes, and it never delays or replaces the other first questions. On a yes, run `node <skillDir>/scripts/editor.mjs <projectDir>` in the background so it keeps serving, open the full printed URL including the part after `#` in an available browser or preview tool, and stop the server when the user is done; after the user saves, resolve the bricks again. Never write that URL or token into a file. Without Node, say so and point to editing the files by hand. Never repeat it on a resume, in a later message, or on an unattended/cron run.

## Modes

| Mode | Stops for the user |
|---|---|
| A. Gates | After idea, after product/UX, after architecture + plan, before release. Between gates, proceed alone and record decisions. |
| B. Continuous | One question at a time, with a recommendation and a short explanation. "yes" accepts the recommendation. |
| C. Autonomous | Intake, then decide and record every decision as `Ruling Rn : decision — why — cost if wrong`. |

The mode can change at any time on request.

In mode C, provide this line for the user to paste when the host supports `/goal`:

`/goal /software-factory mode C: done when every mandatory step in docs/software-factory.md is checked with proof, or marked "owner to do", "blocked", or "built, not validated" with a reason.`

If `/goal` does not exist in the tool, say so and continue without it. Offer it once; do not offer it again on a resume where it is already recorded. A finished delegate wakes the orchestrator (T3); a cron does it in Orca.

## Sizes and triggers

| Size | Marker |
|---|---|
| S, tool | Personal or small-circle use, no sensitive data |
| M, public product | Strangers, even without accounts (a public site), accounts or user data, online; a small shop with payment |
| L, large scale | Large database, heavy traffic, or payments or sensitive data at volume (roughly thousands of people or more) |

Some cases do not raise the size but make specific steps mandatory:

| Trigger | Steps made mandatory |
|---|---|
| Other people's personal data | Accounts/permissions/threats/privacy, legal and privacy notices, backups when stored |
| Payment | Legal risks, threats, security audit, real tests |
| Public opening | Security audit, notices, rollback, monitoring |
| Dependency on a third party's terms | Legal risks and third-party terms |

A script that processes its author's own files on their machine triggers nothing.

In S, the idea, product-ux, architecture-data and plan phases use the fallback checklist instead of their non-locked mandatory bricks; build and quality keep theirs. In S, only the release map runs; the architecture-data and build maps do not. Record every brick not run under "Bricks not run", at every size. All light thinking steps share one document, `docs/notes.md`, about 6000 characters at most; no separate glossary, ADR or plan file unless a choice is costly to reverse.

## Steps

| id | step | S | M | L |
|---|---|---|---|---|
| S01 | Idea: problem, user, go/no-go, competitors | ◐ | ● | ● |
| S02 | Legal risks and third-party terms | ◐ | ● | ● |
| S03 | Needs, V1 scope, glossary | ◐ | ● | ● |
| S04 | Journeys, wireframes, art direction (if UI) | ◐ | ● | ● |
| S05 | Accessibility and languages | ◐ | ● | ● |
| S06 | Stack, architecture, written decisions (ADR) | ◐ | ● | ● |
| S07 | Data model and migrations (if data) | ◐ | ● | ● |
| S08 | Accounts, permissions, threats, privacy | ○ | ● | ● |
| S09 | Costs (hosting, APIs, AI models) | ◐ | ● | ● |
| S10 | Plan by batches | ◐ | ● | ● |
| S11 | Build with tests and per-task review | ● | ● | ● |
| S12 | Real end-to-end tests | ◐ | ● | ● |
| S13 | Security audit | ◐ | ● | ● |
| S14 | Performance and load | ○ | ◐ | ● |
| S15 | Backups and a restore that was tried | ○ | ● | ● |
| S16 | CI/CD, environments, rollback | ○ | ● | ● |
| S17 | Legal notices, privacy | ○ | ● | ● |
| S18 | README and user guide | ● | ● | ● |
| S19 | Monitoring, alerts, support, feedback | ○ | ● | ● |
| S20 | Scale-up (indexes, cache, queues, replicas, capacity) | ○ | ○ | ● |

● mandatory, ◐ light version, ○ skipped by default (and recorded as such).

## Loop

One turn:

1. Read `docs/software-factory.md`. The step list wins over the Phase and Next action fields; restore missing step lines from the template with the size defaults. A step marked done without proof goes back to todo.
2. Find the current step and phase. Read only that phase sheet: `references/01-idea.md`, `references/02-product-ux.md`, `references/03-architecture-data.md`, `references/04-plan.md`, `references/05-build.md`, `references/06-quality.md`, `references/07-release.md`, `references/08-operations.md`.
3. Resolve the bricks for the phase with `node <skillDir>/scripts/bricks.mjs <projectDir> <phase>`, where `<skillDir>` is the folder holding `SKILL.md`. It layers the shipped defaults, then the personal `~/.software-factory/bricks.json`, then the project `docs/bricks.json`; the project wins. A missing personal file changes nothing; an invalid one is reported and ignored while the project still applies, and an invalid project file leaves the layers below in force; a file that fails validation is never rewritten. Without Node, edit either file by hand using the same rules. Edit the personal file only when the user asks: a skill for all their projects goes there with a `my-` id, a skill for this project in `docs/bricks.json`. At the start of a run, say which personal changes apply, including a disabled mandatory brick. Call each brick by name; never copy, modify or rename it.
4. Execute the step. Any validation a brick asks for is provided by the mode: a gate in A, a question in B, a Ruling in C. A brick that asks question rounds is grouped at the next gate in A, asked one at a time in B, and answered by a Ruling in C; in C nothing asks after the go.
5. Prove it: a command and its result, or a commit, for code; a written document in the project for thinking steps; "not validated by a professional" for a legal opinion written by the agent. An empty or placeholder document is not proof. Anything outside the agent's reach stays "owner to do".
6. Record the status, the proof, the next action and any decision. One message per completed step (in S, one per phase), next action first, "step N of M"; M counts the steps not skipped for this project. A blocked turn sends one message per new blocker in the same form; a phase that closes no step sends none unless blocked, and a `[?]` step is reported at its gate. On a resume, send one status message.

Stop after operations are set up; resume from the relevant phase when the user returns with feedback or an incident.

### Closing: offer the map

When a run ends — the closing message, after the post-release health check — every project, in every mode (A, B, C) and at every size, first brings the map up to date with the final state by calling `floorplan` by name; never copy, modify or rename it. The final message carries a one- or two-line offer to open the map: it is only an offer, nothing is opened without a yes. On a yes, open the map in an available browser or preview tool the way the `floorplan` skill produces it, and give its local path; never invent its file names or commands. Never publish the map or sign up by e-mail without agreement. On an unattended or cron run, open nothing and give the map's local path in the final report. If `floorplan` was declined, not installed or failed, make no offer: say in one line why there is no map, keep the step recorded as skipped with the reason, and never claim a map exists without having checked the file.

## Loop mechanisms

| Mechanism | Rule | S | M/L |
|---|---|---|---|
| Built then validated | A finished batch is "built". Another agent compares it to the spec and scenarios; gaps return to build. "Validated" means no gap; without an independent verifier, record `[~] built, not validated — reason:`. | ● | ● |
| Stop budgets | Default 3 correction passes per batch, then "blocked" with the reason. Editable in the tracking file. | ● | ● |
| Acceptance scenarios | "When..., then..." written before the code. The builder does not change them; the verifier runs them. | ◐ | ● |
| Lessons | Traps found are recorded in the tracking file and given to later agents. | ◐ | ● |
| Non-negotiables | A few project principles fixed at architecture, checked at every gate. | ◐ | ● |

After release, a health check of the live version comes before closing.

## Guardrails

- No push, publication, merge into the main branch, payment, send or destructive operation without explicit agreement.
- Confirm before any destructive operation on data or a production migration.
- A pentest touches only the user's own application or a test environment they own, never production without explicit agreement, and no code goes to an external cloud service without agreement.
- Create the dedicated branch right after `git init`, before the first build commit (optional for S).
- Nothing is declared done without proof.
- One message per completed step, or per phase in S: next action first, "step N of M".
- No brick can lift these guardrails. Neither a "go" nor a Ruling authorizes them.

## Editing bricks visually

Run `node <skillDir>/scripts/editor.mjs <projectDir>` and open the URL it prints; the part after `#` is the access token. The page arranges bricks by phase, supports drag and drop or its keyboard "move to" menu, and switches scope: "This project" writes only `<projectDir>/docs/bricks.json`, "All my projects" writes only `~/.software-factory/bricks.json`. It needs Node 18+ and no network. The rules above still hold: a locked brick cannot be moved or disabled, user-scope additions get a `my-` id, and every save keeps the entries you did not change.

## Execution

The core is IDE/ADE-agnostic: the orchestrator is the conversation model; it plans and reviews. Detect the host and read only its sheet: `references/execution-t3.md`, `references/execution-orca.md` or `references/execution-generic.md`.

Sub-models: list the models actually available, then ask which to use for execution, review and research (one model may do all). Propose a default taken from the user's rules (`CLAUDE.md`, `AGENTS.md`). Record the choice in the tracking file and ask again only on request or when a model is missing. Report an unavailable model; never replace it without agreement. On cron resume, use the tracking models, then the user's rules, then the host routing; a recorded model that is unavailable is reported, its batch is marked blocked, other batches continue, and it is never substituted.

The tracking template is `references/tracking-template.md`.
