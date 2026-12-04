# Execution: T3 Code

## When to read

When the host is T3 Code. The conversation model is the orchestrator: it plans and reviews, and delegates execution.

## Delegation

- Call `orchestrator_capabilities` once per thread before the first `delegate_task`, and again only after an error or a provider change.
- `delegate_task` takes the brief and the target: provider, model, variant and settings. Put everything the child needs in the brief, since it starts with a fresh context.
- Use worktree isolation for independent work; keep dependent work on its base.
- A finished delegate wakes the orchestrator. Do not poll with `task_status`, sleep, watchers or a monitor; follow the `next` it returns.
- If you are the delegate, do the work yourself and delegate no further.

## Built then validated

- A batch is "built" when its tests pass and its commit exists.
- A substantive review is its own `delegate_task` with the brief, the findings and the objections, never a message to the running thread. Fix small findings yourself.
- The reviewer compares the result to the spec and the acceptance scenarios; gaps return to build.
- A batch is "validated" only when the verifier finds no gap. Record the verdict in the tracking file.
- When no independent verifier is possible (you are a delegate, or the host has no second agent), record `[~] built, not validated — reason:`.

## Models

- `orchestrator_capabilities` lists the providers and models actually available. Show that list, then ask which to use for execution, review and research. One model may cover all three.
- Propose a default taken from the user's rules (`CLAUDE.md`, `AGENTS.md`).
- Record the choice in `docs/software-factory.md`; ask again only on request or when a model is missing.
- Report an unavailable model; never switch provider or model without agreement.
- A delegate with no `orchestrator_capabilities` records its own model for every role, delegates no further, and notes it in the step message.

## Resume

- Read `docs/software-factory.md`, then `AGENTS.md`, `PLAN.md`, the recorded `Plan file:`, `.superpowers/sdd/*/progress.md` and `git log`; the repository beats memory.
- A step done without proof goes back to todo and is resumed there.
- A new chat resumes from the tracking file; no scheduler is needed.

## Guardrails

The guardrails of `SKILL.md` apply unchanged: no push, publication, merge into the main branch, payment or send without explicit agreement, and no destructive operation on data or production without confirmation. No delegation, model choice or Ruling can lift them.
