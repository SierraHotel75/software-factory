# Intake and work style

## When to read

At the start, once, before any work. Find the state as `SKILL.md` says: resume a tracking file, read an existing
project, or ask for the idea; then run this intake in one sitting. On a cron resume skip it and follow "Cron resume".

## First message

On a new run (no `docs/software-factory.md`), the first message carries the brick editor offer from `SKILL.md` in one or two lines, in every mode and size, with the questions below; in C it is asked up front with them, never after the go. It is only an offer, never a question that delays the interview, and it is not repeated on a resume or a cron run.

## Interview

Every question carries a recommended answer, so accepting it is enough — except an install, which always needs its own yes. If an answer changes the size or scope, stop and re-evaluate.

For size S the interview has 5 questions — Q1, Q2, Q4, Q6 and Q9 — plus the confirmation of Q3's proposed size. Default the rest: Q5 [folder's stack or simplest], Q7 [none], Q8 [one model for all roles], Q10 [no extra skill], Q11 [no paid service, 3 correction passes]. The recap shows every default, and any can be changed there. M and L ask all questions.

### Q1 Idea
One sentence: problem, who has it, why now, today's alternative, and what the product offers or sells. Prefill an existing project from what the code proves.

Recommended: restate the idea in one sentence and have it confirmed before continuing. A design link that cannot be opened does not replace that sentence: if nothing describes the idea, ask for it at intake — the go cannot happen without it.

### Q2 Users
Name the primary user group, their context and what success means for them; separate buyers when they differ.

Recommended: the primary group the request names — strangers for a public product, otherwise personal or small-circle — the same test as Q3.

### Q3 Size
Propose S, M or L from the tables in `SKILL.md`, including the mandatory-step triggers; the user confirms.

Recommended: S with no other people's data and no public opening; M for strangers, even without accounts (a public site), accounts or user data, or a small shop with payment; L for a large database, heavy traffic, or payments or sensitive data at volume (roughly thousands of people or more). A payment need with no stated volume is M; L only for a stated volume (thousands+) or sensitive data at volume. Record the size and its reason.

### Q4 Mode
A, B or C, from the mode table in `SKILL.md`; it can change later on request.

Recommended: A for a first project or unclear scope; B to follow each decision; C only when ready to leave and accepting Rulings.

### Q5 Stack
The user chooses; offer a default only when they hesitate, and say why it fits. In S the recap proposes the stack and the go accepts it.

Recommended: the stack already in the folder, else the simplest stack the host supports, with no new dependency
without a reason.

### Q6 Work style
`delegate` (the agent does it), `craft` (the owner does it, guided, the agent checks) or `mix` (the owner names the
domains they keep). Set once; change only on request.

Recommended: `delegate`; `craft` only for domains the owner wants to learn.

### Q7 Design references
For a UI: products or sites to draw from, brand constraints, accessibility level and languages. For no UI, record
"none". A reference that cannot be opened: say so, ask for screenshots or a description; in C proceed from the
description by Ruling and mark it.

Recommended: platform conventions, WCAG 2.2 AA and the user's languages; never copy protected text, images, logos or code (S02).

### Q8 Sub-models
List the models actually available in the host, then choose one per role: execution, review and research (one model
may do all). Propose a default from the user's rules if they set one.

Recommended: the user's rule if it names a model, else one capable available model for all three; never invent one.

### Q9 External search consent
The scout may run `npx skills find` with generic keywords and read public results; only generic keywords leave the
machine. Consent covers searching and reading public results only, never installing anything; external search or `npx` needs a yes given here, once.

Recommended: yes for M and L; no for S unless a skill is clearly missing. Record the answer and what was agreed.

### Q10 Skills to install
Run the scout (`references/scout.md`), show each candidate's source, licence and target step. Show the exact command before asking; say when it pipes a remote script into a shell or auto-confirms (`npx -y`) and give the source URL to read first. Every install,
`floorplan` included, needs its own explicit yes, one at a time (here or later); unanswered means not installed. An accepted install runs after the go, before its first use. In C only skills approved at intake may be installed; other finds are recorded as suggestions. A non-skill result (tool, server, site) follows the same rules and is a suggestion only.

Recommended: nothing beyond the mandatory `floorplan`; add a skill only for a step the fallback cannot cover.

### Q11 Budgets
Money for hosting, APIs and models; correction passes per batch; any deadline. They become the stop budgets in the
tracking file.

Recommended: no paid service before the first release; 3 correction passes; no deadline.

## Work styles at a glance

- `delegate`: the agent does the step and proves it.
- `craft`: the owner does it from the step's guide; the agent checks and records the proof. In A and B it waits at
  the next gate or question; in C it is marked "owner to do" and work continues.
- `mix`: the owner keeps the named domains; the agent does the rest.
- A craft step that blocks what follows gets a provisional version, marked as such and to be replaced by the owner's
  work.

## Cron resume

No intake, no questions. Use mode C and work style `delegate`, search externally only with the consent already
recorded in the tracking file, infer and record the size by Ruling, and build the tracking file from existing files
and the recorded `Plan file:`.

## Recap and the go

End with one recap: idea, users, size, mode, stack, work style, design references, sub-models, external search
consent, skills to install, budgets and correction budget. The recap lists the available models at every size; in S it also shows the proposed stack. Ask for a single "go".

The go accepts the recap and starts work. A go grants no push, publication, merge, payment, send or destructive
operation: each waits for its own explicit agreement later and is never implied by this one. After the go and before
the first step, record the recap in `docs/software-factory.md`. When there is no repository, ask about `git init` —
recommended: yes — then run it (always in C).
