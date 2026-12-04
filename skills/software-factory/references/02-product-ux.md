# Phase: Product and UX

## When to read
After the idea is settled and before the architecture, when the product has an interface or a user journey.

## Steps

- **S04 Journeys, wireframes, art direction (if UI).** Walk the main journeys step by step, sketch every key screen, then fix a small art direction: type, colour, spacing, tone. No interface: record the step as skipped with the reason.
- **S05 Accessibility and languages.** Pick a target (WCAG 2.2 AA by default), check contrast, keyboard, focus, labels and reduced motion, and list the languages, including right-to-left when relevant.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> product-ux`. Read `bricks` and `errors`; if the command reports errors, show them, use the defaults it prints and never rewrite `docs/bricks.json`.

- `brainstorming` (mandatory, at start): explore the product shape before committing.
- `domain-modeling` (mandatory, during): name the product concepts before designing screens.
- The command is the list: it returns the phase bricks with their `when`. The usual optional ones cover direction (`intent`), flows (`journey`), structure (`wireframe`), navigation (`organize`), copy (`articulate`), accessibility (`include`), another culture (`localize`), visual quality (`impeccable`, `hallmark`, `unslop`), a quick mock-up (`prototype`) and design hand-off (`specify`); call one only when its `when` matches. Call a brick by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- The main journey from first contact to done, then the screen list it implies.
- One wireframe per key screen, including empty, loading and error states.
- Design direction: type scale, colour tokens, spacing, component rules.
- Accessibility: contrast, keyboard path, visible focus, labels, target size, reduced motion; the chosen level.
- Languages, date, number and currency formats.

## Expected proof

- A journey, wireframes and art direction document in the project.
- An accessibility and language checklist with the chosen level and the gaps left.

## Gate

- **A:** stop here; present the journeys, the key screens and the accessibility plan for validation.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

A gate never lifts the guardrails of `SKILL.md`.
