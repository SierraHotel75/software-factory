# Execution: Orca

## When to read

When the host is Orca. The conversation model is the orchestrator: it frames, plans, launches Orca workers, reviews and merges, batch after batch. It does not code. The owner may be away and reads the decisions once at the end.

This sheet adapts three superpowers skills and the Orca method; it never copies them. Call the named skill and apply the adaptations below, which win over it.

## Three rules that win

1. **Ruling, not waiting.** Blocked, ambiguous or missing from the plan: decide or skip, write `Ruling Rn : decision — why — cost if wrong` in the batch journal and the item, then move on.
2. **Nothing external.** No publication, send, push or merge into the main branch. A task that needs an external account (store, payment, testers, mail, third-party agreement) is prepared locally, left as an "owner to do" item, and the next batch starts.
3. **One active cron.** In Orca only: at takeover and on every turn, check the recurring session cron (`*/30 * * * *`) with the host scheduler only, and create it if missing; when the host has no scheduler, record that. Without it the loop stops. One cron per orchestrator session; never duplicate it or recreate it on each wake.

## Loop turn

At takeover, then on each cron trigger:

1. **Cron**: verify the session cron is active with the host scheduler only; create it only if missing, and record it when the host has none.
2. **State**: read `AGENTS.md`, `PLAN.md`, the recorded `Plan file:`, the project loop protocol if any, `.superpowers/sdd/*/progress.md` and `git log`. These beat memory and any plan chart.
3. **Who runs**: `orca worktree ps --since 1d`. A chat that is `working` gets no message and no new batch.
4. **Finished batch**: go to Close a batch.
5. **Next**: pick batches whose dependencies are merged, then run each through Frame → Plan → Launch. Launch in parallel only what shares no files.
6. **Report**: one message per step crossed, next action first; report each new blocker once. Answer `NO_REPLY` only when nothing changed.

The turn ends when the cron is active and every unblocked batch is launched.

## Frame and plan

- **Frame**, skill `brainstorming`: the owner is absent, so replace its question with a Ruling. Read the master plan, the spec and the code, choose the simplest approach that holds the spec, and write the short design note. Skip when an approved spec or plan already covers the batch.
- **Plan**, skill `writing-plans`: one plan per batch, in the project's plan folder (superpowers convention: `docs/superpowers/plans/`). Each task gives the worker what it needs to succeed alone: files, exact values, the tests that prove the result. A dependency install is planned and checked here; the worker installs nothing.

## Launch

Skill `subagent-driven-development`, adapted: one fresh worker per task, one review per task, one final branch review, and a journal that survives compaction.

- **Worker is a visible Orca terminal.** A batch is one worktree, a child of the integration branch (`orca worktree create --name <batch> --base-branch <integration> --parent-worktree <integration>`). It must exist before any launch with `--model`. Without a repository, in C run `git init` with a first commit, then create the integration branch.
- **Tier.** Use the project estimator if there is one; otherwise rate the three needs with the `orcacompass` skill.
- **Route, optional.** If the `orcacompass` skill is installed, use the router it ships, `route.mjs`; locate it in the folder where that skill is installed, never at a fixed path: `route.mjs <tier> <demand>` for an orchestrator, `route.mjs --worker` for a worker. Launch the returned `launchArgs` as they are. When the skill or router is absent, launch with the host defaults, without `--model` or `--effort`, and say no recommendation was available.
- **Launch visible.** `orca agent launch --surface terminal ... --json`. Workers must be visible in an Orca terminal. The spec carries everything the worker must know, since messages sent during its turn can be ignored.
- **Control.** Read `receipt.mode` from the launch command's JSON output; it must be `structured`, and an absent value means the launch failed — stop and report it. Run `orcacompass verify`. If a model is refused, relaunch with `--exclude <model>`.
- **Task review.** The orchestrator reviews from the diff and the tests. A large or risky diff goes to a reviewer one tier above the worker. Corrections return to the same worker.
- **Built then validated.** A finished task is "built". A reviewer compares it to the spec and the acceptance scenarios; gaps return to build; "validated" means no gap. When no independent verifier is possible, record `[~] built, not validated — reason:`.

