# Execution: any host

## When to read

When the host is neither T3 Code nor Orca, or cannot be identified. Use the host's own tools; nothing here assumes a vendor.

## Delegation

- Look for the host's delegation means: a task or subagent tool, a CLI agent, or none.
- With delegation, give each task a self-contained brief: files, exact values, tests, constraints and the guardrails. Ask for a local commit; do not paste the whole plan.
- The orchestrator is the conversation model: it plans, reviews and integrates. It never hands its own review to the executor.
- Without delegation, the current model does the whole task itself and says so in the step message and the tracking file.
- If you are a delegate, do the work yourself and delegate no further.

## Built then validated

- A batch is "built" when its tests pass and its commit exists.
- Another agent, or a fresh session with no memory of the build, compares the result to the spec and the acceptance scenarios. Each gap returns to build.
- A batch is "validated" only when the verifier finds no gap. Record the verdict in the tracking file.
- When no independent verifier is possible (you are a delegate, or the host has no second agent), record `[~] built, not validated — reason:`.
- Fix small review findings in place; a substantive review is a new delegation, not a message to a busy worker.

## Models

- List the models the host actually offers, then ask which to use for execution, review and research. One model may cover all three.
- Propose a default taken from the user's rules (`CLAUDE.md`, `AGENTS.md`).
- Record the choice under Sub-models in `docs/software-factory.md`; ask again only on request or when a model is missing.
- Report an unavailable model; never replace it without agreement.
- On resume: tracking models first, then the user's rules, then the host's routing.

## Resume

- Start from `docs/software-factory.md`; a step marked done without proof goes back to todo.
- Read the project's agent rules and plan, then the current phase sheet, then continue the loop.
- Record the model choices and every decision: the repository and the tracking file beat memory.

## Guardrails

The guardrails of `SKILL.md` apply unchanged: no push, publication, merge into the main branch, payment or send without explicit agreement, and no destructive operation on data or production without confirmation. No delegation, model choice or Ruling can lift them.