## Quotas and handoff

- Before switching models, run `orcacompass status`. If the reset is 15 minutes away or less, do not switch; note the time and let the cron wake the loop.
- When credit or the orchestrator's quota is ending, check `orcacompass status --json`; above 90% used with a reset more than 15 minutes away, prepare the handoff before reaching zero.
- Capture context when resuming a blocked chat: `orca agent read orca_session_id:<id> --limit 50 --json`. The repository files (`AGENTS.md`, `PLAN.md`, `.superpowers/sdd/*/progress.md`, loop protocol, `git log`) stay the source of truth.
- Target: another agent or model through `route.mjs ... --exclude <exhausted-model> --json`, or another account on the same agent with `orca account select --agent <agent> --account <id|system> --json`.
- Launch the replacement in the current checkout with `--surface terminal`, a prompt that says to resume `/software-factory` on the project and carries the state files and the summary, and the order to recreate its `*/30 * * * *` cron. Verify its outcome is `structured`, then cancel your own cron.
- A chat that reaches zero credit cannot run its own cron. Optional cover: a dedicated watcher automation (an Orca Automation with a `*/30 * * * *` trigger) or a lightweight chat that watches with `orca worktree ps`, `orca agent read` and `orcacompass status`, then triggers the handoff.

## Wake

Orca chats have no pty (`orca terminal wait` does not work), and background commands (`watch.sh`, `sleep` loops) are cut after 2 h and cannot be restarted.

- Always use a recurring session cron every 30 minutes (`*/30 * * * *`) that runs one loop turn:
  - under Antigravity: the `schedule` tool with `CronExpression: "*/30 * * * *"` (first check with `manage_task list` that a cron is not already active);
  - under Claude Code: `CronCreate` every 30 minutes (`*/30 * * * *`);
  - for any other agent: its own scheduler tool, else an Orca Automation with the same `*/30 * * * *` cron.
- Forbidden: `watch.sh`, a `while`/`sleep` loop in the background, or polling in a shell. Ship no script for this.
- The cron lasts while the orchestrator chat stays open, with no 2 h limit. If the chat closes or Orca restarts, the owner's next message restarts the loop and recreates the cron.

## Close a batch

1. **Tests**: run the full suite yourself. Compare with the base commit: a failure that already existed is not the batch's failure; write a Ruling if you accept it.
2. **Commit**: check it exists and matches the spec.
3. **Merge**: into the batch's integration branch, never the main branch, never a push.
4. **Tracking**: update the tracking file at the same commit, write `Task N: complete (<base>..<head>)` in the journal, close the item.
5. **Cleanup**: remove the batch worktree with `orca worktree rm --delete-branch`, plus the temporary worktrees it created. Save uncommitted work in a WIP commit before any removal.

## Models

- List the models actually available (through `orcacompass` when present), then ask which to use for execution, review and research. One model may cover all three.
- Propose a default taken from the user's rules (`CLAUDE.md`, `AGENTS.md`). The router is optional: locate it in the folder where the `orcacompass` skill is installed.
- Record the choice in `docs/software-factory.md`; ask again only on request or when a model is missing. Report an unavailable model; never replace it without agreement. On cron, a recorded model that is unavailable is reported, its batch is marked blocked, other batches continue, and it is never substituted.

## End

When every batch is merged or skipped with its item: cancel the session cron, run the final review of the integration branch (superpowers `final-review`), then present the Rulings and the "owner to do" items. This is the only moment to wait for the owner.

## Guardrails

The guardrails of `SKILL.md` apply unchanged: no push, publication, merge into the main branch, payment or send without explicit agreement, and no destructive operation on data or production without confirmation. No worker, model choice or Ruling can lift them.
